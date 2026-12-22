/** Regression tests — page sizes, request schemas, retired payments, public links. */

'use strict';

const request = require('supertest');
const { createTestApp } = require('../createTestApp');
const { createTestUser, cleanDb } = require('../dbHelpers');
const { getPagination, getLimitOffset } = require('../../src/utils/pagination.util');

let app, db;
beforeAll(async () => { ({ app, db } = await createTestApp()); });
afterEach(async () => {
    await db.raw('TRUNCATE bookings, trips, withdrawal_requests, notifications, platform_settings CASCADE');
    await cleanDb(db);
});
afterAll(async () => {
    await db.destroy();
    await require('../../src/config/database').closeDb();
    await require('../../src/utils/token-blacklist').disconnect();
});

const as = (session, method, url) => request(app)[method](url).set('Authorization', `Bearer ${session.accessToken}`);
const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);
const makeTrip = async (driver, overrides = {}) => (await db('trips').insert({
    driver_id: driver.user.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 31, to_city: 'Oran',
    departure_date: hoursFromNow(48), departure_time: hoursFromNow(48), available_seats: 4, total_seats: 4,
    price_per_seat: 1000, status: 'active', ...overrides,
}).returning('*'))[0];

describe('Page sizes', () => {
    it.each([
        [{}, { page: 1, limit: 20, offset: 0 }],
        [{ page: '3', limit: '10' }, { page: 3, limit: 10, offset: 20 }],
        [{ limit: '1000000' }, { page: 1, limit: 100, offset: 0 }],
        [{ page: '-4', limit: '-1' }, { page: 1, limit: 1, offset: 0 }],
        [{ page: 'abc', limit: 'abc' }, { page: 1, limit: 20, offset: 0 }],
        [{ page: ['2', '9'], limit: { gt: '1' } }, { page: 2, limit: 20, offset: 20 }],
    ])('%j is read as %j', (query, expected) => {
        expect(getPagination(query)).toEqual(expected);
    });

    it('offsets stay within what the database accepts', () => {
        expect(getPagination({ page: '99999999999999999999' }).offset).toBeLessThanOrEqual(1_000_000);
        expect(getLimitOffset({ limit: '5000', offset: '-3' })).toEqual({ limit: 100, offset: 0 });
    });

    it('the public trip search never returns more than 100 trips', async () => {
        const driver = await createTestUser(db, { role: 'driver' });
        const trip = await makeTrip(driver);
        const { id: _id, ...copy } = trip;
        await db.batchInsert('trips', Array.from({ length: 104 }, () => copy), 50);

        const res = await request(app).get('/api/trips/search?limit=100000');
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveLength(100);
        expect((await request(app).get('/api/trips/search?limit=-1&page=0')).status).toBe(200);
    });

    it('my-bookings really moves to the next page', async () => {
        const [driver, passenger] = [await createTestUser(db, { role: 'driver' }), await createTestUser(db)];
        for (let i = 0; i < 3; i++) {
            await db('bookings').insert({
                trip_id: (await makeTrip(driver)).id, passenger_id: passenger.user.id, num_seats: 1, total_price: 1000,
                status: 'confirmed', payment_status: 'paid', payment_method: 'wallet', created_at: hoursFromNow(-i),
            });
        }
        const page = async (n) => (await as(passenger, 'get', `/api/bookings/my-bookings?limit=2&page=${n}`)).body.data.map((b) => b.id);
        const [first, second] = [await page(1), await page(2)];
        expect(first).toHaveLength(2);
        expect(second).toHaveLength(1);
        expect(first).not.toContain(second[0]);
    });
});

