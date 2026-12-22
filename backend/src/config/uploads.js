/**
 * Upload locations.
 *
 * PUBLIC    avatars, vehicles (photos)      → served by express.static
 * PRIVATE   chats, audio                    → signed URL / chat participants only
 *           verifications (KYC, documents)  → encrypted at rest, authenticated streams
 *           tmp (biometric frames)          → deleted as soon as they are processed
 */

'use strict';

const path = require('path');

const UPLOADS_ROOT = process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(__dirname, '../../uploads');

const dirFor = (name) => path.join(UPLOADS_ROOT, name);

module.exports = {
    UPLOADS_ROOT,
    AVATARS_DIR: dirFor('avatars'),
    VEHICLES_DIR: dirFor('vehicles'),
    CHATS_DIR: dirFor('chats'),
    AUDIO_DIR: dirFor('audio'),
    VERIFICATIONS_DIR: dirFor('verifications'),
    TMP_DIR: dirFor('tmp'),
};
