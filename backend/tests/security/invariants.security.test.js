'use strict';

const request = require('supertest');
const { createTestApp } = require('../createTestApp');
const { createTestUser, cleanDb } = require('../dbHelpers');
const PaymentsController = require('../../src/controllers/payments.controller');

let app, db;
beforeAll(async () => { ({ app, db } = await createTestApp()); });
afterEach(async () => {
    await db.raw(`TRUNCATE bookings, trip_waypoints, trips, trip_requests, wallets, wallet_transactions,
        withdrawal_requests, transport_bookings, transport_schedules, payment_sessions, vehicles, notifications CASCADE`);
    await cleanDb(db);
});
afterAll(async () => {
    await db.destroy();
    await require('../../src/config/database').closeDb();
    await require('../../src/utils/token-blacklist').disconnect();
});

const as = (session, method, url) => request(app)[method](url).set('Authorization', `Bearer ${session.accessToken}`);
const inHours = (h) => new Date(Date.now() + h * 3600 * 1000);

async function makeTrip(driver, overrides = {}) {
    const departure = overrides.departure_time || inHours(48);
    const [trip] = await db('trips').insert({
        driver_id: driver.user.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 31, to_city: 'Oran',
        departure_date: departure, departure_time: departure, available_seats: 4, total_seats: 4,
        price_per_seat: 1000, status: 'active', ...overrides,
    }).returning('*');
    return trip;
}
const makeBooking = async (trip, passenger, overrides = {}) => (await db('bookings').insert({
    trip_id: trip.id, passenger_id: passenger.user.id, num_seats: 1, total_price: 1000,
    status: 'confirmed', payment_status: 'paid', payment_method: 'wallet', ...overrides,
}).returning('*'))[0];

let driver, passenger;
beforeEach(async () => {
    driver = await createTestUser(db, { role: 'driver' });
    passenger = await createTestUser(db);
});
const balance = async () => Number((await db('wallets').where({ user_id: passenger.user.id }).first())?.balance || 0);

it.each([[8000, 'unpaid', 1000], [1000.2, 'paid', 0]])('checks current price %s on settlement', async (price, status, credit) => {
    const booking = await makeBooking(await makeTrip(driver), passenger, { payment_status: 'unpaid', payment_method: 'cib' });
    const [session] = await db('payment_sessions').insert({
        user_id: passenger.user.id, purpose: 'booking', booking_id: booking.id, provider: 'chargily',
        payment_method: 'cib', amount: 1000, currency: 'dzd', status: 'pending',
    }).returning('*');
    await db('bookings').where({ id: booking.id }).update({ total_price: price });
    const settle = () => new PaymentsController({ db })._handleChargilyPaid(session, { amount: 1000, currency: 'dzd' });
    await Promise.all([settle(), settle()]);
    expect((await db('bookings').where({ id: booking.id }).first()).payment_status).toBe(status);
    expect(await balance()).toBe(credit);
});

it.each(['cib', 'edahabia', 'wallet', 'cash'])('refunds prepaid cancellations once: %s', async method => {
    const b = await makeBooking(await makeTrip(driver), passenger, { payment_method: method });
    const cancel = () => as(passenger, 'post', '/api/bookings/' + b.id + '/cancel').send({});
    expect((await cancel()).status).toBe(200);
    await cancel();
    expect(await balance()).toBe(method === 'cash' ? 0 : 1000);
});

it('email registration cannot bind an unverified number', async () => {
    const email = 'email@example.org';
    await request(app).post('/api/auth/register').send({
        firstName: 'Test', lastName: 'User', email, password: 'Password123!', phone: '550123456',
    }).expect(201);
    expect((await db('users').where({ email }).first()).phone).toBeNull();
});

it('resolves OTP aliases to one account and rejects invalid numbers', async () => {
    await db('users').where({ id: passenger.user.id }).update({ phone: '550123456' });
    const { code } = await require('../../src/services/otp.service').issue(db, { phone: '+213550123456' });
    const res = await request(app).post('/api/auth/verify-otp').send({ phone: '05 50 12 34 56', code }).expect(200);
    expect(res.body.data.user.id).toBe(passenger.user.id);
    await request(app).post('/api/auth/send-otp').send({ phone: '123456789' }).expect(422);
});

