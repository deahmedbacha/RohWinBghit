/**
 * Session state helpers shared by the HTTP middleware, the refresh endpoint
 * and the Socket.IO handshake.
 */

'use strict';

const config = require('../config/database');
const redis = require('../config/redis');
const logger = require('../config/logger');

const CACHE_TTL = 60; // seconds
const logoutAllKey = (userId) => `user:logout_all:${userId}`;
const statusKey = (userId) => `user:status:${userId}`;

const revocationListeners = new Set();

async function cacheGet(key) {
    try {
        return await redis.get(key);
    } catch {
        return null;
    }
}

async function cacheSet(key, value) {
    try {
        await redis.set(key, value, 'EX', CACHE_TTL);
    } catch { /* cache best-effort */ }
}

async function cacheDel(...keys) {
    for (const key of keys) {
        try {
            await redis.del(key);
        } catch { /* cache best-effort */ }
    }
}

/**
 * Was the token issued before the user's last global logout?
 * Cached in Redis for 60s to avoid a DB hit per request.
 * @param {string} userId
 * @param {number} iatSeconds  JWT `iat`
 * @param {number} [issuedAtMs]  JWT `ims` (ms precision) when present
 */
async function isTokenPreLogoutAll(userId, iatSeconds, issuedAtMs) {
    if (!userId || !iatSeconds) return false;

    let lastLogoutMs = parseInt(await cacheGet(logoutAllKey(userId)), 10);
    if (!Number.isFinite(lastLogoutMs)) {
        const row = await config.db('users').where({ id: userId }).first('last_logout_all_at');
        lastLogoutMs = row?.last_logout_all_at ? new Date(row.last_logout_all_at).getTime() : 0;
        await cacheSet(logoutAllKey(userId), String(lastLogoutMs));
    }

    if (!lastLogoutMs) return false;
    return (issuedAtMs || iatSeconds * 1000) < lastLogoutMs;
}

/**
 * Current account state, cached for 60s.
 * @returns {Promise<{active: boolean, role: string|null}>}
 */
async function getAccountState(userId, { fresh = false } = {}) {
    if (!fresh) {
        const cached = await cacheGet(statusKey(userId));
        if (cached) {
            try {
                return JSON.parse(cached);
            } catch { /* corrupted entry — reload */ }
        }
    }

    const row = await config.db('users')
        .where({ id: userId })
        .first('role', 'is_active', 'is_suspended', 'deleted_at');
    const state = { active: isAccountActive(row), role: row?.role || null };
    await cacheSet(statusKey(userId), JSON.stringify(state));
    return state;
}

/** Raw `users` row → may this account hold a session? */
function isAccountActive(row) {
    return !!row && row.is_active === true && !row.is_suspended && !row.deleted_at;
}

/** Forget the cached state after a role / activation change. */
async function clearAccountCache(userId) {
    await cacheDel(statusKey(userId), logoutAllKey(userId));
}

/**
 * Invalidate every outstanding session of a user (access + refresh tokens,
 * live sockets).
 * @returns {Promise<Date>} the revocation time
 */
async function revokeUserSessions(db, userId) {
    const now = new Date();
    await db('users').where({ id: userId }).update({ last_logout_all_at: now, updated_at: now });
    await clearAccountCache(userId);
    for (const listener of revocationListeners) {
        try {
            listener(userId);
        } catch (err) {
            logger.error('[session] revocation listener failed', { error: err.message });
        }
    }
    return now;
}

/** Register a callback run whenever a user's sessions are revoked. */
function onSessionsRevoked(listener) {
    revocationListeners.add(listener);
    return () => revocationListeners.delete(listener);
}

module.exports = {
    isTokenPreLogoutAll,
    getAccountState,
    isAccountActive,
    clearAccountCache,
    revokeUserSessions,
    onSessionsRevoked,
};
