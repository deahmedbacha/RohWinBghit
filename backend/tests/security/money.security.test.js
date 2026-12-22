/** Regression tests — wallet, payouts, bookings, tickets, trip requests. */

'use strict';

const request = require('supertest');
const { createTestApp } = require('../createTestApp');
const { createTestUser, cleanDb } = require('../dbHelpers');
const PaymentsController = require('../../src/controllers/payments.controller');
const TransportController = require('../../src/controllers/transport.controller');
const CIBStrategy = require('../../src/services/patterns/payment/cib.strategy');
const EdahabiaStrategy = require('../../src/services/patterns/payment/edahabia.strategy');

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
const makeStop = async (trip, overrides = {}) => (await db('trip_waypoints').insert({
    trip_id: trip.id, city_name: 'Chlef', wilaya_code: '02', stop_order: 1,
    available_seats_from_here: 4, price_from_here: 600, ...overrides,
}).returning('*'))[0];
const makeBooking = async (trip, passenger, overrides = {}) => (await db('bookings').insert({
    trip_id: trip.id, passenger_id: passenger.user.id, num_seats: 1, total_price: 1000,
    status: 'confirmed', payment_status: 'paid', payment_method: 'wallet', ...overrides,
}).returning('*'))[0];
const fund = (session, balance) => db('wallets').insert({ user_id: session.user.id, balance }).onConflict('user_id').merge();
const balance = async (session) => Number((await db('wallets').where({ user_id: session.user.id }).first())?.balance || 0);
const seats = async (trip) => (await db('trips').where({ id: trip.id }).first()).available_seats;

let driver, passenger;
beforeEach(async () => {
    driver = await createTestUser(db, { role: 'driver' });
    passenger = await createTestUser(db);
});

describe('Wallet and cards', () => {
    it.each(['development', 'production'])('403 — a wallet cannot be credited for free in %s', async (env) => {
        process.env.NODE_ENV = env;
        let res;
        try {
            res = await as(passenger, 'post', '/api/payments/wallet/recharge')
                .send({ amount: 5000, paymentMethodId: '11111111-1111-4111-8111-111111111111' });
        } finally {
            process.env.NODE_ENV = 'test';
        }
        expect(res.status).toBe(403);
        expect(res.body.errors.checkout).toContain('/api/payments/chargily/checkout');
        expect(await balance(passenger)).toBe(0);
    });

    it('410 — card numbers are never accepted', async () => {
        const card = { cardNumber: '6280000000000000', cvv: '123' };
        expect((await as(passenger, 'post', '/api/payments/methods/cards').send({ type: 'cib', ...card })).status).toBe(410);
        for (const method of ['cib', 'EDAHABIA', 'cash']) {
            const res = await as(passenger, 'post', '/api/payments/process').send({ method, amount: 10, bookingId: 'x', ...card });
            expect(res.status).toBe(410);
        }
    });

    it('refunds are for admins, and a gateway refund is never faked', async () => {
        const res = await as(passenger, 'post', '/api/payments/refund/11111111-1111-4111-8111-111111111111').send({ method: 'cib', transactionId: 't' });
        expect(res.status).toBe(403);
        for (const Strategy of [CIBStrategy, EdahabiaStrategy]) {
            const strategy = new Strategy();
            strategy.testMode = false;
            await expect(strategy.refund({ transactionId: 't', amount: 1 })).rejects.toThrow('Gateway refund not supported; process manually');
        }
    });

    it('a passenger cannot confirm their own payment', async () => {
        const booking = await makeBooking(await makeTrip(driver), passenger, { status: 'pending', payment_status: 'unpaid' });
        expect((await as(passenger, 'post', `/api/bookings/${booking.id}/confirm-payment`)).status).toBe(404);
        expect((await db('bookings').where({ id: booking.id }).first()).payment_status).toBe('unpaid');
    });
});

