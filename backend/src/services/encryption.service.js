/**
 * Encryption Service
 * AES-256-GCM encryption for sensitive data
 */

const crypto = require('crypto');
const logger = require('../config/logger');

class EncryptionService {
  constructor() {
    this.algorithm = 'aes-256-gcm';
    this.keyLength = 32;
    this.ivLength = 12; // GCM standard nonce; 16-byte IVs of older rows still decrypt
    this.authTagLength = 16;
    this.saltLength = 64;
    this.iterations = 100000;
    this.digest = 'sha512';

    // Master key from environment - must be 32 characters for AES-256
    if (!process.env.ENCRYPTION_KEY) {
      throw new Error('FATAL: ENCRYPTION_KEY environment variable is required');
    }
    if (process.env.ENCRYPTION_KEY.length < 32) {
      throw new Error('FATAL: ENCRYPTION_KEY must be at least 32 characters');
    }
    this.masterKey = process.env.ENCRYPTION_KEY;
  }

  /**
   * Derive encryption key from password and salt
   * @param {string} password - Password/key
   * @param {Buffer} salt - Salt
   * @returns {Buffer} Derived key
   */
  deriveKey(password, salt) {
    return crypto.pbkdf2Sync(
      password,
      salt,
      this.iterations,
      this.keyLength,
      this.digest
    );
  }

  /**
   * Encrypt data
   * @param {string} text - Text to encrypt
   * @param {string} keyOverride - Optional custom key
   * @returns {Object} Encrypted data with IV and auth tag
   */
  encrypt(text, keyOverride = null) {
    try {
      if (!text) return null;

      // Generate random salt
      const salt = crypto.randomBytes(this.saltLength);

      // Derive key
      const key = this.deriveKey(keyOverride || this.masterKey, salt);

      // Generate random IV
      const iv = crypto.randomBytes(this.ivLength);

      // Create cipher
      const cipher = crypto.createCipheriv(this.algorithm, key, iv, { authTagLength: this.authTagLength });

      // Encrypt
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      // Get auth tag
      const authTag = cipher.getAuthTag();

      // Combine salt + iv + authTag + encrypted for storage
      return {
        encrypted: encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex'),
        salt: salt.toString('hex')
      };
    } catch (error) {
      logger.error('Encryption error', { error: error.message });
      throw new Error('Encryption failed');
    }
  }

  /**
   * Decrypt data
   * @param {Object} encryptedData - Encrypted data object
   * @param {string} keyOverride - Optional custom key
   * @returns {string} Decrypted text
   */
  decrypt(encryptedData, keyOverride = null) {
    try {
      if (!encryptedData || !encryptedData.encrypted) return null;

      const { encrypted, iv, authTag, salt } = encryptedData;

      // Convert from hex
      const ivBuffer = Buffer.from(iv, 'hex');
      const authTagBuffer = Buffer.from(authTag, 'hex');
      const saltBuffer = Buffer.from(salt, 'hex');

      // GCM accepts truncated tags, which are far easier to forge
      if (authTagBuffer.length !== this.authTagLength) {
        throw new Error('Invalid authentication tag length');
      }

      // Derive key
      const key = this.deriveKey(keyOverride || this.masterKey, saltBuffer);

      // Create decipher
      const decipher = crypto.createDecipheriv(this.algorithm, key, ivBuffer, { authTagLength: this.authTagLength });
      decipher.setAuthTag(authTagBuffer);

      // Decrypt
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      logger.error('Decryption error', { error: error.message });
      throw new Error('Decryption failed - data may be corrupted or key is incorrect');
    }
  }

  /**
   * Hash data using SHA-256
   * @param {string} data - Data to hash
   * @returns {string} Hash
   */
  hash(data) {
    return crypto
      .createHash('sha256')
      .update(data)
      .digest('hex');
  }

  /**
   * Hash with salt
   * @param {string} data - Data to hash
   * @param {string} salt - Salt
   * @returns {string} Salted hash
   */
  hashWithSalt(data, salt) {
    return crypto
      .createHmac('sha256', salt)
      .update(data)
      .digest('hex');
  }

