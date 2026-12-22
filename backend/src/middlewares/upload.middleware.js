/**
 * Upload pipeline
 *
 *  1. every multipart field has an explicit policy (folder, accepted kinds);
 *     unknown fields are refused
 *  2. MIME type AND extension must both be on the allowlist
 *  3. files get a random server-side name — nothing from the client is reused
 *  4. once written, the content itself is checked (magic bytes); a file whose
 *     bytes do not match an accepted type is deleted and the request gets a 400
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const sharp = require('sharp');
const ResponseUtil = require('../utils/response.util');
const dirs = require('../config/uploads');

const MB = 1024 * 1024;
const MAX_FILE_SIZE = 10 * MB;
const MAX_VIDEO_SIZE = 50 * MB;
const MAX_IMAGE_PIXELS = 50_000_000; // decompression-bomb guard

const KINDS = {
    image: {
        // Phones announce the ORIGINAL asset type (HEIC) or the non-standard
        // "image/jpg" for files they re-encoded to JPEG: accepted here because
        // the extension must still match and the bytes are verified afterwards.
        mime: /^image\/(jpeg|jpg|png|webp|heic|heif)$/,
        ext: /^\.(jpe?g|png|webp)$/,
    },
    pdf: { mime: /^application\/pdf$/, ext: /^\.pdf$/ },
    video: { mime: /^video\/(mp4|quicktime|webm)$/, ext: /^\.(mp4|mov|webm)$/ },
    audio: {
        mime: /^(audio\/(mp4|x-m4a|m4a|aac|mpeg|mp3|ogg|webm)|video\/webm)$/,
        ext: /^\.(m4a|mp4|aac|mp3|ogg|webm)$/,
    },
};

// Explicit denylist on top of the allowlists: active content never gets in.
const FORBIDDEN_EXT = /\.(html?|xhtml|js|mjs|cjs|svgz?|xml|php\d?|css|wasm)$/i;

const FIELD_POLICIES = {
    avatar: { dir: dirs.AVATARS_DIR, kinds: ['image'] },
    vehicleImage: { dir: dirs.VEHICLES_DIR, kinds: ['image'] },
    photos: { dir: dirs.VEHICLES_DIR, kinds: ['image'] },
    chat_media: { dir: dirs.CHATS_DIR, audioDir: dirs.AUDIO_DIR, kinds: ['image', 'audio'] },
    // Identity & vehicle papers — private, encrypted by the controllers
    document: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    driver_document: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    identity_front: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    identity_back: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    license_front: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    license_back: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    identity_doc: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    medical_cert: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    portrait_photo: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image', 'pdf'] },
    cin_recto: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image'] },
    cin_verso: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image'] },
    selfie: { dir: dirs.VERIFICATIONS_DIR, kinds: ['image'] },
    liveness_video: { dir: dirs.VERIFICATIONS_DIR, kinds: ['video'], maxSize: MAX_VIDEO_SIZE },
    // Live camera frames — never kept
    image: { dir: dirs.TMP_DIR, kinds: ['image'] },
};

/** Kind of a multipart part, or null when MIME and extension do not both match. */
function matchKind(file, policy) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase().split(';')[0].trim();
    if (FORBIDDEN_EXT.test(file.originalname || '')) return null;
    return policy.kinds.find((kind) => KINDS[kind].mime.test(mime) && KINDS[kind].ext.test(ext)) || null;
}

/** Actual file type from its leading bytes → { kind, ext } or null. */
function detectType(head) {
    const ascii = (start, end) => head.toString('latin1', start, end);

    if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { kind: 'image', ext: '.jpg' };
    if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { kind: 'image', ext: '.png' };
    if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { kind: 'image', ext: '.webp' };
    if (ascii(0, 5) === '%PDF-') return { kind: 'pdf', ext: '.pdf' };
    if (ascii(4, 8) === 'ftyp') {
        const brand = ascii(8, 12);
        if (/^(heic|heix|hevc|mif1|msf1|avif)$/.test(brand)) return null; // images we do not serve
        if (brand === 'M4A ' || brand === 'M4B ') return { kind: 'audio', ext: '.m4a' };
        return { kind: 'mp4', ext: brand === 'qt  ' ? '.mov' : '.mp4' };
    }
    if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return { kind: 'webm', ext: '.webm' };
    if (ascii(0, 4) === 'OggS') return { kind: 'audio', ext: '.ogg' };
    if (ascii(0, 3) === 'ID3') return { kind: 'audio', ext: '.mp3' };
    if (head[0] === 0xff && (head[1] & 0xf6) === 0xf0) return { kind: 'audio', ext: '.aac' };
    if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return { kind: 'audio', ext: '.mp3' };
    return null;
}

