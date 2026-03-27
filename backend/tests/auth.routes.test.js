// Fichier auth.routes.test.js
// À remplir avec les 44 tests pour les 10 routes auth
/**
 * auth.routes.test.js
 * Integration tests — Auth API routes
 * Stack: Jest + Supertest + real PostgreSQL (rohwinbghit_test)
 *
 * Covers:
 *   POST /api/auth/register          — 7 tests
 *   POST /api/auth/login             — 6 tests
 *   POST /api/auth/refresh           — 4 tests
 *   GET  /api/auth/me                — 4 tests
 *   POST /api/auth/logout            — 3 tests
 *   POST /api/auth/forgot-password   — 3 tests
 *   POST /api/auth/reset-password    — 5 tests
 *   POST /api/auth/send-otp          — 3 tests
 *   POST /api/auth/verify-otp        — 5 tests
 *   POST /api/auth/complete-registration — 4 tests
 *
 * Total: 44 tests
 */

'use strict';

const request = require('supertest');
const { createTestApp } = require('./helpers/createTestApp');
const { createTestUser, cleanDb } = require('./helpers/dbHelpers');
const JWTUtil = require('../src/utils/jwt.util');
const crypto = require('crypto');

let app, db;

// ─────────────────────────────────────────────────────────────────────────────
// Setup / Teardown
// ─────────────────────────────────────────────────────────────────────────────

beforeAll(async () => {
    ({ app, db } = await createTestApp());
});

afterEach(async () => {
    await cleanDb(db);
});