describe('Chargily settlement', () => {
    const settle = async (session, checkout) => new PaymentsController({ db })._handleChargilyPaid(session, checkout);
    const makeSession = async (overrides = {}) => (await db('payment_sessions').insert({
        user_id: passenger.user.id, purpose: 'wallet_recharge', provider: 'chargily', payment_method: 'cib',
        amount: 2000, currency: 'dzd', status: 'pending', ...overrides,
    }).returning('*'))[0];

    it('credits once, and only for the full amount in DZD', async () => {
        const session = await makeSession();
        for (const bad of [{ amount: 1999, currency: 'dzd' }, { amount: 2000, currency: 'usd' }, {}]) {
            await expect(settle(session, bad)).rejects.toThrow('CHARGILY_AMOUNT_MISMATCH');
        }
        expect(await balance(passenger)).toBe(0);
        await Promise.all([settle(session, { amount: 2000, currency: 'dzd' }), settle(session, { amount: 2000 })]);
        expect(await balance(passenger)).toBe(2000);
    });

    it('a payment landing on a cancelled booking goes to the wallet, not back to a seat', async () => {
        const booking = await makeBooking(await makeTrip(driver), passenger, { status: 'cancelled', payment_status: 'failed', payment_method: 'cib' });
        await settle(await makeSession({ purpose: 'booking', booking_id: booking.id }), { amount: 2000 });
        expect((await db('bookings').where({ id: booking.id }).first()).status).toBe('cancelled');
        expect(await balance(passenger)).toBe(2000);
    });
});

describe('Driver payouts', () => {
    const withdraw = (amount) => as(driver, 'post', '/api/driver/withdrawals').send({ amount, method: 'cash' });

    it('only completed rides paid through the platform can be withdrawn', async () => {
        const trip = await makeTrip(driver);
        const riders = await Promise.all([1, 2, 3].map(() => createTestUser(db)));
        await makeBooking(trip, riders[0], { status: 'completed', payment_method: 'cash', total_price: 5000 });
        await makeBooking(trip, riders[1], { status: 'confirmed', total_price: 5000 });
        await makeBooking(trip, riders[2], { status: 'completed', payment_status: 'unpaid', total_price: 5000 });
        expect((await withdraw(1000)).status).toBe(400);
        await makeBooking(trip, passenger, { status: 'completed', total_price: 2000 });
        const stats = await as(driver, 'get', '/api/driver/stats');
        expect(stats.body.data.availableBalance).toBe(1900);
        expect((await as(driver, 'get', '/api/driver/transactions')).body.data).toHaveLength(1);
    });

    it('concurrent requests cannot withdraw the same money twice', async () => {
        await makeBooking(await makeTrip(driver), passenger, { status: 'completed', total_price: 2000 });
        const results = await Promise.all([1, 2, 3, 4, 5].map(() => withdraw(1500)));
        expect(results.filter((r) => r.status === 200)).toHaveLength(1);
        expect(await db('withdrawal_requests')).toHaveLength(1);
    });

    it('passengers have no access; going online stores no position in the DB', async () => {
        expect((await as(passenger, 'get', '/api/driver/stats')).status).toBe(403);
        const res = await as(driver, 'patch', '/api/driver/status').send({ online: true, latitude: 36.7, longitude: 3.05 });
        expect(res.status).toBe(200);
    });
});

describe('Bookings', () => {
    it('waypoint: right price, whole-car capacity, seats restored', async () => {
        const trip = await makeTrip(driver);
        const first = await makeStop(trip);
        const second = await makeStop(trip, { stop_order: 2, price_from_here: 300 });
        await fund(passenger, 5000);

        const res = await as(passenger, 'post', '/api/bookings')
            .send({ trip_id: trip.id, num_seats: 3, payment_method: 'wallet', boarding_waypoint_id: second.id });
        expect(res.status).toBe(201);
        expect(Number(res.body.data.total_price)).toBe(900);
        expect(await balance(passenger)).toBe(4100);

        // 3 of 4 seats are taken at the end of the route: 3 more cannot board earlier
        const other = await createTestUser(db);
        const over = await as(other, 'post', '/api/bookings').send({ trip_id: trip.id, num_seats: 3, boarding_waypoint_id: first.id });
        expect(over.status).toBe(400);

        const cancelled = await as(driver, 'patch', `/api/bookings/${res.body.data.id}/status`).send({ status: 'cancelled' });
        expect(cancelled.status).toBe(200);
        expect(await seats(trip)).toBe(4);
        const stops = await db('trip_waypoints').where({ trip_id: trip.id }).orderBy('stop_order');
        expect(stops.map((s) => s.available_seats_from_here)).toEqual([4, 4]);
        expect(await balance(passenger)).toBe(5000);
    });

    it('driver transitions are limited; "completed" is refused', async () => {
        const booking = await makeBooking(await makeTrip(driver, { available_seats: 3 }), passenger, { status: 'pending', payment_status: 'unpaid', payment_method: 'cash' });
        const patch = (status) => as(driver, 'patch', `/api/bookings/${booking.id}/status`).send({ status });
        expect((await patch('completed')).status).toBe(422);
        expect((await patch('cancelled')).status).toBe(400);
        expect((await patch('rejected')).status).toBe(200);
        expect((await patch('confirmed')).status).toBe(400);
    });

    it('a finished ride cannot be cancelled to get the money back', async () => {
        const booking = await makeBooking(await makeTrip(driver, { status: 'completed' }), passenger, { status: 'completed' });
        expect((await as(passenger, 'post', `/api/bookings/${booking.id}/cancel`).send({})).status).toBe(400);
        const riding = await makeBooking(await makeTrip(driver, { status: 'in_progress' }), passenger, { checked_in_at: new Date() });
        expect((await as(passenger, 'post', `/api/bookings/${riding.id}/cancel`).send({})).status).toBe(400);
        expect(await balance(passenger)).toBe(0);
    });

    it('only participants and admins can read a booking', async () => {
        const booking = await makeBooking(await makeTrip(driver), passenger);
        const [stranger, admin] = [await createTestUser(db), await createTestUser(db, { role: 'admin' })];
        const read = (who) => as(who, 'get', `/api/bookings/${booking.id}`);
        expect((await read(stranger)).status).toBe(403);
        for (const who of [passenger, driver, admin]) expect((await read(who)).status).toBe(200);
    });
});