it('defers referral credit until a checked-in trip and pays only once', async () => {
    await db('users').where({ id: passenger.user.id }).update({ referral_code: 'ABC123' });
    const registrationToken = require('../../src/utils/jwt.util').generateRegistrationToken({ phone: '00213550123456' });
    const res = await request(app).post('/api/auth/complete-registration')
        .send({ registrationToken, firstName: 'Test', lastName: 'User', referredByCode: 'ABC123' }).expect(201);
    expect(await balance()).toBe(0);
    expect(res.body.data.user.phone).toBe('550123456');
    const complete = async checked => {
        const trip = await makeTrip(driver, { status: 'in_progress' });
        await makeBooking(trip, res.body.data, { checked_in_at: checked ? new Date() : null });
        await as(driver, 'post', '/api/trips/' + trip.id + '/complete').send({}).expect(200);
    };
    await complete(false);
    expect(await balance()).toBe(0);
    await Promise.all([complete(true), complete(true)]);
    expect(await balance()).toBe(200);
});

it('normalizes valid phones atomically and reports conflicting and invalid ids only', async () => {
    const migration = require('../../migrations/20261222000200_normalize_mobile');
    const set = (id, phone) => db('users').where({ id }).update({ phone });
    await set(driver.user.id, '0550123456');
    await set(passenger.user.id, '00213550123456');
    await require('../../src/services/otp.service').issue(db, { phone: '550123456' });
    await expect(db.transaction(migration.up)).rejects.toThrow(driver.user.id);
    expect(await db('otp_verifications')).toHaveLength(1);
    expect(await db('users').where({ phone: '0550123456' })).toHaveLength(1);
    await set(passenger.user.id, '+213 550123457');
    const invalid = await createTestUser(db, { phone: 'bad-value' });
    await createTestUser(db, { phone: null });
    await createTestUser(db, { phone: '' });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
        await db.transaction(migration.up);
        expect(warn.mock.calls.flat().join()).toContain(invalid.user.id);
        expect(warn.mock.calls.flat().join()).not.toContain('bad-value');
    } finally { warn.mockRestore(); }
    expect(await db('users').pluck('phone')).toEqual(expect.arrayContaining(['550123456', '550123457', null, '', 'bad-value']));
    expect(await db('otp_verifications')).toHaveLength(0);
});

const { jpeg, mp4 } = require('../helpers/files');
const axios = require('axios');
const Checkin = require('../../src/controllers/checkin.controller');
const dossier = async (fields = {}) => (await db('identity_verifications').insert({
    user_id: passenger.user.id, status: 'verified', ...fields,
}).returning('*'))[0];
const account = () => db('users').where({ id: passenger.user.id }).first();
const face = (session, values) => db('face_embeddings').insert({
    user_id: session.user.id, source: 'selfie', embedding: Buffer.from(new Float32Array(values).buffer),
});
beforeEach(() => {
    jest.spyOn(axios, 'post').mockResolvedValue({ data: {
        embedding: [0, 1], global_score: 0.95, face_score: 0.99, verified: true, rawSimilarity: 0.75,
    } });
});
afterEach(() => jest.restoreAllMocks());

it.each(['approve', 'reject'])('selfie stays separate before admin decision: %s', async decision => {
    await face(passenger, [1, 0]);
    const id = passenger.user.id;
    const image = await jpeg();
    await as(passenger, 'post', '/api/verification/upload-cin')
        .attach('cin_recto', image, 'front.jpg').attach('cin_verso', image, 'back.jpg').expect(200);
    await db('identity_verifications').where({ user_id: id }).update({ status: 'verified' });
    await db('users').where({ id }).update({ identity_status: 'verified' });
    await as(passenger, 'post', '/api/verification/upload-face').attach('selfie', await jpeg(), 'face.jpg').expect(200);
    expect(axios.post.mock.calls.some(([url]) => url.endsWith('/verify-face'))).toBe(true);
    expect(await db('face_embeddings').where({ source: 'selfie_pending' })).toHaveLength(1);
    const check = new Checkin({ db });
    const read = async () => Array.from(await check._getSelfieEmbedding(id));
    expect(await read()).toEqual([1, 0]);
    const admin = await createTestUser(db, { role: 'admin' });
    await as(admin, 'patch', '/api/admin/kyc/' + id + '/' + decision).send({ reason: 'Test' }).expect(200);
    expect(await read()).toEqual(decision === 'approve' ? [0, 1] : [1, 0]);
    expect(await db('face_embeddings').where({ source: 'selfie_pending' })).toHaveLength(0);
});