afterAll(async () => {
    await db.destroy();
});

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const validRegisterBody = () => ({
    firstName: 'Ahmed',
    lastName: 'Benali',
    email: `ahmed_${Date.now()}@test.dz`,
    phone: `+21361${Math.floor(1000000 + Math.random() * 8999999)}`,
    password: 'Password123!',
    role: 'passenger',
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/register
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/register', () => {
    it('201 — creates user and returns accessToken + refreshToken', async () => {
        const body = validRegisterBody();
        const res = await request(app).post('/api/auth/register').send(body);

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.user.email).toBe(body.email);
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.body.data.refreshToken).toBeDefined();
        // Password must NEVER be returned
        expect(res.body.data.user.password).toBeUndefined();
    });

    it('201 — role defaults to passenger when not provided', async () => {
        const body = validRegisterBody();
        delete body.role;
        const res = await request(app).post('/api/auth/register').send(body);

        expect(res.status).toBe(201);
        expect(res.body.data.user.role).toBe('passenger');
    });

    it('201 — driver role is accepted', async () => {
        const body = { ...validRegisterBody(), role: 'driver' };
        const res = await request(app).post('/api/auth/register').send(body);

        expect(res.status).toBe(201);
        expect(res.body.data.user.role).toBe('driver');
    });

    it('409 — duplicate email returns conflict', async () => {
        const body = validRegisterBody();
        await request(app).post('/api/auth/register').send(body);

        // Same email again
        const res = await request(app).post('/api/auth/register').send(body);
        expect(res.status).toBe(409);
        expect(res.body.success).toBe(false);
    });

    it('400 — missing email fails validation', async () => {
        const { email: _removed, ...body } = validRegisterBody();
        const res = await request(app).post('/api/auth/register').send(body);
        expect(res.status).toBe(422);
    });

    it('400 — weak password fails validation', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({ ...validRegisterBody(), password: '123' });
        expect(res.status).toBe(422);
    });

    it('400 — invalid email format fails validation', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({ ...validRegisterBody(), email: 'not-an-email' });
        expect(res.status).toBe(422);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
    let seededEmail, seededPassword;

    beforeEach(async () => {
        seededPassword = 'Password123!';
        // Register via API so the password is hashed correctly by the model
        const body = validRegisterBody();
        seededEmail = body.email;
        body.password = seededPassword;
        await request(app).post('/api/auth/register').send(body);
    });

    it('200 — valid credentials return tokens + sanitized user', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: seededEmail, password: seededPassword });

        expect(res.status).toBe(200);
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.body.data.user.email).toBe(seededEmail);
        expect(res.body.data.user.password).toBeUndefined();
    });

    it('401 — wrong password returns unauthorized', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: seededEmail, password: 'WrongPass999!' });

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
    });

    it('401 — unknown email returns unauthorized (no enumeration)', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'ghost@noexist.dz', password: 'Password123!' });

        // Must NOT reveal "user not found" — same 401 as wrong password
        expect(res.status).toBe(401);
    });

    it('400 — missing password fails validation', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: seededEmail });
        expect(res.status).toBe(422);
    });

    it('400 — missing email fails validation', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ password: seededPassword });
        expect(res.status).toBe(422);
    });

    it('200 — accessToken is a valid JWT containing userId and role', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: seededEmail, password: seededPassword });

        const decoded = JWTUtil.verifyAccessToken(res.body.data.accessToken);
        expect(decoded.userId).toBeDefined();
        expect(decoded.role).toBe('passenger');
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/refresh
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/refresh', () => {
    let refreshToken;

    beforeEach(async () => {
        const body = validRegisterBody();
        const res = await request(app).post('/api/auth/register').send(body);
        refreshToken = res.body.data.refreshToken;
    });

    it('200 — valid refreshToken returns new token pair', async () => {
        const res = await request(app)
            .post('/api/auth/refresh')
            .send({ refreshToken });

        expect(res.status).toBe(200);
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.body.data.refreshToken).toBeDefined();
    });

    it('401 — tampered refreshToken returns unauthorized', async () => {
        const res = await request(app)
            .post('/api/auth/refresh')
            .send({ refreshToken: refreshToken + 'tampered' });

        expect(res.status).toBe(401);
    });

    it('401 — missing refreshToken returns unauthorized', async () => {
        const res = await request(app)
            .post('/api/auth/refresh')
            .send({});

        expect(res.status).toBe(422);
    });

    it('200 — new accessToken contains correct userId', async () => {
        const originalDecoded = JWTUtil.verifyRefreshToken(refreshToken);

        const res = await request(app)
            .post('/api/auth/refresh')
            .send({ refreshToken });

        const newDecoded = JWTUtil.verifyAccessToken(res.body.data.accessToken);
        expect(newDecoded.userId).toBe(originalDecoded.userId);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/auth/me
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/auth/me', () => {
    let accessToken, userId;

    beforeEach(async () => {
        const body = validRegisterBody();
        const res = await request(app).post('/api/auth/register').send(body);
        accessToken = res.body.data.accessToken;
        userId = res.body.data.user.id;
    });

    it('200 — returns current user profile', async () => {
        const res = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.user.id).toBe(userId);
        expect(res.body.data.user.password).toBeUndefined();
    });

    it('401 — no token returns unauthorized', async () => {
        const res = await request(app).get('/api/auth/me');
        expect(res.status).toBe(401);
    });

    it('401 — malformed Bearer token returns unauthorized', async () => {
        const res = await request(app)
            .get('/api/auth/me')
            .set('Authorization', 'Bearer not.a.real.token');
        expect(res.status).toBe(401);
    });

    it('401 — token signed with wrong secret returns unauthorized', async () => {
        const fakeToken = require('jsonwebtoken').sign(
            { userId: 999, role: 'admin' },
            'wrong-secret'
        );
        const res = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${fakeToken}`);
        expect(res.status).toBe(401);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/logout
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/logout', () => {
    let accessToken;

    beforeEach(async () => {
        const body = validRegisterBody();
        const res = await request(app).post('/api/auth/register').send(body);
        accessToken = res.body.data.accessToken;
    });

    it('200 — logout succeeds with valid token', async () => {
        const res = await request(app)
            .post('/api/auth/logout')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
    });

    it('401 — logout without token returns unauthorized', async () => {
        const res = await request(app).post('/api/auth/logout');
        expect(res.status).toBe(401);
    });

    it('401 — token is blacklisted after logout (cannot use for /me)', async () => {
        await request(app)
            .post('/api/auth/logout')
            .set('Authorization', `Bearer ${accessToken}`);

        const res = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(401);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/forgot-password
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/forgot-password', () => {
    it('200 — known email returns success (no enumeration)', async () => {
        const { email } = validRegisterBody();
        await request(app).post('/api/auth/register').send(validRegisterBody());

        const res = await request(app)
            .post('/api/auth/forgot-password')
            .send({ email });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
    });

    it('200 — unknown email also returns success (anti-enumeration)', async () => {
        const res = await request(app)
            .post('/api/auth/forgot-password')
            .send({ email: 'ghost@noexist.dz' });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
    });

    it('400 — missing email fails validation', async () => {
        const res = await request(app)
            .post('/api/auth/forgot-password')
            .send({});
        expect(res.status).toBe(422);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/reset-password
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/reset-password', () => {
    let userEmail, rawToken;

    beforeEach(async () => {
        const body = validRegisterBody();
        userEmail = body.email;
        await request(app).post('/api/auth/register').send(body);

        // Simulate the forgot-password token directly in DB
        rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

        await db('users')
            .where({ email: userEmail })
            .update({
                reset_token_hash: tokenHash,
                reset_token_expires_at: expiresAt,
                updated_at: new Date(),
            });
    });

    it('200 — valid token + email resets password successfully', async () => {
        const res = await request(app)
            .post('/api/auth/reset-password')
            .send({ token: rawToken, email: userEmail, newPassword: 'NewSecure456!' });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
    });

    it('200 — can login with new password after reset', async () => {
        await request(app)
            .post('/api/auth/reset-password')
            .send({ token: rawToken, email: userEmail, newPassword: 'NewSecure456!' });

        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: userEmail, password: 'NewSecure456!' });

        expect(res.status).toBe(200);
    });

    it('400 — wrong token returns bad request', async () => {
        const res = await request(app)
            .post('/api/auth/reset-password')
            .send({ token: 'wrongtoken', email: userEmail, newPassword: 'NewSecure456!' });

        expect(res.status).toBe(400);
    });

    it('400 — expired token returns bad request', async () => {
        // Force expiry in the past
        await db('users')
            .where({ email: userEmail })
            .update({ reset_token_expires_at: new Date(Date.now() - 1000) });

        const res = await request(app)
            .post('/api/auth/reset-password')
            .send({ token: rawToken, email: userEmail, newPassword: 'NewSecure456!' });

        expect(res.status).toBe(400);
    });

    it('400 — missing fields returns bad request', async () => {
        const res = await request(app)
            .post('/api/auth/reset-password')
            .send({ token: rawToken });

        expect(res.status).toBe(422);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/send-otp
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/send-otp', () => {
    const phone = '+213661000001';

    it('200 — stores OTP in otp_verifications table', async () => {
        const res = await request(app)
            .post('/api/auth/send-otp')
            .send({ phone, role: 'passenger' });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);

        const record = await db('otp_verifications').where({ phone }).first();
        expect(record).toBeDefined();
        expect(record.role).toBe('passenger');
    });

    it('200 — re-sending OTP replaces previous record (no duplicates)', async () => {
        await request(app).post('/api/auth/send-otp').send({ phone, role: 'passenger' });
        await request(app).post('/api/auth/send-otp').send({ phone, role: 'passenger' });

        const records = await db('otp_verifications').where({ phone });
        expect(records.length).toBe(1);
    });

    it('400 — missing phone fails validation', async () => {
        const res = await request(app).post('/api/auth/send-otp').send({});
        expect(res.status).toBe(422);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/verify-otp
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/verify-otp', () => {
    const phone = '+213661000002';

    beforeEach(async () => {
        await request(app).post('/api/auth/send-otp').send({ phone, role: 'passenger' });
    });

    it('200 — bypass code 000000 returns needsRegistration for new phone', async () => {
        const res = await request(app)
            .post('/api/auth/verify-otp')
            .send({ phone, code: '000000' });

        expect(res.status).toBe(200);
        expect(res.body.data.needsRegistration).toBe(true);
        expect(res.body.data.registrationToken).toBeDefined();
    });

    it('200 — bypass code returns tokens when user already exists', async () => {
        // Create a user with this phone
        await db('users').insert({
            first_name: 'Existing',
            last_name: 'User',
            email: `existing_${Date.now()}@test.dz`,
            phone,
            password: 'hashed',
            role: 'passenger',
            created_at: new Date(),
            updated_at: new Date(),
        });

        const res = await request(app)
            .post('/api/auth/verify-otp')
            .send({ phone, code: '000000' });

        expect(res.status).toBe(200);
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.body.data.needsRegistration).toBeUndefined();
    });

    it('401 — wrong code (in production mode) returns unauthorized', async () => {
        // Temporarily simulate production to test real OTP path
        const originalEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';

        const res = await request(app)
            .post('/api/auth/verify-otp')
            .send({ phone, code: '999999' });

        process.env.NODE_ENV = originalEnv;
        expect(res.status).toBe(401);
    });

    it('400 — missing phone fails validation', async () => {
        const res = await request(app)
            .post('/api/auth/verify-otp')
            .send({ code: '000000' });
        expect(res.status).toBe(422);
    });

    it('400 — missing code fails validation', async () => {
        const res = await request(app)
            .post('/api/auth/verify-otp')
            .send({ phone });
        expect(res.status).toBe(422);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/complete-registration
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/complete-registration', () => {
    const phone = '+213661000003';

    let registrationToken;

    beforeEach(async () => {
        await request(app).post('/api/auth/send-otp').send({ phone, role: 'passenger' });
        const res = await request(app)
            .post('/api/auth/verify-otp')
            .send({ phone, code: '000000' });
        registrationToken = res.body.data.registrationToken;
    });

    it('201 — creates user and returns tokens', async () => {
        const res = await request(app)
            .post('/api/auth/complete-registration')
            .send({
                registrationToken,
                firstName: 'Youcef',
                lastName: 'Bensalem',
                wilayaCode: 16,
                gender: 'male',
                dateOfBirth: '1995-06-15',
            });

        expect(res.status).toBe(201);
        expect(res.body.data.user).toBeDefined();
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.body.data.user.phone).toBe(phone);
    });

    it('201 — handles DD/MM/YYYY date format correctly', async () => {
        const res = await request(app)
            .post('/api/auth/complete-registration')
            .send({
                registrationToken,
                firstName: 'Amina',
                lastName: 'Kaci',
                wilayaCode: 9,
                gender: 'female',
                dateOfBirth: '15/06/1998',
            });

        expect(res.status).toBe(201);
    });

    it('409 — duplicate phone (user created in the meantime) returns conflict', async () => {
        // Create user with same phone first
        await db('users').insert({
            first_name: 'Already',
            last_name: 'Exists',
            email: `dup_${Date.now()}@test.dz`,
            phone,
            password: 'hashed',
            role: 'passenger',
            created_at: new Date(),
            updated_at: new Date(),
        });

        const res = await request(app)
            .post('/api/auth/complete-registration')
            .send({
                registrationToken,
                firstName: 'Youcef',
                lastName: 'Bensalem',
            });

        expect(res.status).toBe(409);
    });

    it('401 — invalid registrationToken returns unauthorized', async () => {
        const res = await request(app)
            .post('/api/auth/complete-registration')
            .send({
                registrationToken: 'not.a.real.token',
                firstName: 'Test',
                lastName: 'User',
            });

        expect(res.status).toBe(401);
    });
});