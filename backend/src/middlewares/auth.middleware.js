/**
 * Authentication & Authorization Middleware
 */

const JWTUtil = require('../utils/jwt.util');
const ResponseUtil = require('../utils/response.util');
const { isTokenPreLogoutAll, getAccountState } = require('../utils/session.util');
const logger = require('../config/logger');

const bearerToken = (req) => {
    const header = req.headers.authorization;
    return header && header.startsWith('Bearer ') ? header.slice(7).trim() : null;
};

/**
 * Full access-token check: signature, revocation, account state.
 * Shared by REST and Socket.IO so both enforce exactly the same rules.
 * @returns {Promise<{user: Object|null, reason: string|null}>}
 */
async function resolveSession(token) {
    let decoded;
    try {
        decoded = JWTUtil.verifyAccessToken(token);
    } catch {
        return { user: null, reason: 'Invalid or expired token' };
    }
    if (await JWTUtil.isBlacklisted(token)) {
        return { user: null, reason: 'Token has been revoked' };
    }
    if (await isTokenPreLogoutAll(decoded.userId, decoded.iat, decoded.ims)) {
        return { user: null, reason: 'Session revoked — please log in again' };
    }
    const account = await getAccountState(decoded.userId);
    if (!account.active) {
        return { user: null, reason: 'Account disabled' };
    }
    // The database role wins over the one frozen in the token
    return { user: { ...decoded, role: account.role }, reason: null };
}

/**
 * Require valid JWT — sets req.user
 */
const authenticate = async (req, res, next) => {
    const token = bearerToken(req);
    if (!token) {
        return ResponseUtil.unauthorized(res, 'Access token required');
    }
    try {
        // Outage ≠ bad credentials: 503 keeps clients from discarding valid sessions
        if (!JWTUtil.isRevocationAvailable()) {
            return ResponseUtil.error(res, 'Authentication temporarily unavailable', 503);
        }
        const { user, reason } = await resolveSession(token);
        if (!user) return ResponseUtil.unauthorized(res, reason);

        req.user = user;
        req.token = token;
    } catch (error) {
        logger.error('[auth.middleware] session check failed', { error: error.message });
        return ResponseUtil.error(res, 'Authentication temporarily unavailable', 503);
    }
    return next();
};

/**
 * Optional JWT — sets req.user if valid token present, continues otherwise
 */
const optionalAuth = async (req, res, next) => {
    const token = bearerToken(req);
    if (token) {
        try {
            const { user } = await resolveSession(token);
            if (user) {
                req.user = user;
                req.token = token;
            }
        } catch {
            // Session cannot be checked — continue without auth
        }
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

module.exports = { authenticate, optionalAuth, checkRole, resolveSession, isTokenPreLogoutAll };