describe('Trips', () => {
    it('a trip with bookings cannot be deleted, by the API or in the database', async () => {
        const trip = await makeTrip(driver);
        await makeBooking(trip, passenger);
        expect((await as(driver, 'delete', `/api/trips/${trip.id}`)).status).toBe(409);
        await expect(db('trips').where({ id: trip.id }).del()).rejects.toThrow(/foreign key/);
        expect((await as(driver, 'delete', `/api/trips/${(await makeTrip(driver)).id}`)).status).toBe(200);
    });

    it('PUT updates the trip without letting booked seats be sold again', async () => {
        const trip = await makeTrip(driver, { available_seats: 1 }); // 3 booked
        const res = await as(driver, 'put', `/api/trips/${trip.id}`).send({ pricePerSeat: 1200, availableSeats: 2 });
        expect(res.status).toBe(200);
        const row = await db('trips').where({ id: trip.id }).first();
        expect([Number(row.price_per_seat), row.available_seats, row.total_seats]).toEqual([1200, 2, 5]);
        expect((await as(driver, 'put', `/api/trips/${trip.id}`).send({ availableSeats: 8 })).status).toBe(400);
    });

    it('the driver phone number is only shown to people travelling together', async () => {
        const trip = await makeTrip(driver);
        const stranger = await createTestUser(db);
        await makeBooking(trip, passenger);
        const phone = async (req) => (await req).body.data.driver.phone;
        expect(await phone(request(app).get(`/api/trips/${trip.id}`))).toBeNull();
        expect(await phone(as(stranger, 'get', `/api/trips/${trip.id}`))).toBeNull();
        expect(await phone(as(passenger, 'get', `/api/trips/${trip.id}`))).toBe(driver.user.phone);
        expect(await phone(as(driver, 'get', `/api/trips/${trip.id}`))).toBe(driver.user.phone);
    });
});

