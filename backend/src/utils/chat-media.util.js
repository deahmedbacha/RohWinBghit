/**
 * Chat media (photos, voice notes)
 *
 * Files are private. Messages store a canonical path (/uploads/chats/<file>);
 * clients only ever receive a short-lived signed URL, usable directly in
 * <img>/<audio>/<Image> which cannot send an Authorization header.
 */

'use strict';

const crypto = require('crypto');
const path = require('path');
const { CHATS_DIR, AUDIO_DIR } = require('../config/uploads');

const FILE_NAME = /^[A-Za-z0-9][\w-]*\.[A-Za-z0-9]{2,5}$/;
const WINDOW_MS = 60 * 60 * 1000;
const MEDIA_TYPES = ['image', 'audio'];

const FOLDERS = { chats: CHATS_DIR, audio: AUDIO_DIR };

const signingKey = () => crypto.createHmac('sha256', process.env.JWT_SECRET).update('chat-media-v1').digest();

const sign = (folder, filename, exp) => crypto
    .createHmac('sha256', signingKey())
    .update(`${folder}/${filename}:${exp}`)
    .digest('base64url');

/**
 * Canonical path of a media reference sent by a client or stored in an old
 * message: "/uploads/chats/x.jpg", "https://<our api>/uploads/audio/x.m4a" or a
 * signed URL. The host is dropped, so the result always points to OUR storage.
 * @returns {string|null}
 */
function parseMediaRef(value) {
    if (typeof value !== 'string' || value.length > 2048) return null;
    const match = value.trim().match(/^(?:https?:\/\/[^/?#]+)?(?:\/[\w-]+)*\/(?:uploads|chats\/media)\/(chats|audio)\/([^/?#]+)(?:\?[^#]*)?$/);
    return match && FILE_NAME.test(match[2]) ? `/uploads/${match[1]}/${match[2]}` : null;
}

function signMediaPath(canonical, baseUrl = process.env.BASE_URL || '') {
    const [, , folder, filename] = canonical.split('/');
    // Rounded expiry: the URL stays identical within an hour, so clients that
    // poll keep their image cache and never restart a playing voice note.
    const exp = (Math.floor(Date.now() / WINDOW_MS) + 2) * WINDOW_MS;
    const prefix = process.env.API_PREFIX || '/api';
    return `${baseUrl.replace(/\/+$/, '')}${prefix}/chats/media/${folder}/${filename}?exp=${exp}&sig=${sign(folder, filename, exp)}`;
}

function verifySignature({ folder, filename, exp, sig }) {
    const expiry = Number(exp);
    if (!Number.isSafeInteger(expiry) || expiry < Date.now() || typeof sig !== 'string') return false;
    const expected = Buffer.from(sign(folder, filename, expiry));
    const received = Buffer.from(sig);
    return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

/** Absolute file path, or null if the reference is malformed. */
function mediaFilePath(folder, filename) {
    if (!Object.prototype.hasOwnProperty.call(FOLDERS, folder) || !FILE_NAME.test(filename)) return null;
    return path.join(FOLDERS[folder], filename);
}

/** Replace stored paths by signed URLs before a message leaves the server. */
function presentMessage(message, baseUrl) {
    if (!message || !MEDIA_TYPES.includes(message.type)) return message;
    const presented = { ...message };
    for (const field of ['content', 'media_url']) {
        const ref = parseMediaRef(presented[field]);
        if (ref) presented[field] = signMediaPath(ref, baseUrl);
        else if (/^https?:\/\//i.test(presented[field] || '')) presented[field] = null; // legacy external link
    }
    return presented;
}

module.exports = {
    MEDIA_TYPES,
    parseMediaRef,
    signMediaPath,
    verifySignature,
    mediaFilePath,
    presentMessage,
};