  /**
   * Generate random token
   * @param {number} length - Token length
   * @returns {string} Random token
   */
  generateToken(length = 32) {
    return crypto
      .randomBytes(length)
      .toString('hex');
  }

  /**
   * Generate secure random string
   * @param {number} length - String length
   * @returns {string} Random string
   */
  generateRandomString(length = 16) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    // randomInt has no modulo bias
    return Array.from({ length }, () => chars[crypto.randomInt(chars.length)]).join('');
  }

  /**
   * Generate QR code data for booking
   * @param {Object} bookingData - Booking data
   * @returns {string} QR code data string
   */
  generateQRCodeData(bookingData) {
    const data = {
      b: bookingData.bookingId,
      t: bookingData.tripId,
      p: bookingData.passengerId,
      s: bookingData.seats,
      ts: Date.now()
    };

    // Create a signed hash to prevent tampering
    const dataString = JSON.stringify(data);
    return Buffer.from(JSON.stringify({
      d: data,
      s: this.signQRCodeData(dataString)
    })).toString('base64');
  }

  /** Full HMAC-SHA256, with a key derived for this single purpose */
  signQRCodeData(dataString) {
    const key = crypto.createHmac('sha256', this.masterKey).update('booking-qr-v1').digest();
    return crypto.createHmac('sha256', key).update(dataString).digest('hex');
  }

  /**
   * Verify QR code data
   * @param {string} qrData - QR code data
   * @param {number} maxAgeMs - Oldest accepted code
   * @returns {Object|null} Verified data or null
   */
  verifyQRCodeData(qrData, maxAgeMs = 24 * 60 * 60 * 1000) {
    try {
      const parsed = JSON.parse(Buffer.from(qrData, 'base64').toString());
      const { d, s } = parsed;

      // Verify signature
      const dataString = JSON.stringify(d);
      const expected = Buffer.from(this.signQRCodeData(dataString), 'hex');
      const received = Buffer.from(String(s), 'hex');
      if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
        return null;
      }

      // Signed but stale (or post-dated) codes cannot be replayed
      const age = Date.now() - Number(d.ts);
      if (!Number.isFinite(age) || age > maxAgeMs || age < -5 * 60 * 1000) {
        return null;
      }

      return d;
    } catch (error) {
      return null;
    }
  }

  /**
   * Mask sensitive data
   * @param {string} data - Data to mask
   * @param {number} visibleStart - Visible chars at start
   * @param {number} visibleEnd - Visible chars at end
   * @returns {string} Masked data
   */
  mask(data, visibleStart = 2, visibleEnd = 2) {
    if (!data || data.length <= visibleStart + visibleEnd) {
      return data;
    }

    const start = data.substring(0, visibleStart);
    const end = data.substring(data.length - visibleEnd);
    const masked = '*'.repeat(data.length - visibleStart - visibleEnd);

    return `${start}${masked}${end}`;
  }

  /**
   * Encrypt object fields selectively
   * @param {Object} obj - Object to encrypt
   * @param {Array<string>} fields - Fields to encrypt
   * @returns {Object} Object with encrypted fields
   */
  encryptFields(obj, fields) {
    const encrypted = { ...obj };

    for (const field of fields) {
      if (obj[field]) {
        encrypted[field] = this.encrypt(obj[field]);
      }
    }

    return encrypted;
  }

  /**
   * Decrypt object fields selectively
   * @param {Object} obj - Object with encrypted fields
   * @param {Array<string>} fields - Fields to decrypt
   * @returns {Object} Object with decrypted fields
   */
  decryptFields(obj, fields) {
    const decrypted = { ...obj };

    for (const field of fields) {
      if (obj[field] && typeof obj[field] === 'object' && obj[field].encrypted) {
        decrypted[field] = this.decrypt(obj[field]);
      }
    }

    return decrypted;
  }
}

// Export singleton instance
module.exports = new EncryptionService();
