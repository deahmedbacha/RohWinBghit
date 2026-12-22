/**
 * Secure file storage for KYC documents (ID cards, selfies, vehicle papers).
 *
 * Files are encrypted at rest with AES-256-GCM using ENCRYPTION_KEY.
 * On-disk format:  MAGIC("KYC1") | salt(16) | iv(12) | authTag(16) | ciphertext
 *
 * readDecrypted() transparently falls back to plaintext for files written
 * before encryption was introduced (or fresh multer uploads not yet sealed),
 * so the transition needs no flag day.
 */

const crypto = require('crypto');
const fs = require('fs');
const { promisify } = require('util');

const pbkdf2 = promisify(crypto.pbkdf2);

const ALGORITHM = 'aes-256-gcm';
const MAGIC = Buffer.from('KYC1');
const SALT_LEN = 16;
const IV_LEN = 12; // GCM standard nonce size
const TAG_LEN = 16;
const PBKDF2_ITER = 10000;
const MAX_CACHED_KEYS = 200;

// PBKDF2 is expensive: derived keys are kept in memory (Map = LRU order), and
// files written by one process share a salt. Each file still has its own IV.
const keyCache = new Map();
const writeSalt = crypto.randomBytes(SALT_LEN);

function masterKey() {
    const key = process.env.ENCRYPTION_KEY;
    if (!key || key.length < 32) {
        throw new Error('ENCRYPTION_KEY (>=32 chars) is required for KYC file encryption');
    }
    return key;
}

function deriveKey(salt) {
    const cacheKey = Buffer.from(salt).toString('hex');
    let pending = keyCache.get(cacheKey);
    if (pending) {
        keyCache.delete(cacheKey);
    } else {
        pending = pbkdf2(masterKey(), salt, PBKDF2_ITER, 32, 'sha512');
        pending.catch(() => keyCache.delete(cacheKey));
    }
    keyCache.set(cacheKey, pending);
    if (keyCache.size > MAX_CACHED_KEYS) keyCache.delete(keyCache.keys().next().value);
    return pending;
}

function isEncryptedBuffer(buf) {
    return buf.length > MAGIC.length + SALT_LEN + IV_LEN + TAG_LEN
        && buf.subarray(0, MAGIC.length).equals(MAGIC);
}

/**
 * Encrypt a plaintext buffer into the sealed on-disk format.
 */
async function encryptBuffer(plain) {
    const iv = crypto.randomBytes(IV_LEN);
    const key = await deriveKey(writeSalt);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LEN });
    const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([MAGIC, writeSalt, iv, cipher.getAuthTag(), ciphertext]);
}

/**
 * Decrypt a sealed buffer. Throws on tampering (GCM auth failure).
 */
async function decryptBuffer(sealed) {
    let off = MAGIC.length;
    const salt = sealed.subarray(off, off += SALT_LEN);
    const iv = sealed.subarray(off, off += IV_LEN);
    const tag = sealed.subarray(off, off += TAG_LEN);
    const ciphertext = sealed.subarray(off);
    const key = await deriveKey(salt);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LEN });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Encrypt a file in place (no-op if already encrypted).
 */
async function encryptFileInPlace(filePath) {
    const buf = await fs.promises.readFile(filePath);
    if (isEncryptedBuffer(buf)) return false;
    const sealed = await encryptBuffer(buf);
    const tmp = `${filePath}.tmp-${crypto.randomUUID()}`;
    try {
        await fs.promises.writeFile(tmp, sealed, { mode: 0o600 });
        await fs.promises.rename(tmp, filePath); // atomic replace
    } catch (error) {
        await fs.promises.unlink(tmp).catch(() => {});
        throw error;
    }
    return true;
}

/**
 * Read a file, decrypting if sealed; plaintext legacy files pass through.
 */
async function readDecrypted(filePath) {
    const buf = await fs.promises.readFile(filePath);
    return isEncryptedBuffer(buf) ? decryptBuffer(buf) : buf;
}

module.exports = { encryptFileInPlace, readDecrypted, encryptBuffer, decryptBuffer, isEncryptedBuffer };