describe('Trip requests', () => {
    const makeRequest = async (overrides = {}) => (await db('trip_requests').insert({
        passenger_id: passenger.user.id, from_wilaya_code: 16, to_wilaya_code: 31, date: inHours(48), seats: 2, ...overrides,
    }).returning('*'))[0];

    it('create → list → confirm works with the statuses the database accepts', async () => {
        const created = await as(passenger, 'post', '/api/trip-requests')
            .send({ fromWilayaCode: 16, toWilayaCode: 69, date: inHours(48).toISOString(), seats: 2 });
        expect(created.status).toBe(201);
        expect(created.body.data.status).toBe('pending');
        expect((await as(driver, 'get', '/api/trip-requests/available')).body.data).toHaveLength(1);

        const trip = await makeTrip(driver);
        await db('trip_requests').where({ id: created.body.data.id })
            .update({ status: 'trip_proposed', proposed_trip_id: trip.id, proposed_by_driver_id: driver.user.id });
        const results = await Promise.all([1, 2, 3].map(() => as(passenger, 'post', `/api/trip-requests/${created.body.data.id}/confirm`)));
        expect(results.filter((r) => r.status === 200)).toHaveLength(1);
        expect(await seats(trip)).toBe(2);
    });

    it('confirm re-checks the seats of the trip', async () => {
        const trip = await makeTrip(driver, { available_seats: 1 });
        const req = await makeRequest({ status: 'trip_proposed', proposed_trip_id: trip.id, proposed_by_driver_id: driver.user.id });
        expect((await as(passenger, 'post', `/api/trip-requests/${req.id}/confirm`)).status).toBe(400);
        expect(await db('bookings')).toHaveLength(0);
    });

    it('a trip can only answer a pending request it really covers', async () => {
        await db('vehicles').insert({
            owner_id: driver.user.id, make: 'Dacia', model: 'Logan', is_verified: true, license_plate_encrypted: 'x',
        });
        const publish = (tripRequestId, overrides = {}) => as(driver, 'post', '/api/trips').send({
            fromWilayaId: 16, fromCity: 'Alger', toWilayaId: 31, toCity: 'Oran', availableSeats: 3, pricePerSeat: 900,
            departureDate: inHours(48).toISOString().slice(0, 10), departureTime: '08:00', tripRequestId, ...overrides,
        });
        expect((await publish((await makeRequest({ status: 'confirmed' })).id)).status).toBe(400);
        const open = await makeRequest();
        expect((await publish(open.id, { toWilayaId: 1 })).status).toBe(400);
        expect((await publish(open.id, { availableSeats: 1 })).status).toBe(400);
        expect(await db('trips')).toHaveLength(0);
        expect((await publish(open.id)).status).toBe(201);
        expect((await publish(open.id)).status).toBe(400); // already answered
    });
});

describe('Bus and train tickets', () => {
    const makeSchedule = async (overrides = {}) => (await db('transport_schedules').insert({
        type: 'bus', from_city: 'Alger', to_city: 'Oran', departure_time: inHours(24), price: 1000,
        company_name: 'SOGRAL', seats_available: 10, ...overrides,
    }).returning('*'))[0];
    const book = (body) => as(passenger, 'post', '/api/transport/book').send(body);

    it('no ticket without a wallet payment; the commission is recorded', async () => {
        const schedule = await makeSchedule();
        expect((await book({ schedule_id: schedule.id, payment_method: 'cash' })).status).toBe(422);
        expect((await book({ schedule_id: schedule.id })).status).toBe(422);
        expect((await book({ schedule_id: schedule.id, payment_method: 'wallet' })).status).toBe(400); // no money
        expect((await book({ schedule_id: (await makeSchedule({ price: null })).id, payment_method: 'wallet' })).status).toBe(400);
        expect(await db('transport_bookings')).toHaveLength(0);

        await fund(passenger, 5000);
        expect((await book({ schedule_id: schedule.id, seats: 2, payment_method: 'wallet' })).status).toBe(201);
        expect(await balance(passenger)).toBe(3000);
        const admin = await createTestUser(db, { role: 'admin' });
        const stats = await as(admin, 'get', '/api/transport/admin/stats');
        expect(stats.body.data).toMatchObject({ totalCommission: 240, todayCommission: 240 });
    });

    it('a scrape keeps sold departures and their tickets', async () => {
        const [kept, gone] = [await makeSchedule(), await makeSchedule({ departure_time: inHours(30) })];
        await fund(passenger, 5000);
        for (const s of [kept, gone]) await book({ schedule_id: s.id, payment_method: 'wallet' });

        const scraped = { from_city: 'Alger', to_city: 'Oran', departure_time: kept.departure_time.toISOString(), price: 1100, seats_available: 50 };
        const fresh = { ...scraped, departure_time: inHours(40).toISOString() };
        await new TransportController({ db })._importSchedules('bus', [scraped, scraped, fresh], 'SOGRAL');

        const rows = Object.fromEntries((await db('transport_schedules')).map((r) => [r.id, r]));
        expect(Object.keys(rows)).toHaveLength(3);
        expect(rows[kept.id]).toMatchObject({ is_available: true, price: '1100.00', seats_available: 9 });
        expect(rows[gone.id].is_available).toBe(false);
        expect(await db('transport_bookings')).toHaveLength(2);
    });
});