it('boarding requires two verified accounts even with stored faces', async () => {
    const b = await makeBooking(await makeTrip(driver), passenger, { checkin_token: 'ticket' });
    await face(driver, [1, 0]);
    await face(passenger, [0, 1]);
    const express = require('express');
    const api = express();
    api.use(express.json(), require('../../src/routes/checkin.routes')(new Checkin({ db }), require('../../src/middlewares/upload.middleware')));
    const post = path => request(api).post(path).set('Authorization', 'Bearer ' + driver.accessToken);
    await post('/scan').send({ token: 'ticket' }).expect(200);
    await db('users').where({ id: driver.user.id }).update({ identity_status: 'pending' });
    await post('/scan').send({ token: 'ticket' }).expect(403);
    await post('/' + b.id + '/verify-face').attach('image', await jpeg(), 'face.jpg').expect(403);
    await db('users').where({ id: driver.user.id }).update({ identity_status: 'verified' });
    for (const [actor, embedding] of [[driver, [0, 1]], [passenger, [1, 0]]]) {
        axios.post.mockResolvedValue({ data: { face_detected: true, live: true, embedding } });
        for (let i = 0; i < 2; i++) await request(api).post('/' + b.id + '/verify-face')
            .set('Authorization', 'Bearer ' + actor.accessToken).attach('image', await jpeg(), 'face.jpg').expect(200);
    }
    expect((await db('bookings').where({ id: b.id }).first()).checked_in_at).toBeTruthy();
    await as(driver, 'post', '/api/trips/' + b.trip_id + '/start').send({}).expect(200);
});

it('blocks reservations for a suspended driver', async () => {
    const trip = await makeTrip(driver);
    await db('users').where({ id: driver.user.id }).update({ is_active: false });
    await as(passenger, 'post', '/api/bookings').send({ trip_id: trip.id, num_seats: 1, payment_method: 'cash' }).expect(400);
    expect(await db('bookings')).toHaveLength(0);
});

it('requires a verified driver to start but allows cancellation', async () => {
    const trip = await makeTrip(driver);
    await makeBooking(trip, passenger, { checked_in_at: new Date() });
    await db('users').where({ id: driver.user.id }).update({ identity_status: 'rejected' });
    await as(driver, 'post', '/api/trips/' + trip.id + '/start').send({}).expect(403);
    await as(driver, 'post', '/api/trips/' + trip.id + '/cancel').send({}).expect(200);
    expect(await balance()).toBe(1000);
});

it.each([[0.72, false, 'pending'], [0.8, false, 'verified'], [0.72, true, 'verified']])(
    'driver upgrade score %s, reviewed %s', async (score, reviewed, status) => {
        const d = await dossier({ ai_score: score, reviewed_by: reviewed ? (await createTestUser(db, { role: 'admin' })).user.id : null });
        const res = await as(passenger, 'post', '/api/users/become-driver').send({}).expect(200);
        expect(res.body.data.user.identityStatus).toBe(status);
        if (status === 'pending') {
            const admin = await createTestUser(db, { role: 'admin' });
            const queue = await as(admin, 'get', '/api/admin/kyc/pending').expect(200);
            expect(queue.body.data[0].verification_id).toBe(d.id);
            const state = await as(passenger, 'get', '/api/verification/status').expect(200);
            expect(state.body.data).toMatchObject({ status: 'pending', nextStep: null });
        }
        expect((await db('identity_verifications').where({ id: d.id }).first()).status)
            .toBe(status === 'pending' ? 'pending_review' : 'verified');
    });

