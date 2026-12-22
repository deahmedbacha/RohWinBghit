const JWTUtil = require('../src/utils/jwt.util');
const jwt = require('jsonwebtoken');

describe('JWT Utility', () => {
    const user = { id: 123, email: 'test@test.com', role: 'passenger' };

    test('generateTokenPair should return valid tokens', () => {
        const tokens = JWTUtil.generateTokenPair(user);
        expect(tokens.accessToken).toBeDefined();
        expect(tokens.refreshToken).toBeDefined();
        
        const decoded = JWTUtil.verifyAccessToken(tokens.accessToken);
        expect(decoded.userId).toBe(user.id);
    });

    test('isExpired returns true for expired token', () => {
        const expiredToken = jwt.sign({ exp: Math.floor(Date.now() / 1000) - 3600 }, process.env.JWT_SECRET);
        expect(JWTUtil.isExpired(expiredToken)).toBe(true);
    });

    test('isExpired returns true for null exp', () => {
        const noExpToken = jwt.sign({ some: 'data' }, process.env.JWT_SECRET);
        expect(JWTUtil.isExpired(noExpToken)).toBe(true);
    });

    test('getTimeUntilExpiration returns 0 for no exp', () => {
        const noExpToken = jwt.sign({ some: 'data' }, process.env.JWT_SECRET);
        expect(JWTUtil.getTimeUntilExpiration(noExpToken)).toBe(0);
    });

    test('verifyAccessToken throws friendly error on invalid token', () => {
        expect(() => JWTUtil.verifyAccessToken('invalid')).toThrow('Invalid token');
    });

    test('verifyRefreshToken throws friendly error on invalid token', () => {
        expect(() => JWTUtil.verifyRefreshToken('invalid')).toThrow('Invalid refresh token');
    });

    test('generateRegistrationToken should have correct flag', () => {
        const token = JWTUtil.generateRegistrationToken({ phone: '555123456' });
        const decoded = JWTUtil.decode(token);
        expect(decoded.registration).toBe(true);
    });
});