describe('Request validation', () => {
    it('410 — the unused payment endpoints accept no method at all', async () => {
        const passenger = await createTestUser(db);
        for (const path of ['process', 'intent']) {
            for (const method of ['cash', 'cib', 'wallet']) {
                const res = await as(passenger, 'post', `/api/payments/${path}`).send({ method, amount: 10, bookingId: 'x' });
                expect(res.status).toBe(410);
            }
        }
    });

    it('404 — ids that are not UUIDs never reach the database', async () => {
        const [user, admin] = [await createTestUser(db), await createTestUser(db, { role: 'admin' })];
        for (const [session, method, url] of [
            [user, 'get', '/api/trips/1'], [user, 'get', "/api/bookings/1'--"], [user, 'post', '/api/transport/bookings/x/cancel'],
            [user, 'patch', '/api/notifications/x/read'], [user, 'get', '/api/users/public/me'],
            [admin, 'patch', '/api/admin/users/1/role'], [admin, 'patch', '/api/admin/kyc/1/reject'],
        ]) {
            expect([url, (await as(session, method, url).send({})).status]).toEqual([url, 404]);
        }
    });

    it('422 — withdrawal details must be short text', async () => {
        const driver = await createTestUser(db, { role: 'driver' });
        const send = (body) => as(driver, 'post', '/api/driver/withdrawals').send({ amount: 1000, method: 'ccp', accountNumber: '123', ...body });
        expect((await send({ accountNumber: { a: 1 } })).status).toBe(422);
        expect((await send({ accountName: 'x'.repeat(5000) })).status).toBe(422);
        expect((await send({ amount: ['1000'] })).status).toBe(422);
        expect((await send({})).status).toBe(400); // well-formed, but the balance is empty
    });

    it('admins cannot store invalid profiles or settings', async () => {
        const [admin, user] = [await createTestUser(db, { role: 'admin' }), await createTestUser(db)];
        const edit = (body) => as(admin, 'patch', `/api/admin/users/${user.user.id}`).send(body);
        expect((await edit({ email: 'not-an-email' })).status).toBe(422);
        expect((await edit({ firstName: { $ne: 1 } })).status).toBe(422);
        const ok = await edit({ firstName: 'Amina', email: '' });
        expect(ok.status).toBe(200);
        expect(ok.body.data.firstName).toBe('Amina');

        const settings = (body) => as(admin, 'patch', '/api/admin/settings').send(body);
        expect((await settings({ commission: 500 })).status).toBe(422);
        expect((await settings({ mandatoryVerification: 'yes' })).status).toBe(422);
        expect((await settings({ commission: '12', language: 'fr', admin2fa: false })).status).toBe(200);
        expect((await db('platform_settings').first()).commission).toBe(12);
    });
});

describe('Public tracking link', () => {
    const token = 'public-tracking-token-1234567890';
    const open = async (trip) => {
        await makeTrip(await createTestUser(db, { role: 'driver' }), { tracking_token: token, ...trip });
        return (await request(app).get(`/api/track/${token}`)).body.data;
    };

    it.each([
        ['running', { status: 'in_progress', departure_time: hoursFromNow(-2) }, false],
        ['just completed', { status: 'completed', departure_time: hoursFromNow(-6), completed_at: hoursFromNow(-1) }, false],
        ['completed two days ago', { status: 'completed', departure_time: hoursFromNow(-60), completed_at: hoursFromNow(-48) }, true],
        ['cancelled', { status: 'cancelled', departure_time: hoursFromNow(-2) }, true],
        ['never closed by the driver', { status: 'in_progress', departure_time: hoursFromNow(-73) }, true],
    ])('trip %s', async (_label, trip, expired) => {
        const data = await open(trip);
        expect(Boolean(data.expired)).toBe(expired);
        expect(data.fromCity).toBe(expired ? undefined : 'Alger');
    });
});

describe('Account creation and refresh limits', () => {
    it('the endpoints without an account are limited per address', async () => {
        jest.resetModules();
        const { env } = process;
        process.env = { ...env, NODE_ENV: 'production' };
        let ipLimiter;
        try {
            jest.isolateModules(() => {
                jest.doMock('../../src/config/redis', () => ({ multi: () => { throw new Error('offline'); } }));
                ({ ipLimiter } = require('../../src/middlewares/rate-limit.middleware'));
            });
        } finally {
            process.env = env;
        }
        const mini = require('express')();
        mini.post('/register', ipLimiter('register', { max: 3 }), (_req, res) => res.sendStatus(201));
        const statuses = [];
        for (let i = 0; i < 5; i++) statuses.push((await request(mini).post('/register')).status);
        expect(statuses).toEqual([201, 201, 201, 429, 429]);
    });

    it('they are mounted on register, refresh and complete-registration', () => {
        const router = require('../../src/routes/auth.routes')(new Proxy({}, { get: () => (_req, res) => res.end() }));
        for (const path of ['/register', '/refresh', '/complete-registration']) {
            const { stack } = router.stack.find((layer) => layer.route?.path === path).route;
            expect([path, stack.length]).toEqual([path, 3]); // schema, limiter, handler
        }
    });
});
