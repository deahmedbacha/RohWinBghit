/**
 * OTP Service — one-time codes for phone login and phone change.
 *
 * Codes are random, stored hashed, valid 10 minutes and limited to 5 attempts.
 */

'use strict';

const { requirePhone } = require('../utils/phone.util');
const crypto = require('crypto');

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

const hashesMatch = (a, b) => {
    const left = Buffer.from(String(a));
    const right = Buffer.from(String(b));
    return left.length === right.length && crypto.timingSafeEqual(left, right);
};

/**
 * Create (and replace) the pending code of a phone number.
 * @returns {Promise<{code: string, expiresAt: Date}>} the clear code, for SMS delivery only
 */
async function issue(db, { phone, role = 'passenger' }) {
    phone = requirePhone(phone);
    const code = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await db.transaction(async (trx) => {
        await trx('otp_verifications').where({ phone }).del();
        await trx('otp_verifications').insert({
            phone,
            otp_hash: sha256(code),
            role,
            attempts: 0,
            expires_at: expiresAt,
        });
    });
    return { code, expiresAt };
}

/**
 * Check a submitted code and burn it on success.
 * @returns {Promise<{ok: boolean, expired?: boolean, entry?: Object}>}
 */
async function verify(db, { phone, code }) {
    phone = requirePhone(phone);
    const latest = await db('otp_verifications').where({ phone }).orderBy('created_at', 'desc').first('id');
    if (!latest) return { ok: false };

    // Count the attempt BEFORE comparing: parallel guesses cannot exceed the cap
    const [entry] = await db('otp_verifications')
        .where({ id: latest.id })
        .where('attempts', '<', MAX_ATTEMPTS)
        .update({ attempts: db.raw('attempts + 1') })
        .returning('*');
    if (!entry) {
        await db('otp_verifications').where({ id: latest.id }).del();
        return { ok: false };
    }

    if (new Date(entry.expires_at) < new Date()) {
        await db('otp_verifications').where({ id: entry.id }).del();
        return { ok: false, expired: true };
    }

    if (!hashesMatch(entry.otp_hash, sha256(code))) {
        if (entry.attempts >= MAX_ATTEMPTS) {
            await db('otp_verifications').where({ id: entry.id }).del();
        }
        return { ok: false };
    }

    // Single use: only the request that actually deletes the row wins
    const burned = await db('otp_verifications').where({ id: entry.id }).del();
    return burned ? { ok: true, entry } : { ok: false };
}

module.exports = { issue, verify, OTP_TTL_MS, MAX_ATTEMPTS };
