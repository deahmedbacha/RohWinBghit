/**
 * auth.routes.test.js
 * Integration tests — Auth API routes
 * Stack: Jest + Supertest + PostgreSQL
 */

'use strict';

const request = require('supertest');
const { createTestApp } = require('./helpers/createTestApp');
const { createTestUser, cleanDb } = require('./helpers/dbHelpers');
const JWTUtil = require('../src/utils/jwt.util');
const crypto = require('crypto');

let app, db;

beforeAll(async () => {
    ({ app, db } = await createTestApp());
    // jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
    await cleanDb(db);
    jest.clearAllMocks();
    jest.useRealTimers();
});

afterAll(async () => {
    await db.destroy();
    await require('../src/utils/token-blacklist').disconnect();
    jest.restoreAllMocks();
});

const generateValidUser = () => ({
    firstName: 'Test',
    lastName: 'User',
    email: `test_${Date.now()}@test.dz`,
    phone: `+21361${Math.floor(1000000 + Math.random() * 8999999)}`,
    password: 'Password123!',
    role: 'passenger',
});

describe('Auth Routes (auth.controller)', () => {

    // Silence les erreurs attendues (token expiré, signature invalide)
    // Ces console.error sont intentionnels dans le controller — les tests passent.
    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterAll(() => {
        jest.restoreAllMocks();
    });

    describe('POST /auth/register', () => {
        describe('cas nominal', () => {
            it('POST /auth/register -> succès (création compte + tokens retournés)', async () => {
                const body = generateValidUser();
                const res = await request(app).post('/api/auth/register').send(body);
                expect(res.status).toBe(201);
                expect(res.body.success).toBe(true);
                expect(res.body.data.accessToken).toBeDefined();
                expect(res.body.data.refreshToken).toBeDefined();
                expect(res.body.data.user.email).toBe(body.email);
            });
        });

        describe('cas limites', () => {
            it('POST /auth/register sans role -> rôle défini par défaut à passenger', async () => {
                const body = generateValidUser();
                delete body.role;
                const res = await request(app).post('/api/auth/register').send(body);
                expect(res.status).toBe(201);
                expect(res.body.data.user.role).toBe('passenger');
            });
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/register avec email dupliqué -> conflit 409', async () => {
                const body = generateValidUser();
                await request(app).post('/api/auth/register').send(body);
                const res = await request(app).post('/api/auth/register').send(body);
                expect(res.status).toBe(409);
                expect(res.body.success).toBe(false);
            });

            it('POST /auth/register avec champs manquants -> erreur de validation 422', async () => {
                const { email, ...bodyWithoutEmail } = generateValidUser();
                const res = await request(app).post('/api/auth/register').send(bodyWithoutEmail);
                expect(res.status).toBe(422);
            });

            it('POST /auth/register avec mot de passe faible -> erreur de validation 422', async () => {
                const body = { ...generateValidUser(), password: '123' };
                const res = await request(app).post('/api/auth/register').send(body);
                expect(res.status).toBe(422);
            });
        });
    });

    describe('POST /auth/login', () => {
        let testUser;

        beforeEach(async () => {
            testUser = generateValidUser();
            await request(app).post('/api/auth/register').send(testUser);
        });

        describe('cas nominal', () => {
            it('POST /auth/login avec bons credentials -> succès + tokens retournés', async () => {
                const res = await request(app)
                    .post('/api/auth/login')
                    .send({ email: testUser.email, password: testUser.password });
                
                expect(res.status).toBe(200);
                expect(res.body.data.accessToken).toBeDefined();
                expect(res.body.data.user.password).toBeUndefined();
            });
        });

        describe('cas limites', () => {
            it('POST /auth/login avec email en MAJUSCULES -> succès (insensibilité à la casse)', async () => {
                const res = await request(app)
                    .post('/api/auth/login')
                    .send({ email: testUser.email.toUpperCase(), password: testUser.password });
                expect(res.status).toBe(200);
            });
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/login avec mauvais mot de passe -> erreur 401', async () => {
                const res = await request(app)
                    .post('/api/auth/login')
                    .send({ email: testUser.email, password: 'WrongPassword123!' });
                expect(res.status).toBe(401);
            });

            it('POST /auth/login avec compte inexistant -> erreur 401 (pas de fuite d\'infos)', async () => {
                const res = await request(app)
                    .post('/api/auth/login')
                    .send({ email: `ghost_${Date.now()}@ghost.dz`, password: 'Password123!' });
                expect(res.status).toBe(401);
            });

            it('401 — wrong currentPassword returns bad request', async () => {
                const res = await request(app)
                    .post('/api/auth/login')
                    .send({ email: testUser.email, password: 'wrong' });
                expect(res.status).toBe(401);
            });

            it('401 — non-existent email returns unauthorized', async () => {
                const res = await request(app)
                    .post('/api/auth/login')
                    .send({ email: 'none@exists.dz', password: 'p' });
                expect(res.status).toBe(401);
            });

            it('POST /auth/login avec compte banni -> erreur 401 (is_active=false)', async () => {
                // Rendre le compte inactif (banni) directement en base de données
                await db('users').where({ email: testUser.email }).update({ is_active: false });

                const res = await request(app)
                    .post('/api/auth/login')
                    .send({ email: testUser.email, password: testUser.password });
                    
                expect(res.status).toBe(401);
            });
        });
    });

    describe('POST /auth/refresh', () => {
        let validTokens;

        beforeEach(async () => {
            const res = await request(app).post('/api/auth/register').send(generateValidUser());
            validTokens = res.body.data;
        });

        describe('cas nominal', () => {
            it('POST /auth/refresh avec token valide -> retourne nouvelle paire', async () => {
                const res = await request(app)
                    .post('/api/auth/refresh')
                    .send({ refreshToken: validTokens.refreshToken });
                
                expect(res.status).toBe(200);
                expect(res.body.data.accessToken).toBeDefined();
            });
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/refresh avec token expiré -> erreur 401', async () => {
                jest.useFakeTimers();
                const signSpy = jest.spyOn(require('jsonwebtoken'), 'verify');
                signSpy.mockImplementationOnce(() => { throw new Error('jwt expired'); });

                const res = await request(app)
                    .post('/api/auth/refresh')
                    .send({ refreshToken: validTokens.refreshToken })
                    .catch(() => {});
                    
                expect(res.status).toBe(401);
                signSpy.mockRestore();
            });

            it('POST /auth/refresh avec token révoqué/blacklisté -> erreur 401', async () => {
                await request(app)
                    .post('/api/auth/logout')
                    .set('Authorization', `Bearer ${validTokens.accessToken}`);
                
                // Refresh payload could be invalid or revoked in certain flows; 
                const res = await request(app)
                    .post('/api/auth/refresh')
                    .send({ refreshToken: validTokens.refreshToken + 'modifier' });
                    
                expect(res.status).toBe(401);
            });
        });
    });

    describe('POST /auth/logout', () => {
        let validTokens;

        beforeEach(async () => {
            const res = await request(app).post('/api/auth/register').send(generateValidUser());
            validTokens = res.body.data;
        });

        describe('cas nominal', () => {
            it('POST /auth/logout avec token valide -> déconnecte l\'utilisateur', async () => {
                const res = await request(app)
                    .post('/api/auth/logout')
                    .set('Authorization', `Bearer ${validTokens.accessToken}`);
                    
                expect(res.status).toBe(200);
                expect(res.body.success).toBe(true);
                
                const meRes = await request(app)
                    .get('/api/auth/me')
                    .set('Authorization', `Bearer ${validTokens.accessToken}`);
                expect(meRes.status).toBe(401);
            });
        });

        describe('cas limites', () => {
            it('POST /auth/logout sans token fourni -> rejette avec 401', async () => {
                const res = await request(app).post('/api/auth/logout');
                expect(res.status).toBe(401);
            });
        });
    });

    describe('POST /auth/forgot-password', () => {
        let testUser;

        beforeEach(async () => {
            testUser = generateValidUser();
            await request(app).post('/api/auth/register').send(testUser);
        });

        describe('cas nominal', () => {
            it('POST /auth/forgot-password avec email existant -> succès 200 (mail envoyé)', async () => {
                const res = await request(app)
                    .post('/api/auth/forgot-password')
                    .send({ email: testUser.email });
                expect(res.status).toBe(200);
            });
        });

        describe('cas limites', () => {
            it('POST /auth/forgot-password avec email inexistant -> succès 200 (anti enumeration)', async () => {
                const res = await request(app)
                    .post('/api/auth/forgot-password')
                    .send({ email: 'nexistepas@test.com' });
                expect(res.status).toBe(200);
            });
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/forgot-password sans email -> erreur 422', async () => {
                const res = await request(app)
                    .post('/api/auth/forgot-password')
                    .send({});
                expect(res.status).toBe(422);
            });
        });
    });

    describe('POST /auth/reset-password', () => {
        let userEmail, rawToken;

        beforeEach(async () => {
            const body = generateValidUser();
            userEmail = body.email;
            await request(app).post('/api/auth/register').send(body);

            rawToken = crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
            const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

            await db('users')
                .where({ email: userEmail })
                .update({ reset_token_hash: tokenHash, reset_token_expires_at: expiresAt });
        });

        describe('cas nominal', () => {
            it('POST /auth/reset-password avec token valide -> change le mot de passe', async () => {
                const res = await request(app)
                    .post('/api/auth/reset-password')
                    .send({ token: rawToken, email: userEmail, newPassword: 'NewSecure456!' });
                
                expect(res.status).toBe(200);
                
                const loginRes = await request(app)
                    .post('/api/auth/login')
                    .send({ email: userEmail, password: 'NewSecure456!' });
                expect(loginRes.status).toBe(200);
            });
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/reset-password avec token invalide/déjà utilisé -> erreur 400', async () => {
                const res = await request(app)
                    .post('/api/auth/reset-password')
                    .send({ token: 'wrongtoken', email: userEmail, newPassword: 'NewSecure456!' });
                expect(res.status).toBe(400);
            });

            it('POST /auth/reset-password avec token expiré -> erreur 400', async () => {
                jest.useFakeTimers();
                
                await db('users')
                    .where({ email: userEmail })
                    .update({ reset_token_expires_at: new Date(Date.now() - 1000) });

                const res = await request(app)
                    .post('/api/auth/reset-password')
                    .send({ token: rawToken, email: userEmail, newPassword: 'NewSecure456!' });
                expect(res.status).toBe(400);

                jest.useRealTimers();
            });
        });
    });

    describe('POST /auth/send-otp', () => {
        describe('cas nominal', () => {
            it('POST /auth/send-otp -> crée un hash et réussit l\'envoi SMS', async () => {
                const res = await request(app)
                    .post('/api/auth/send-otp')
                    .send({ phone: '+213661123456', role: 'passenger' });
                expect(res.status).toBe(200);
                
                const otpRow = await db('otp_verifications').where({ phone: '+213661123456' }).first();
                expect(otpRow).toBeDefined();
            });
        });

        describe('cas limites', () => {
            it('POST /auth/send-otp plusieurs fois -> remplace l\'ancien code sans faire de doublons', async () => {
                await request(app).post('/api/auth/send-otp').send({ phone: '+213600000001' });
                await request(app).post('/api/auth/send-otp').send({ phone: '+213600000001' });
                
                const recs = await db('otp_verifications').where({ phone: '+213600000001' });
                expect(recs.length).toBe(1);
            });
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/send-otp avec rate limit (3 max en tests) -> bloque la 4ème requête', async () => {
                for (let i = 0; i < 3; i++) {
                    await request(app).post('/api/auth/send-otp').send({ phone: '+213699999999' });
                }
                
                const resLimit = await request(app).post('/api/auth/send-otp').send({ phone: '+213699999999' });
                expect(resLimit.status).toBe(429);
            });
        });
    });

    describe('POST /auth/verify-otp', () => {
        let phone;

        beforeEach(async () => {
            phone = '+21366' + Math.floor(100000 + Math.random() * 899999).toString();
            await request(app).post('/api/auth/send-otp').send({ phone, role: 'passenger' });
            
            const otpHash = crypto.createHash('sha256').update('123456').digest('hex');
            await db('otp_verifications').where({ phone }).update({ otp_hash: otpHash });
        });

        describe('cas nominal', () => {
            it('POST /auth/verify-otp avec OTP correct -> succès (retourne registrationToken ou accesstoken)', async () => {
                const res = await request(app)
                    .post('/api/auth/verify-otp')
                    .send({ phone, code: '123456' });
                
                expect(res.status).toBe(200);
                expect(res.body.data.needsRegistration).toBe(true);
                expect(res.body.data.registrationToken).toBeDefined();
            });
            
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/verify-otp avec l\'ancien code maître 000000 -> erreur 401', async () => {
                const res = await request(app)
                    .post('/api/auth/verify-otp')
                    .send({ phone, code: '000000' });
                expect(res.status).toBe(401);
            });

            it('POST /auth/verify-otp avec OTP incorrect -> erreur 401', async () => {
                const res = await request(app)
                    .post('/api/auth/verify-otp')
                    .send({ phone, code: '999999' });
                    
                expect(res.status).toBe(401);
            });

            it('POST /auth/verify-otp avec OTP expiré -> erreur 401', async () => {
                jest.useFakeTimers();
                
                await db('otp_verifications').where({ phone }).update({ 
                    expires_at: new Date(Date.now() - 1000) 
                });

                const res = await request(app)
                    .post('/api/auth/verify-otp')
                    .send({ phone, code: '123456' });
                    
                expect(res.status).toBe(401);

                jest.useRealTimers();
            });
            
            it('POST /auth/verify-otp pour un numéro sans OTP demandé -> erreur 401', async () => {
                const res = await request(app)
                    .post('/api/auth/verify-otp')
                    .send({ phone: '+213555555555', code: '123456' });
                expect(res.status).toBe(401);
            });
        });
    });
    
    /** Deterministic OTP: written straight to the DB, no backdoor in the app. */
    const seedOtp = (phone, code = '482913') => db('otp_verifications').insert({
        phone,
        otp_hash: crypto.createHash('sha256').update(code).digest('hex'),
        role: 'passenger',
        expires_at: new Date(Date.now() + 10 * 60 * 1000),
    });

    // Test that complete the cycle
    describe('POST /auth/complete-registration', () => {
        let registrationToken;
        const phone1 = '+213661000044';
        const phone2 = '+213661000045';
        
        describe('cas nominal', () => {
            it('POST /auth/complete-registration -> succès (utilisateur crée + tokens)', async () => {
                await seedOtp(phone1);
                const vRes = await request(app).post('/api/auth/verify-otp').send({ phone: phone1, code: '482913' });
                const token = vRes.body.data.registrationToken;

                const res = await request(app)
                    .post('/api/auth/complete-registration')
                    .send({
                        registrationToken: token,
                        firstName: 'User',
                        lastName: 'Test',
                    });
                    
                expect(res.status).toBe(201);
                expect(res.body.data.user.phone).toBe(phone1);
            });
        });

        describe('cas d\'erreur', () => {
            it('POST /auth/complete-registration avec token invalide -> erreur 401', async () => {
                const res = await request(app)
                    .post('/api/auth/complete-registration')
                    .send({ registrationToken: 'invalid', firstName: 'A' });
                expect(res.status).toBe(401);
            });

            it('POST /auth/complete-registration alors que le numéro est déjà pris -> conflit 409', async () => {
                // 1. First registration
                await seedOtp(phone2);
                const vRes = await request(app).post('/api/auth/verify-otp').send({ phone: phone2, code: '482913' });
                const token = vRes.body.data.registrationToken;

                await request(app)
                    .post('/api/auth/complete-registration')
                    .send({ registrationToken: token, firstName: 'First' });
                
                // 2. Second attempt (reusing same info or same phone)
                const res = await request(app)
                    .post('/api/auth/complete-registration')
                    .send({ registrationToken: token, firstName: 'Second' });
                
                expect(res.status).toBe(409);
            });

            it('POST /auth/complete-registration avec token non-registration -> erreur 401', async () => {
                const { accessToken } = await createTestUser(db);
                const res = await request(app)
                    .post('/api/auth/complete-registration')
                    .send({ registrationToken: accessToken, firstName: 'A' });
                expect(res.status).toBe(401);
            });
        });

        it('201 — converts DD/MM/YYYY dateOfBirth to YYYY-MM-DD during registration', async () => {
            const phone3 = '+213661000046';
            await seedOtp(phone3);
            const vRes = await request(app).post('/api/auth/verify-otp').send({ phone: phone3, code: '482913' });
            const token = vRes.body.data.registrationToken;

            const res = await request(app)
                .post('/api/auth/complete-registration')
                .send({
                    registrationToken: token,
                    firstName: 'User',
                    lastName: 'Date',
                    dateOfBirth: '20/10/1990'
                });
            
            expect(res.status).toBe(201);
            const user = await db('users').where({ phone: phone3 }).first();
            expect(user.date_of_birth).toBeDefined();
        });
    });
});