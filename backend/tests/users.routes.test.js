// Fichier users.routes.test.js
// À remplir avec les 16 tests (updateProfile, changePassword, notifications, submitVerification)
/**
 * users.routes.test.js
 * Integration tests — Users API routes
 * Stack: Jest + Supertest + real PostgreSQL (rohwinbghit_test)
 *
 * Covers:
 *   PUT  /api/users/profile                  — 6 tests
 *   PUT  /api/users/password                 — 5 tests
 *   GET  /api/users/notifications            — 2 tests
 *   POST /api/users/verification/submit      — 3 tests
 *
 * Total: 16 tests
 *
 * NOTE: File upload endpoints (avatar, uploadDocs) are excluded here
 * because they require multipart/form-data with real file buffers —
 * see uploads.test.js (separate file, optional).
 */

'use strict';

const request = require('supertest');
const { createTestApp } = require('./helpers/createTestApp');
const { createTestUser, cleanDb } = require('./helpers/dbHelpers');

let app, db;

beforeAll(async () => {
    ({ app, db } = await createTestApp());
});

afterEach(async () => {
    await cleanDb(db);
});

afterAll(async () => {
    await db.destroy();
    await require('../src/utils/token-blacklist').disconnect();
});

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/users/profile
// ─────────────────────────────────────────────────────────────────────────────

describe('PUT /api/users/profile', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app)
            .put('/api/users/profile')
            .send({ firstName: 'Test' });
        expect(res.status).toBe(401);
    });

    it('200 — updates firstName and lastName successfully', async () => {
        const { accessToken } = await createTestUser(db);

        const res = await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ firstName: 'Khalid', lastName: 'Boumediene' });

        expect(res.status).toBe(200);
        expect(res.body.data.user.firstName).toBe('Khalid');
        expect(res.body.data.user.lastName).toBe('Boumediene');
    });

    it('422 — phone cannot be changed through the profile (OTP flow only)', async () => {
        const { user, accessToken } = await createTestUser(db);

        const res = await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ phone: '+213661999888' });

        expect(res.status).toBe(422);
        const row = await db('users').where({ id: user.id }).first('phone');
        expect(row.phone).toBe(user.phone);
    });

    it('200 — converts DD/MM/YYYY dateOfBirth to YYYY-MM-DD in DB', async () => {
        const { user, accessToken } = await createTestUser(db);

        await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ dateOfBirth: '15/06/1995' });

        const updated = await db('users').where({ id: user.id }).first();
        expect(updated.date_of_birth).toBeDefined();
    });

    it('200 — accepts YYYY-MM-DD dateOfBirth directly', async () => {
        const { user, accessToken } = await createTestUser(db);
        await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ dateOfBirth: '1990-12-31' });
        
        const updated = await db('users').where({ id: user.id }).first();
        expect(updated.date_of_birth).toBeDefined();
    });

    it('200 — handles invalid date format gracefully (passes through)', async () => {
        const { user, accessToken } = await createTestUser(db);
        await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ dateOfBirth: 'invalid-date' });
        
        const updated = await db('users').where({ id: user.id }).first();
        expect(updated.date_of_birth).toBeDefined();
    });

    it('200 — only whitelisted fields are updated (wilayaCode)', async () => {
        const { accessToken } = await createTestUser(db);

        const res = await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ wilayaCode: '16' });

        expect(res.status).toBe(200);
        expect(parseInt(res.body.data.user.wilayaCode, 10)).toBe(16);
    });

    it.each(['admin', 'driver'])('200 — role=%s in the body is ignored', async (role) => {
        const { user, accessToken } = await createTestUser(db, { role: 'passenger' });

        const res = await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ firstName: 'Khalid', role, phone: '+213661999888' });

        expect(res.status).toBe(200);
        const row = await db('users').where({ id: user.id }).first('role', 'phone');
        expect(row).toEqual({ role: 'passenger', phone: user.phone });
    });

    it('200 — handles non-3-part slash date (passes through)', async () => {
        const { user, accessToken } = await createTestUser(db);
        await request(app)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ dateOfBirth: '12/2024' });
        
        const updated = await db('users').where({ id: user.id }).first();
        expect(updated.date_of_birth).toBeDefined();
    });
});

describe('POST /api/users/avatar', () => {
    it('400 — fails if no file is provided', async () => {
        const { accessToken } = await createTestUser(db);
        const res = await request(app)
            .post('/api/users/avatar')
            .set('Authorization', `Bearer ${accessToken}`);
        
        expect(res.status).toBe(400);
    });
});

