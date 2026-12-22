/**
 * JWT Utility
 * Token generation and verification
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const tokenBlacklist = require('./token-blacklist');

// Validate required environment variables at startup
if (!process.env.JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is required');
}
if (!process.env.JWT_REFRESH_SECRET) {
  throw new Error('FATAL: JWT_REFRESH_SECRET environment variable is required');
}
if (process.env.NODE_ENV !== 'test') {
  if (process.env.JWT_SECRET.length < 32 || process.env.JWT_REFRESH_SECRET.length < 32) {
    throw new Error('FATAL: JWT_SECRET and JWT_REFRESH_SECRET must be at least 32 characters');
  }
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    throw new Error('FATAL: JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }
}

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
const REGISTRATION_EXPIRES_IN = '30m';

// Each token kind has its own audience, so one can never stand in for another.
const ALGORITHM = 'HS256';
const ISSUER = 'rohwinbghit';
const AUDIENCE = {
  access: 'rohwinbghit-users',
  refresh: 'rohwinbghit-refresh',
  registration: 'rohwinbghit-registration',
};

const signOptions = (kind, expiresIn) => ({
  algorithm: ALGORITHM,
  issuer: ISSUER,
  audience: AUDIENCE[kind],
  expiresIn,
});

const verifyOptions = (kind) => ({
  algorithms: [ALGORITHM],
  issuer: ISSUER,
  audience: AUDIENCE[kind],
});

class JWTUtil {
  /**
   * Generate access token
   * @param {Object} payload - Token payload
   * @returns {string} JWT token
   */
  static generateAccessToken(payload) {
    // `ims`: issue time in ms. `iat` only has 1s precision, too coarse to tell
    // a token issued just BEFORE a "log out everywhere" from one issued just after.
    return jwt.sign({ ...payload, ims: Date.now() }, JWT_SECRET, signOptions('access', JWT_EXPIRES_IN));
  }

  /**
   * Generate refresh token
   * @param {Object} payload - Token payload
   * @returns {string} Refresh token
   */
  static generateRefreshToken(payload) {
    return jwt.sign(
      { ...payload, type: 'refresh', ims: Date.now(), jti: crypto.randomUUID() },
      JWT_REFRESH_SECRET,
      signOptions('refresh', JWT_REFRESH_EXPIRES_IN)
    );
  }

  /**
   * Verify access token
   * @param {string} token - JWT token
   * @returns {Object} Decoded payload
   */
  static verifyAccessToken(token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET, verifyOptions('access'));
      if (!decoded.userId || decoded.registration || decoded.type === 'refresh') {
        throw new Error('not an access token');
      }
      return decoded;
    } catch (error) {
      throw new Error(`Invalid token: ${error.message}`);
    }
  }

  /**
   * Verify refresh token
   * @param {string} token - Refresh token
   * @returns {Object} Decoded payload
   */
  static verifyRefreshToken(token) {
    try {
      const decoded = jwt.verify(token, JWT_REFRESH_SECRET, verifyOptions('refresh'));
      if (!decoded.userId || decoded.type !== 'refresh') {
        throw new Error('not a refresh token');
      }
      return decoded;
    } catch (error) {
      throw new Error(`Invalid refresh token: ${error.message}`);
    }
  }

  /**
   * Verify the temporary token issued after OTP verification
   * @param {string} token - Registration token
   * @returns {Object} Decoded payload { phone, role }
   */
  static verifyRegistrationToken(token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET, verifyOptions('registration'));
      if (!decoded.registration || !decoded.phone) {
        throw new Error('not a registration token');
      }
      return decoded;
    } catch (error) {
      throw new Error(`Invalid registration token: ${error.message}`);
    }
  }

  /**
   * Decode token without verification
   * @param {string} token - JWT token
   * @returns {Object} Decoded payload
   */
  static decode(token) {
    return jwt.decode(token);
  }

  /**
   * Generate token pair
   * @param {Object} user - User object
   * @returns {Object} Token pair
   */
  static generateTokenPair(user) {
    const payload = {
      userId: user.id,
      email: user.email,
      role: user.role
    };

    const accessToken = this.generateAccessToken(payload);
    const refreshToken = this.generateRefreshToken({ userId: user.id });

    return {
      accessToken,
      refreshToken,
      expiresIn: JWT_EXPIRES_IN,
      tokenType: 'Bearer'
    };
  }

  /**
   * Get token expiration time
   * @param {string} token - JWT token
   * @returns {number} Expiration timestamp
   */
  static getExpirationTime(token) {
    const decoded = this.decode(token);
    return decoded ? decoded.exp : null;
  }

  /**
   * Check if token is expired
   * @param {string} token - JWT token
   * @returns {boolean} Is expired
   */
  static isExpired(token) {
    const exp = this.getExpirationTime(token);
    if (!exp) return true;
    return Date.now() >= exp * 1000;
  }

  /**
   * Get time until expiration
   * @param {string} token - JWT token
   * @returns {number} Milliseconds until expiration
   */
  static getTimeUntilExpiration(token) {
    const exp = this.getExpirationTime(token);
    if (!exp) return 0;
    return Math.max(0, exp * 1000 - Date.now());
  }

  /**
   * Blacklist a token (for logout)
   * @param {string} token - JWT token to blacklist
   */
  static async blacklist(token) {
    const expirySeconds = this.getTimeUntilExpiration(token) / 1000;
    if (expirySeconds > 0) {
      await tokenBlacklist.add(token, expirySeconds);
    }
  }

  /**
   * Check if token is blacklisted
   * @param {string} token - JWT token to check
   * @returns {boolean} True if token is blacklisted
   */
  static async isBlacklisted(token) {
    return await tokenBlacklist.has(token);
  }

  /**
   * Atomically spend a single-use token (refresh rotation, registration).
   * @param {string} token - JWT token
   * @returns {Promise<boolean>} True only for the first use
   */
  static async consume(token) {
    return await tokenBlacklist.consume(token, this.getTimeUntilExpiration(token) / 1000);
  }

  /** False while the revocation store is down in production. */
  static isRevocationAvailable() {
    return tokenBlacklist.isAvailable();
  }

  /**
   * Generate a temporary token for registration (after OTP verification)
   * @param {Object} payload { phone, role }
   * @returns {string} token
   */
  static generateRegistrationToken(payload) {
    return jwt.sign(
      { ...payload, phone: require('./phone.util').requirePhone(payload.phone), registration: true, jti: crypto.randomUUID() },
      JWT_SECRET,
      signOptions('registration', REGISTRATION_EXPIRES_IN)
    );
  }
}

module.exports = JWTUtil;