/** MP4 and WebM are containers: accepted as audio or as video. */
function resolveDetected(detected, kinds) {
    if (!detected) return null;
    if (kinds.includes(detected.kind)) return detected;
    if (detected.kind === 'mp4') {
        if (kinds.includes('video')) return { kind: 'video', ext: detected.ext };
        if (kinds.includes('audio')) return { kind: 'audio', ext: '.m4a' };
    }
    if (detected.kind === 'webm') {
        const kind = ['video', 'audio'].find((k) => kinds.includes(k));
        if (kind) return { kind, ext: '.webm' };
    }
    return null;
}

async function readHead(filePath, length = 32) {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const buffer = Buffer.alloc(length);
        const { bytesRead } = await handle.read(buffer, 0, length, 0);
        return buffer.subarray(0, bytesRead);
    } finally {
        await handle.close();
    }
}

const collectFiles = (req) => [
    ...(req.file ? [req.file] : []),
    ...(Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat()),
];

const discard = (files) => Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));

/** Validate one stored file and give it the extension its content calls for. */
async function verifyStoredFile(file) {
    const policy = FIELD_POLICIES[file.fieldname];
    if (file.size > (policy.maxSize || MAX_FILE_SIZE)) return 'Fichier trop volumineux (10 Mo maximum)';

    const detected = resolveDetected(detectType(await readHead(file.path)), policy.kinds);
    // The content must be of the very kind the client announced
    if (!detected || detected.kind !== matchKind(file, policy)) return 'File type not allowed: content does not match its type';

    if (detected.kind === 'image') {
        try {
            const { width, height } = await sharp(file.path).metadata();
            if (!width || !height || width * height > MAX_IMAGE_PIXELS) return 'Image invalide ou trop grande';
        } catch {
            return 'Image illisible';
        }
    }

    const { name, ext } = path.parse(file.filename);
    if (ext !== detected.ext) {
        const filename = name + detected.ext;
        const target = path.join(file.destination, filename);
        await fs.promises.rename(file.path, target);
        file.filename = filename;
        file.path = target;
    }
    return null;
}

async function verifyUploads(req, res, next) {
    const files = collectFiles(req);
    try {
        for (const file of files) {
            const problem = await verifyStoredFile(file);
            if (problem) {
                await discard(files);
                return ResponseUtil.badRequest(res, problem);
            }
        }
        return next();
    } catch (error) {
        await discard(files);
        return next(error);
    }
}

const storage = multer.diskStorage({
    destination: (_req, file, cb) => {
        const policy = FIELD_POLICIES[file.fieldname];
        const dir = policy.audioDir && matchKind(file, policy) === 'audio' ? policy.audioDir : policy.dir;
        fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
    },
    filename: (_req, file, cb) => {
        // Regex-validated by fileFilter, then normalized from the real content
        cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase());
    },
});

function fileFilter(_req, file, cb) {
    const policy = FIELD_POLICIES[file.fieldname];
    if (policy && matchKind(file, policy)) return cb(null, true);
    return cb(new Error('File type not allowed'));
}

const build = (fileSize) => multer({ storage, fileFilter, limits: { fileSize, files: 12, fields: 50 } });
const standard = build(MAX_FILE_SIZE);
const large = build(MAX_VIDEO_SIZE);
const pick = (names) => (names.includes('liveness_video') ? large : standard);

/** Same surface as a multer instance; each entry also verifies the content. */
const upload = {
    single: (name) => [pick([name]).single(name), verifyUploads],
    array: (name, max) => [pick([name]).array(name, max), verifyUploads],
    fields: (fields) => [pick(fields.map((f) => f.name)).fields(fields), verifyUploads],
};

module.exports = { upload, detectType, FIELD_POLICIES, MAX_FILE_SIZE, MAX_VIDEO_SIZE };
