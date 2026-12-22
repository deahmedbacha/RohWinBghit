'use strict';

const request = require('supertest');
const { jpeg, mp4 } = require('../helpers/files');
const { createTestApp } = require('../createTestApp');
const { createTestUser, cleanDb } = require('../dbHelpers');
const crypto = require('crypto');
jest.mock('axios', () => ({ ...jest.requireActual('axios'), post: jest.fn().mockResolvedValue({ data: { global_score: 0.9, embedding: [1, 0] } }) }));

let app, db;
let adminToken, passengerId, passengerToken;

beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    db = ctx.db;
    
    // Seed admin user
    const adminData = await createTestUser(db, { role: 'admin', email: 'admin@rohwinbghit.test' });
    adminToken = adminData.accessToken;
});

afterAll(async () => {
    await cleanDb(db);
    await db.destroy();
});

describe('Auth & Verification Flow', () => {

    it('1. POST /api/auth/register → expect 201 + userId in response', async () => {
        const payload = {
            firstName: 'John',
            lastName: 'Doe',
            email: `john.doe.${Date.now()}@test.com`,
            phone: `6${Math.floor(10000000 + Math.random() * 89999999)}`,
            password: 'Password123!',
            role: 'passenger'
        };

        const res = await request(app)
            .post('/api/auth/register')
            .send(payload)
            .expect(201);
            
        expect(res.body.success).toBe(true);
        expect(res.body.data.user).toBeDefined();
        expect(res.body.data.user.id).toBeDefined();
        passengerId = res.body.data.user.id;
        
        // Emulate sending OTP (since register doesn't create OTP in our app, we call send-otp or manually seed)
        // We will seed OTP directly to match prompt step 2 logic
        const otpCode = '482913';
        const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');
        await db('otp_verifications').insert({
            phone: payload.phone,
            otp_hash: otpHash,
            role: 'passenger',
            expires_at: new Date(Date.now() + 10 * 60 * 1000)
        });
        
        // Also keep phone for later steps if needed
        this.passengerPhone = payload.phone;
        await request(app).post('/api/users/phone/confirm-change')
            .set('Authorization', 'Bearer ' + res.body.data.accessToken)
            .send({ newPhone: payload.phone, otp: otpCode }).expect(200);
        await db('otp_verifications').insert({
            phone: payload.phone, otp_hash: otpHash, role: 'passenger',
            expires_at: new Date(Date.now() + 600000),
        });
    });

    it('2 & 3. Read OTP from DB, POST /api/auth/verify-otp → expect 200 + accessToken', async () => {
        // According to our DB schema, OTP is found by phone, not user_id, 
        // and stores otp_hash not 'code', but we adapt to what works in our DB.
        const otpEntry = await db('otp_verifications')
            .where({ phone: this.passengerPhone })
            .orderBy('created_at', 'desc')
            .first();
            
        expect(otpEntry).toBeDefined();

        const res = await request(app)
            .post('/api/auth/verify-otp')
            .send({ phone: this.passengerPhone, code: '482913' }) // matches the seeded hash
            .expect(200);

        expect(res.body.success).toBe(true);
        expect(res.body.data.accessToken).toBeDefined();
        passengerToken = res.body.data.accessToken;
    });

    it('4. POST /api/verification/submit-video (multipart) → expect 202 or 200', async () => {
        // Real file contents: the upload middleware checks them
        const fakeImageBuffer = await jpeg();
        const fakeVideoBuffer = mp4();

        const res = await request(app)
            .post('/api/verification/submit-video')
            .set('Authorization', `Bearer ${passengerToken}`)
            .attach('cin_recto', fakeImageBuffer, 'front.jpg')
            .attach('cin_verso', fakeImageBuffer, 'back.jpg')
            .attach('liveness_video', fakeVideoBuffer, 'video.mp4');
            
        expect([200, 202]).toContain(res.status);
        expect(res.body.data).toBeDefined();
        expect(res.body.data.verificationId).toBeDefined();
    });

    it('5. PATCH /api/admin/users/:id/verify using admin JWT from seed → expect 200', async () => {
        const res = await request(app)
            .patch(`/api/admin/users/${passengerId}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .expect(200);

        expect(res.body.success).toBe(true);
    });

    it('6. GET /api/auth/me with passenger JWT → expect response.body.is_verified === true', async () => {
        const res = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${passengerToken}`)
            .expect(200);
            
        expect(res.body.success).toBe(true);
        expect(res.body.data.user.isVerified).toBe(true);
    });

});