it.each([0, 5])('video decision after %s attempts, including resets', async count => {
    if (!count) await db('users').where({ id: passenger.user.id }).update({ identity_status: 'unverified', identity_verified_at: null });
    for (let i = 0; i < count; i++) await dossier({ status: 'rejected', video_url: 'previous.mp4' });
    if (count) {
        await db('users').where({ id: passenger.user.id }).update({ identity_status: 'rejected' });
        await as(passenger, 'post', '/api/verification/reset').send({}).expect(200);
    }
    const image = await jpeg();
    const res = await as(passenger, 'post', '/api/verification/submit-video')
        .attach('cin_recto', image, 'front.jpg').attach('cin_verso', image, 'back.jpg')
        .attach('liveness_video', mp4(), 'video.mp4').expect(200);
    const query = () => db('identity_verifications').where({ id: res.body.data.verificationId }).first();
    for (let i = 0; i < 100 && (await query()).status === 'processing'; i++) await new Promise(resolve => setTimeout(resolve, 20));
    expect((await query()).status).toBe(count ? 'pending_review' : 'verified');
    expect((await account()).identity_status).toBe(count ? 'pending' : 'verified');
    expect((await query()).ai_raw_result).not.toHaveProperty('embedding');
    if (count) {
        expect(axios.post.mock.calls.some(([url]) => url.endsWith('/verify-full'))).toBe(false);
        const admin = await createTestUser(db, { role: 'admin' });
        const pending = await as(admin, 'get', '/api/admin/kyc/pending').expect(200);
        expect(pending.body.data[0].video_url).toBeTruthy();
        await as(admin, 'post', '/api/verification/admin/' + res.body.data.verificationId + '/approve').send({}).expect(200);
    }
    expect(await new Checkin({ db })._getSelfieEmbedding(passenger.user.id)).toEqual(new Float32Array([0, 1]));
});

it.each(['verified', 'pending'])('locks identity fields while %s', async status => {
    await db('users').where({ id: passenger.user.id }).update({ identity_status: status, date_of_birth: '1997-11-02' });
    const put = body => as(passenger, 'put', '/api/users/profile').send(body);
    const serialized = JSON.parse(JSON.stringify((await account()).date_of_birth));
    await put({ dateOfBirth: serialized, bio: 'Bonjour' }).expect(200);
    await put({ firstName: 'Test', lastName: 'User', dateOfBirth: '1997-11-02', bio: 'Bonjour' }).expect(200);
    for (const body of [{ firstName: 'Alice' }, { lastName: 'Other' }, { dateOfBirth: '1990-11-02' }]) {
        await put(body).expect(403);
    }
    expect((await account()).bio).toBe('Bonjour');
});

it('keeps pending checkout funds available after cancellation and rebooking', async () => {
    const gateway = require('../../src/services/chargily.service').prototype;
    jest.spyOn(gateway, 'isConfigured').mockReturnValue(true);
    jest.spyOn(gateway, 'looksLikeSecretKey').mockReturnValue(true);
    jest.spyOn(gateway, 'createCheckout').mockResolvedValue({ id: 'mock', checkout_url: 'https://example.test' });
    const trip = await makeTrip(driver);
    const reserve = num_seats => as(passenger, 'post', '/api/bookings')
        .send({ trip_id: trip.id, num_seats, payment_method: 'cib' }).expect(201);
    const { id } = (await reserve(1)).body.data;
    const checkout = await as(passenger, 'post', '/api/payments/chargily/checkout')
        .send({ purpose: 'booking', paymentMethod: 'cib', bookingId: id }).expect(200);
    await as(passenger, 'post', '/api/bookings/' + id + '/cancel').send({}).expect(200);
    expect((await reserve(3)).body.data.id).toBe(id);
    const session = await db('payment_sessions').where({ id: checkout.body.data.sessionId }).first();
    expect(session.status).toBe('pending');
    await new PaymentsController({ db })._handleChargilyPaid(session, { amount: 1000 });
    expect((await db('bookings').where({ id }).first()).payment_status).toBe('unpaid');
    expect(await balance()).toBe(1000);
});

it('driver rejection and admin refund cannot pay twice', async () => {
    const admin = await createTestUser(db, { role: 'admin' });
    const booking = await makeBooking(await makeTrip(driver), passenger, { status: 'pending', payment_method: 'cib' });
    await as(driver, 'patch', '/api/bookings/' + booking.id + '/status').send({ status: 'rejected' }).expect(200);
    await as(admin, 'post', '/api/payments/refund/' + booking.id).send({ method: 'cib', transactionId: 'test' }).expect(400);
    expect(await balance()).toBe(1000);
    expect(await db('wallet_transactions').where({ reference_id: booking.id })).toHaveLength(1);
});

