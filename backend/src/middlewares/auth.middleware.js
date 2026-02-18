/**
 * Authentication & Authorization Middleware
 */

const JWTUtil = require('../utils/jwt.util');
const ResponseUtil = require('../utils/response.util');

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
        req.user = decoded;
        next();
    } catch (error) {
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
                req.user = JWTUtil.verifyAccessToken(token);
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
