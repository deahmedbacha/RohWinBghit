'use strict';

const sharp = require('sharp');

const MAX_SIDE = 4096; // larger images are refused by the AI service

/**
 * High-resolution photos (48 MP phones) reduced to what the AI service accepts.
 * Anything else is returned untouched.
 * @param {Buffer} buffer
 * @returns {Promise<Buffer>}
 */
async function fitForAi(buffer) {
    const { width, height } = await sharp(buffer).metadata().catch(() => ({ width: 0, height: 0 }));
    if (Math.max(width, height) <= MAX_SIDE) return buffer;
    return sharp(buffer)
        .rotate() // apply the EXIF orientation, lost when re-encoding
        .resize(MAX_SIDE, MAX_SIDE, { fit: 'inside' })
        .jpeg({ quality: 92 })
        .toBuffer();
}

module.exports = { fitForAi };