it('worker refunds cards on missed departure, rewards a driver once, and excludes no-shows', async () => {
    jest.doMock('bullmq', () => ({ Worker: jest.fn(() => ({ on: jest.fn() })) }));
    jest.doMock('../../src/config/queue', () => ({ connection: {} }));
    const { updateTripStatuses } = require('../../src/workers/trip.worker');
    await db('users').where({ id: driver.user.id }).update({ referred_by: passenger.user.id });
    const overdue = { departure_time: inHours(-8) };
    const missed = await makeTrip(driver, overdue);
    await makeBooking(missed, passenger, { payment_method: 'edahabia' });
    const started = await makeTrip(driver, { ...overdue, status: 'in_progress' });
    await makeBooking(started, passenger, { payment_method: 'cib' });
    await updateTripStatuses();
    expect(await balance()).toBe(1200);
    await makeTrip(driver, { ...overdue, status: 'in_progress' });
    await updateTripStatuses();
    expect(await balance()).toBe(1200);
});

it('admin edits and searches use the same national mobile number', async () => {
    const admin = await createTestUser(db, { role: 'admin' });
    const update = phone => as(admin, 'patch', '/api/admin/users/' + passenger.user.id).send({ phone });
    await update('123456789').expect(422);
    await update('00213550123456').expect(200);
    expect((await account()).phone).toBe('550123456');
    const res = await as(admin, 'get', '/api/admin/users').query({ search: '05 50 12 34 56' }).expect(200);
    expect(res.body.data.users.map(user => user.id)).toEqual([passenger.user.id]);
});

it('rejects a mismatched replacement and keeps the approved face', async () => {
    const image = await jpeg();
    await as(passenger, 'post', '/api/verification/upload-cin')
        .attach('cin_recto', image, 'front.jpg').attach('cin_verso', image, 'back.jpg').expect(200);
    const id = passenger.user.id;
    await db('identity_verifications').where({ user_id: id }).update({ status: 'verified' });
    await db('users').where({ id }).update({ identity_status: 'verified' });
    await face(passenger, [1, 0]);
    axios.post.mockResolvedValue({ data: { rawSimilarity: 0.01, verified: false } });
    await as(passenger, 'post', '/api/verification/upload-face').attach('selfie', image, 'face.jpg').expect(422);
    expect(await new Checkin({ db })._getSelfieEmbedding(id)).toEqual(new Float32Array([1, 0]));
    expect(await db('face_embeddings').where({ source: 'selfie_pending' })).toHaveLength(0);
});

it('rejecting a pending selfie by dossier id leaves the previous face through reset', async () => {
    const admin = await createTestUser(db, { role: 'admin' });
    const id = passenger.user.id;
    await face(passenger, [1, 0]);
    const d = await dossier({ status: 'pending_review', selfie_url: 'review.jpg' });
    await db('face_embeddings').insert({
        user_id: id, verification_id: d.id, source: 'selfie_pending', embedding: Buffer.from(new Float32Array([0, 1]).buffer),
    });
    await as(admin, 'post', '/api/verification/admin/' + d.id + '/reject').send({ reason: 'Refus' }).expect(200);
    expect(await db('face_embeddings').where({ source: 'selfie_pending' })).toHaveLength(0);
    await as(passenger, 'post', '/api/verification/reset').send({}).expect(200);
    expect(await new Checkin({ db })._getSelfieEmbedding(id)).toEqual(new Float32Array([1, 0]));
});

async function submitVideoAndWait(session) {
    const image = await jpeg();
    const res = await as(session, 'post', '/api/verification/submit-video')
        .attach('cin_recto', image, 'front.jpg').attach('cin_verso', image, 'back.jpg')
        .attach('liveness_video', mp4(), 'video.mp4').expect(200);
    const id = res.body.data.verificationId;
    const query = () => db('identity_verifications').where({ id }).first();
    for (let i = 0; i < 100 && (await query()).status === 'processing'; i++) {
        await new Promise(resolve => setTimeout(resolve, 20));
    }
    return { verificationId: id, row: await query() };
}

it.each(['approve', 'reject'])('verified driver video requires admin review and keeps boarding face: %s', async decision => {
    await face(driver, [1, 0]);
    const { verificationId, row } = await submitVideoAndWait(driver);
    expect(row.status).toBe('pending_review');
    expect((await db('users').where({ id: driver.user.id }).first()).identity_status).toBe('pending');

    const check = new Checkin({ db });
    const readFace = async () => Array.from(await check._getSelfieEmbedding(driver.user.id));
    expect(await readFace()).toEqual([1, 0]);

    const admin = await createTestUser(db, { role: 'admin' });
    const queue = await as(admin, 'get', '/api/admin/kyc/pending').expect(200);
    const entry = queue.body.data.find(u => u.id === driver.user.id);
    expect(entry?.previously_verified).toBe(true);

    await as(admin, 'post', `/api/verification/admin/${verificationId}/${decision}`).send({ reason: 'Identité différente' }).expect(200);
    expect(await readFace()).toEqual(decision === 'approve' ? [0, 1] : [1, 0]);
});

