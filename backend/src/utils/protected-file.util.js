/**
 * Storage and delivery of private documents (KYC, licences, vehicle papers).
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { VERIFICATIONS_DIR, VEHICLES_DIR } = require('../config/uploads');
const { encryptFileInPlace, readDecrypted } = require('./secure-file.util');
const { detectType } = require('../middlewares/upload.middleware');
const logger = require('../config/logger');

const CONTENT_TYPES = {
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.webm': 'video/webm',
};

/** Encrypt freshly uploaded files; if any fails, none is kept in clear. */
async function sealUploads(files) {
    try {
        await Promise.all(files.map((file) => encryptFileInPlace(file.path)));
    } catch (error) {
        await Promise.all(files.map((file) => fs.promises.unlink(file.path).catch(() => {})));
        throw error;
    }
}

const documentRef = (file) => `/uploads/verifications/${file.filename}`;

/**
 * Absolute path of a stored reference, whatever form old rows used
 * ("uploads/verifications/x", "/uploads/…/x", absolute path). Only the basename
 * is trusted, so a stored value can never point outside the private folder.
 */
function resolveDocumentPath(ref) {
    if (typeof ref !== 'string' || !ref || /^https?:/i.test(ref)) return null;
    const name = path.basename(ref);
    if (!name || name === '.' || name === '..') return null;
    // Vehicle papers uploaded before they were moved to private storage
    const dir = /(^|\/)uploads\/vehicles\//.test(ref) ? VEHICLES_DIR : VERIFICATIONS_DIR;
    return path.join(dir, name);
}

/** Delete stored documents; missing files are not an error. */
async function deleteDocuments(refs) {
    const paths = [...new Set(refs.map(resolveDocumentPath).filter(Boolean))];
    await Promise.all(paths.map((p) => fs.promises.unlink(p).catch((err) => {
        if (err.code !== 'ENOENT') logger.error('[Documents] deletion failed', { error: err.message });
    })));
    return paths.length;
}

/** Headers that stop a browser from executing or sniffing user content. */
function setSafeFileHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
}

/**
 * Decrypt and send a stored document. The Content-Type comes from the bytes.
 * @returns {Promise<boolean>} false when the file does not exist
 */
async function sendDocument(res, ref) {
    const filePath = resolveDocumentPath(ref);
    if (!filePath) return false;

    let buffer;
    try {
        buffer = await readDecrypted(filePath);
    } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
    }

    const contentType = CONTENT_TYPES[detectType(buffer.subarray(0, 32))?.ext];
    setSafeFileHeaders(res);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', contentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', contentType ? 'inline' : 'attachment');
    res.end(buffer);
    return true;
}

module.exports = { sealUploads, documentRef, resolveDocumentPath, deleteDocuments, setSafeFileHeaders, sendDocument };
