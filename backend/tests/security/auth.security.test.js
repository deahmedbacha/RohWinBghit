/** Regression tests — authentication, sessions and roles. */

'use strict';

const request = require('supertest');
const { createTestApp } = require('../createTestApp');
const { createTestUser, cleanDb } = require('../helpers/dbHelpers');
const JWTUtil = require('../../src/utils/jwt.util');
const otpService = require('../../src/services/otp.service');
const { collectEnvProblems } = require('../../src/config/env');
const { isOriginAllowed } = require('../../src/config/cors');

let app, db;
beforeAll(async () => { ({ app, db } = await createTestApp()); });
afterEach(() => cleanDb(db));
afterAll(async () => {
    await db.destroy();
    await require('../../src/config/database').closeDb();
    await require('../../src/utils/token-blacklist').disconnect();
});

const me = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
const refresh = (refreshToken) => request(app).post('/api/auth/refresh').send({ refreshToken });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('OTP', () => {
    const phone = '+213555000111';

    it('the code is dead after 5 wrong attempts, even for the right code', async () => {
        const { code } = await otpService.issue(db, { phone });
        const wrong = code === '111111' ? '222222' : '111111';
        for (let i = 0; i < 5; i += 1) expect((await otpService.verify(db, { phone, code: wrong })).ok).toBe(false);
        expect((await otpService.verify(db, { phone, code })).ok).toBe(false);
    });

    it('parallel guesses cannot exceed the attempt limit, and a code is single use', async () => {
        const first = await otpService.issue(db, { phone });
        const guesses = Array.from({ length: 20 }, (_, i) => String(900000 + i)).filter((c) => c !== first.code);
        await Promise.all(guesses.map((code) => otpService.verify(db, { phone, code })));
        expect((await otpService.verify(db, { phone, code: first.code })).ok).toBe(false);

        const second = await otpService.issue(db, { phone });
        const results = await Promise.all([1, 2, 3].map(() => otpService.verify(db, { phone, code: second.code })));
        expect(results.filter((r) => r.ok)).toHaveLength(1);
    });

    it('OTP_BYPASS does not bring the master code back', async () => {
        process.env.OTP_BYPASS = 'true';
        try {
            await otpService.issue(db, { phone });
            const res = await request(app).post('/api/auth/verify-otp').send({ phone, code: '000000' });
            expect(res.status).toBe(401);
        } finally {
            delete process.env.OTP_BYPASS;
        }
    });
});

describe('Tokens', () => {
    it('a registration or refresh token is not an access token', async () => {
        const { user, refreshToken } = await createTestUser(db);
        const registrationToken = JWTUtil.generateRegistrationToken({ phone: user.phone, role: 'admin' });
        expect((await me(registrationToken)).status).toBe(401);
        expect((await me(refreshToken)).status).toBe(401);
    });

    it('a refresh token works once (rotation)', async () => {
        const { refreshToken } = await createTestUser(db);
        expect((await refresh(refreshToken)).status).toBe(200);
        expect((await refresh(refreshToken)).status).toBe(401);
    });

    it('logout-all kills older access and refresh tokens, not the next session', async () => {
        const { user, accessToken, refreshToken } = await createTestUser(db);
        await pause(5);
        const res = await request(app).post('/api/auth/sessions/logout-all').set('Authorization', `Bearer ${accessToken}`);
        expect(res.status).toBe(200);
        expect((await me(accessToken)).status).toBe(401);
        expect((await refresh(refreshToken)).status).toBe(401);

        await pause(5);
        const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'Password123!' });
        expect((await me(login.body.data.accessToken)).status).toBe(200);
    });

    it('a suspended account is cut off immediately', async () => {
        const { user, accessToken, refreshToken } = await createTestUser(db);
        const { accessToken: admin } = await createTestUser(db, { role: 'admin' });
        expect((await me(accessToken)).status).toBe(200);
        await db('users').where({ id: user.id }).update({ is_active: true });
        const toggled = await request(app).patch(`/api/admin/users/${user.id}/toggle-active`).set('Authorization', `Bearer ${admin}`);
        expect(toggled.status).toBe(200);
        expect((await me(accessToken)).status).toBe(401);
        expect((await refresh(refreshToken)).status).toBe(401);
    });

    it('the role comes from the database, not from the token', async () => {
        const { user } = await createTestUser(db);
        const forged = JWTUtil.generateAccessToken({ userId: user.id, email: user.email, role: 'admin' });
        expect((await request(app).get('/api/admin/users').set('Authorization', `Bearer ${forged}`)).status).toBe(403);
    });
});

describe('Configuration', () => {
    const safe = {
        NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(40), JWT_REFRESH_SECRET: 'b'.repeat(40),
        REDIS_URL: 'redis://x', CORS_ORIGIN: 'https://app.example', AI_INTERNAL_SECRET: 'c'.repeat(40),
    };

    it('refuses to boot in production with an unsafe environment', () => {
        expect(collectEnvProblems(safe)).toEqual([]);
        for (const bad of [
            { OTP_BYPASS: 'true' }, { MOCK_AI: 'true' }, { CORS_ORIGIN: '' }, { REDIS_URL: '' },
            { JWT_SECRET: 'short' }, { JWT_REFRESH_SECRET: safe.JWT_SECRET }, { AI_INTERNAL_SECRET: 'short' },
        ]) expect(collectEnvProblems({ ...safe, ...bad })).toHaveLength(1);
    });

    it('CORS only allows listed origins and previews of our own Vercel project', () => {
        expect(isOriginAllowed('https://app.example', safe)).toBe(true);
        expect(isOriginAllowed('https://evil.vercel.app', safe)).toBe(false);
        const env = { ...safe, CORS_VERCEL_PROJECT_SLUG: 'rohwin:myteam' };
        expect(isOriginAllowed('https://rohwin-git-main-myteam.vercel.app', env)).toBe(true);
        expect(isOriginAllowed('https://rohwin-abc-evilteam.vercel.app', env)).toBe(false);
        expect(isOriginAllowed('https://rohwin-a-myteam.vercel.app.evil.com', env)).toBe(false);
    });
});
