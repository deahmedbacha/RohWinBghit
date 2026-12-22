/**
 * Refresh-token cookie for the web client.
 * Mobile clients keep sending `refreshToken` in the JSON body.
 */

'use strict';

const JWTUtil = require('./jwt.util');

const COOKIE_NAME = 'rwb_refresh';

const cookieOptions = () => ({
    httpOnly: true,
    // Browsers accept Secure cookies on http://localhost, so this is safe in dev
    secure: true,
    sameSite: 'strict',
    path: `${process.env.API_PREFIX || '/api'}/auth`,
});

function setRefreshCookie(res, refreshToken) {
    res.cookie(COOKIE_NAME, refreshToken, {
        ...cookieOptions(),
        maxAge: JWTUtil.getTimeUntilExpiration(refreshToken),
    });
}

function clearRefreshCookie(res) {
    res.clearCookie(COOKIE_NAME, cookieOptions());
}

/** Refresh token from the JSON body (mobile) or the HttpOnly cookie (web). */
function readRefreshToken(req) {
    if (typeof req.body?.refreshToken === 'string' && req.body.refreshToken) {
        return req.body.refreshToken;
    }
    for (const part of (req.headers.cookie || '').split(';')) {
        const eq = part.indexOf('=');
        if (eq > 0 && part.slice(0, eq).trim() === COOKIE_NAME) {
            try {
                return decodeURIComponent(part.slice(eq + 1).trim()) || null;
            } catch {
                return null;
            }
        }
    }
    return null;
}

module.exports = { setRefreshCookie, clearRefreshCookie, readRefreshToken, COOKIE_NAME };
