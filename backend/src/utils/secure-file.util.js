/**
 * Secure file storage for KYC documents (ID cards, selfies).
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

const MAGIC = Buffer.from('KYC1');
const SALT_LEN = 16;
const IV_LEN = 12; // GCM standard nonce size
const TAG_LEN = 16;
const PBKDF2_ITER = 10000;

function masterKey() {
    const key = process.env.ENCRYPTION_KEY;
    if (!key || key.length < 32) {
        throw new Error('ENCRYPTION_KEY (>=32 chars) is required for KYC file encryption');
    }
    return key;
}

function deriveKey(salt) {
    return crypto.pbkdf2Sync(masterKey(), salt, PBKDF2_ITER, 32, 'sha512');
}

function isEncryptedBuffer(buf) {
    return buf.length > MAGIC.length + SALT_LEN + IV_LEN + TAG_LEN
        && buf.subarray(0, MAGIC.length).equals(MAGIC);
}

/**
 * Encrypt a plaintext buffer into the sealed on-disk format.
 */
function encryptBuffer(plain) {
    const salt = crypto.randomBytes(SALT_LEN);
    const iv = crypto.randomBytes(IV_LEN);
    const key = deriveKey(salt);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), ciphertext]);
}

/**
 * Decrypt a sealed buffer. Throws on tampering (GCM auth failure).
 */
function decryptBuffer(sealed) {
    let off = MAGIC.length;
    const salt = sealed.subarray(off, off += SALT_LEN);
    const iv = sealed.subarray(off, off += IV_LEN);
    const tag = sealed.subarray(off, off += TAG_LEN);
    const ciphertext = sealed.subarray(off);
    const key = deriveKey(salt);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Encrypt a file in place (no-op if already encrypted).
 */
function encryptFileInPlace(filePath) {
    const buf = fs.readFileSync(filePath);
    if (isEncryptedBuffer(buf)) return false;
    const sealed = encryptBuffer(buf);
    const tmp = `${filePath}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, sealed);
    fs.renameSync(tmp, filePath); // atomic replace
    return true;
}

/**
 * Read a file, decrypting if sealed; plaintext legacy files pass through.
 */
function readDecrypted(filePath) {
    const buf = fs.readFileSync(filePath);
    return isEncryptedBuffer(buf) ? decryptBuffer(buf) : buf;
}

module.exports = { encryptFileInPlace, readDecrypted, encryptBuffer, decryptBuffer, isEncryptedBuffer };
