const JWTUtil = require('../src/utils/jwt.util');
require('dotenv').config();

describe('Auth Utilities - JWT', () => {
    beforeAll(() => {
        // Ensure secret exists for tests so it doesn't fail if env is missing
        process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';
    });

    it('should generate and verify an access token correctly', () => {
        const payload = { userId: '12345', role: 'driver' };
        const token = JWTUtil.generateAccessToken(payload);
        
        expect(token).toBeDefined();
        expect(typeof token).toBe('string');

        const decoded = JWTUtil.verifyAccessToken(token);
        expect(decoded).toBeDefined();
        expect(decoded.userId).toBe(payload.userId);
        expect(decoded.role).toBe(payload.role);
    });

    it('should generate and verify a refresh token correctly', () => {
        const payload = { userId: 'abcde', role: 'passenger' };
        const token = JWTUtil.generateRefreshToken(payload);
        
        expect(token).toBeDefined();

        const decoded = JWTUtil.verifyRefreshToken(token);
        expect(decoded).toBeDefined();
        expect(decoded.userId).toBe(payload.userId);
        expect(decoded.role).toBe(payload.role);
    });

    it('should throw an error for an invalid artificial token', () => {
        expect(() => {
            JWTUtil.verifyAccessToken('invalid.token.string');
        }).toThrow();
    });
});
