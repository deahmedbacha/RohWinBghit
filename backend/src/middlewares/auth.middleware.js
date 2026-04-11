/**
 * Authentication & Authorization Middleware
 */

const JWTUtil = require('../utils/jwt.util');
const ResponseUtil = require('../utils/response.util');
const knex = require('knex')(require('../config/database'));
const redis = require('../config/redis');

const LOGOUT_ALL_CACHE_TTL = 60; // seconds

/**
 * Check whether the token was issued before the user's last global logout.
 * Cached in Redis for 60s to avoid a DB hit per request.
 */
async function isTokenPreLogoutAll(userId, tokenIatSeconds) {
    if (!userId || !tokenIatSeconds) return false;

    const cacheKey = `user:logout_all:${userId}`;
    let cached;
    try {
        cached = await redis.get(cacheKey);
    } catch (e) {
        cached = null;
    }

    let lastLogoutMs;
    if (cached !== null && cached !== undefined) {
        lastLogoutMs = parseInt(cached, 10);
    } else {
        const row = await knex('users').where({ id: userId }).first('last_logout_all_at');
        lastLogoutMs = row && row.last_logout_all_at ? new Date(row.last_logout_all_at).getTime() : 0;
        try {
            await redis.set(cacheKey, String(lastLogoutMs), 'EX', LOGOUT_ALL_CACHE_TTL);
        } catch (e) { /* cache best-effort */ }
    }

    if (!lastLogoutMs) return false;
    return tokenIatSeconds * 1000 < lastLogoutMs;
}

/**
 * Require valid JWT — sets req.user
 */
const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return ResponseUtil.unauthorized(res, 'Access token required');
        }

        const token = authHeader.split(' ')[1];

        if (await JWTUtil.isBlacklisted(token)) {
            return ResponseUtil.unauthorized(res, 'Token has been revoked');
        }

        const decoded = JWTUtil.verifyAccessToken(token);

        if (await isTokenPreLogoutAll(decoded.userId, decoded.iat)) {
            console.error('[auth.middleware] Session revoked for user:', decoded.userId);
            return ResponseUtil.unauthorized(res, 'Session revoked — please log in again');
        }

        req.user = decoded;
        req.token = token;
        next();
    } catch (error) {
        console.error('[auth.middleware] Token validation failed:', error.message);
        return ResponseUtil.unauthorized(res, 'Invalid or expired token');
    }
};

/**
 * Optional JWT — sets req.user if valid token present, continues otherwise
 */
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            if (!(await JWTUtil.isBlacklisted(token))) {
                const decoded = JWTUtil.verifyAccessToken(token);
                if (!(await isTokenPreLogoutAll(decoded.userId, decoded.iat))) {
                    req.user = decoded;
                    req.token = token;
                }
            }
        }
    } catch (error) {
        // Token invalid — continue without auth
    }
    next();
};

/**
 * Role-based authorization — must be used AFTER authenticate
 * @param {string[]} roles - Allowed roles
 */
const checkRole = (roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return ResponseUtil.forbidden(res, 'Access denied: insufficient permissions');
    }
    next();
};

module.exports = { authenticate, optionalAuth, checkRole };