it('first-time unverified user with high score is still approved automatically', async () => {
    await db('users').where({ id: passenger.user.id }).update({ identity_status: 'unverified', identity_verified_at: null });
    const { row } = await submitVideoAndWait(passenger);
    expect(row.status).toBe('verified');
    const updated = await account();
    expect(updated.identity_status).toBe('verified');
    expect(updated.first_verified_at).toBeTruthy();
    expect(await new Checkin({ db })._getSelfieEmbedding(passenger.user.id)).toEqual(new Float32Array([0, 1]));
});

it('verified passenger who becomes driver, is rejected and resets cannot get auto-approval', async () => {
    await face(passenger, [1, 0]);
    const d = await dossier({ ai_score: 0.72, status: 'verified' });
    await as(passenger, 'post', '/api/users/become-driver').send({}).expect(200);

    const admin = await createTestUser(db, { role: 'admin' });
    await as(admin, 'post', `/api/verification/admin/${d.id}/reject`).send({ reason: 'Score insuffisant' }).expect(200);
    await as(passenger, 'post', '/api/verification/reset').send({}).expect(200);

    const { row } = await submitVideoAndWait(passenger);
    expect(row.status).toBe('pending_review');
    expect((await account()).identity_status).toBe('pending');
    expect(await new Checkin({ db })._getSelfieEmbedding(passenger.user.id)).toEqual(new Float32Array([1, 0]));
});

it('keeps name locked after fail and reset for ever-verified user, but lets never-verified rejected user rename', async () => {
    await db('users').where({ id: passenger.user.id }).update({
        identity_status: 'rejected',
        identity_verified_at: new Date(),
        first_verified_at: new Date(),
    });
    await as(passenger, 'post', '/api/verification/reset').send({}).expect(200);
    await as(passenger, 'put', '/api/users/profile').send({ firstName: 'FauxNom' }).expect(403);
    const me = await as(passenger, 'get', '/api/users/me').expect(200);
    expect(me.body.data.user.identityLocked).toBe(true);
    const pub = await as(driver, 'get', `/api/users/public/${passenger.user.id}`).expect(200);
    expect(pub.body.data.user).not.toHaveProperty('first_verified_at');
    expect(pub.body.data.user).not.toHaveProperty('firstVerifiedAt');

    const fresh = await createTestUser(db, { identity_status: 'rejected', identity_verified_at: null });
    await db('users').where({ id: fresh.user.id }).update({ identity_status: 'rejected', identity_verified_at: null, first_verified_at: null });
    const freshMe = await as(fresh, 'get', '/api/users/me').expect(200);
    expect(freshMe.body.data.user.identityLocked).toBe(false);
    await as(fresh, 'put', '/api/users/profile').send({ firstName: 'Corrigé' }).expect(200);
    expect((await db('users').where({ id: fresh.user.id }).first()).first_name).toBe('Corrigé');
});

it('refuses trip-request confirmation for suspended or unverified drivers and works for valid drivers', async () => {
    const setupProposal = async (driverOverride = {}) => {
        const d = await createTestUser(db, { role: 'driver' });
        const trip = await makeTrip(d, { available_seats: 3, total_seats: 3 });
        const [reqRow] = await db('trip_requests').insert({
            passenger_id: passenger.user.id,
            from_wilaya_code: 16,
            to_wilaya_code: 31,
            date: inHours(48),
            seats: 2,
            status: 'trip_proposed',
            proposed_trip_id: trip.id,
            proposed_by_driver_id: d.user.id,
        }).returning('*');
        if (Object.keys(driverOverride).length) {
            await db('users').where({ id: d.user.id }).update(driverOverride);
        }
        return { reqRow, trip };
    };

    for (const badState of [{ is_active: false }, { identity_status: 'rejected' }]) {
        const { reqRow, trip } = await setupProposal(badState);
        await as(passenger, 'post', `/api/trip-requests/${reqRow.id}/confirm`).send({}).expect(400);
        expect(await db('bookings').where({ trip_id: trip.id })).toHaveLength(0);
        expect((await db('trips').where({ id: trip.id }).first()).available_seats).toBe(3);
        expect((await db('trip_requests').where({ id: reqRow.id }).first()).status).toBe('trip_proposed');
    }

    const { reqRow, trip } = await setupProposal();
    await as(passenger, 'post', `/api/trip-requests/${reqRow.id}/confirm`).send({}).expect(200);
    expect(await db('bookings').where({ trip_id: trip.id })).toHaveLength(1);
    expect((await db('trips').where({ id: trip.id }).first()).available_seats).toBe(1);
});