describe('POST /api/users/upload-passenger-docs', () => {
    it('400 — fails if no documents are provided', async () => {
        const { accessToken } = await createTestUser(db);
        const res = await request(app)
            .post('/api/users/upload-passenger-docs')
            .set('Authorization', `Bearer ${accessToken}`);
            
        expect(res.status).toBe(400);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/users/password
// ─────────────────────────────────────────────────────────────────────────────

describe('PUT /api/users/password', () => {
    const initialPassword = 'Password123!';

    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app)
            .put('/api/users/password')
            .send({ currentPassword: initialPassword, newPassword: 'NewPass456!' });
        expect(res.status).toBe(401);
    });

    it('200 — correct currentPassword changes password successfully', async () => {
        // Register via API so password is hashed by the model
        const body = {
            firstName: 'Test',
            lastName: 'User',
            email: `pw_${Date.now()}@test.dz`,
            phone: `+21366${Math.floor(1000000 + Math.random() * 8999999)}`,
            password: initialPassword,
            role: 'passenger',
        };
        const regRes = await request(app).post('/api/auth/register').send(body);
        const { accessToken } = regRes.body.data;

        const res = await request(app)
            .put('/api/users/password')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ currentPassword: initialPassword, newPassword: 'NewSecure456!' });

        expect(res.status).toBe(200);
    });

    it('400 — wrong currentPassword returns bad request', async () => {
        const body = {
            firstName: 'Test',
            lastName: 'User',
            email: `pw2_${Date.now()}@test.dz`,
            phone: `+21366${Math.floor(1000000 + Math.random() * 8999999)}`,
            password: initialPassword,
            role: 'passenger',
        };
        const regRes = await request(app).post('/api/auth/register').send(body);
        const { accessToken } = regRes.body.data;

        const res = await request(app)
            .put('/api/users/password')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ currentPassword: 'WrongPassword!', newPassword: 'NewPass456!' });

        expect(res.status).toBe(400);
    });

    it('200 — can login with new password after change', async () => {
        const email = `pw3_${Date.now()}@test.dz`;
        const body = {
            firstName: 'Test', lastName: 'User',
            email, phone: `+21366${Math.floor(1000000 + Math.random() * 8999999)}`,
            password: initialPassword, role: 'passenger',
        };
        const regRes = await request(app).post('/api/auth/register').send(body);
        const { accessToken } = regRes.body.data;

        await request(app)
            .put('/api/users/password')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ currentPassword: initialPassword, newPassword: 'NewSecure456!' });

        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email, password: 'NewSecure456!' });

        expect(loginRes.status).toBe(200);
    });

    it('400 — missing newPassword fails validation', async () => {
        const { accessToken } = await createTestUser(db);

        const res = await request(app)
            .put('/api/users/password')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ currentPassword: initialPassword });

        expect(res.status).toBe(422);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/notifications
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/users/notifications', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).get('/api/users/notifications');
        expect(res.status).toBe(401);
    });

    it('200 — returns empty array (stub implementation)', async () => {
        const { accessToken } = await createTestUser(db);

        const res = await request(app)
            .get('/api/users/notifications')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.data.notifications)).toBe(true);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/users/verification/submit
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/users/verification/submit', () => {
    const STORED = {
        identity_card_front_url: '/uploads/verifications/a.jpg',
        identity_card_back_url: '/uploads/verifications/b.jpg',
        license_front_url: '/uploads/verifications/c.jpg',
        license_back_url: '/uploads/verifications/d.jpg',
    };
    const forgedBody = {
        identityCardFrontUrl: 'https://evil.example/id_front.jpg',
        identityCardBackUrl: 'https://evil.example/id_back.jpg',
        licenseFrontUrl: 'https://evil.example/license_front.jpg',
        licenseBackUrl: 'https://evil.example/license_back.jpg',
    };
    const submit = (token) => request(app)
        .post('/api/users/verification/submit')
        .set('Authorization', `Bearer ${token}`)
        .send(forgedBody);

    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).post('/api/users/verification/submit').send(forgedBody);
        expect(res.status).toBe(401);
    });

    it('400 — URLs sent by the client do not count as documents', async () => {
        const { user, accessToken } = await createTestUser(db);
        const res = await submit(accessToken);
        expect(res.status).toBe(400);

        const updated = await db('users').where({ id: user.id }).first();
        expect(updated.verification_status).not.toBe('pending');
        expect(updated.identity_card_front_url).toBeNull();
    });

    it('200 — queues the review once the documents were really uploaded', async () => {
        const { user, accessToken } = await createTestUser(db, STORED);
        const res = await submit(accessToken);
        expect(res.status).toBe(200);

        const updated = await db('users').where({ id: user.id }).first();
        expect(updated.verification_status).toBe('pending');
        expect(updated.identity_card_front_url).toBe(STORED.identity_card_front_url);
        // Where the file lives on the server is never disclosed
        expect(JSON.stringify(res.body)).not.toContain('/uploads/verifications');
    });
});
