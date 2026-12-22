const encryptionService = require('../services/encryption.service');
const logger = require('../config/logger');

/**
 * Readable licence plate of a vehicle row, or null.
 * Rows without IV/tag predate encryption and hold the plate in clear.
 */
function decryptPlate(row) {
    if (!row?.license_plate_encrypted) return null;
    if (!row.license_plate_iv || !row.license_plate_auth_tag) return row.license_plate_encrypted;
    try {
        return encryptionService.decrypt({
            encrypted: row.license_plate_encrypted,
            iv: row.license_plate_iv,
            authTag: row.license_plate_auth_tag,
            salt: row.license_plate_salt || '',
        });
    } catch {
        logger.warn('Licence plate could not be decrypted'); // never expose the ciphertext
        return null;
    }
}

module.exports = { decryptPlate };