it('admin and model searches match partial national and international phone prefixes', async () => {
    const admin = await createTestUser(db, { role: 'admin', phone: '770111222' });
    await db('users').where({ id: driver.user.id }).update({
        first_name: 'Karim', last_name: 'Benali', email: 'karim.search@example.dz', phone: '550123456',
    });
    await db('users').where({ id: passenger.user.id }).update({
        first_name: 'Amina', last_name: 'Ferhat', email: 'amina.other@example.dz', phone: '661999888',
    });

    const UserModel = require('../../src/models/User.model');
    const userModel = new UserModel(db);

    for (const term of ['0550', '+213550', '550', '05 50 12']) {
        const usersRes = await as(admin, 'get', '/api/admin/users').query({ search: term }).expect(200);
        expect(usersRes.body.data.users.map(u => u.id)).toEqual([driver.user.id]);

        const driversRes = await as(admin, 'get', '/api/admin/drivers').query({ search: term }).expect(200);
        expect(driversRes.body.data.drivers.map(u => u.id)).toEqual([driver.user.id]);

        const exportRes = await as(admin, 'get', '/api/admin/users/export').query({ search: term }).expect(200);
        expect(exportRes.text).toContain('550123456');
        expect(exportRes.text).not.toContain('661999888');

        const modelRows = await userModel.search(term);
        expect(modelRows.map(u => u.id)).toEqual([driver.user.id]);
    }

    // Prefix-only input with empty stripped digits must never match everyone
    const prefixOnly = await as(admin, 'get', '/api/admin/users').query({ search: '+213' }).expect(200);
    expect(prefixOnly.body.data.users).toHaveLength(0);

    // Names and emails still match
    const byName = await as(admin, 'get', '/api/admin/users').query({ search: 'Benali' }).expect(200);
    expect(byName.body.data.users.map(u => u.id)).toEqual([driver.user.id]);
    const byEmail = await as(admin, 'get', '/api/admin/users').query({ search: 'karim.search@' }).expect(200);
    expect(byEmail.body.data.users.map(u => u.id)).toEqual([driver.user.id]);
});

it('migration backfills first_verified_at for ever-verified users and leaves never-verified users empty', async () => {
    const migration = require('../../migrations/20261222000400_add_first_verified_at');
    const byStatus = await createTestUser(db, { identity_status: 'verified', identity_verified_at: null, first_verified_at: null });
    const byTimestamp = await createTestUser(db, { identity_status: 'rejected', identity_verified_at: new Date('2026-01-15T10:00:00Z'), first_verified_at: null });
    const byDossier = await createTestUser(db, { identity_status: 'unverified', identity_verified_at: null, first_verified_at: null });
    await db('identity_verifications').insert({ user_id: byDossier.user.id, status: 'verified', reviewed_at: new Date('2026-02-10T12:00:00Z') });
    const neverVerified = await createTestUser(db, { identity_status: 'rejected', identity_verified_at: null, first_verified_at: null });
    await db('identity_verifications').insert({ user_id: neverVerified.user.id, status: 'rejected' });

    await db.transaction(migration.up);

    const read = id => db('users').where({ id }).first('first_verified_at');
    expect((await read(byStatus.user.id)).first_verified_at).toBeTruthy();
    expect(new Date((await read(byTimestamp.user.id)).first_verified_at).toISOString()).toBe('2026-01-15T10:00:00.000Z');
    expect(new Date((await read(byDossier.user.id)).first_verified_at).toISOString()).toBe('2026-02-10T12:00:00.000Z');
    expect((await read(neverVerified.user.id)).first_verified_at).toBeNull();
});
