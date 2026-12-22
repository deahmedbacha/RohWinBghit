/** Regression tests — background jobs, push tokens, encryption at rest. */

'use strict';

jest.mock('bullmq', () => ({
    Worker: jest.fn(() => ({ on: jest.fn(), close: jest.fn() })),
    Queue: jest.fn(() => ({ add: jest.fn(), close: jest.fn() })),
}));
jest.mock('../../src/config/queue', () => ({ connection: {} }));
jest.mock('../../src/services/location.service', () => ({
    getLastSeen: jest.fn(), releaseFromRide: jest.fn().mockResolvedValue(),
}));

const crypto = require('crypto');
const { createTestApp } = require('../createTestApp');
const { createTestUser, createTestRide, cleanDb } = require('../dbHelpers');
const LocationService = require('../../src/services/location.service');
const NotificationsController = require('../../src/controllers/notifications.controller');

let db, updateTripStatuses, cleanupOrphanedRides;
beforeAll(async () => {
    ({ db } = await createTestApp());
    ({ updateTripStatuses } = require('../../src/workers/trip.worker'));
    ({ cleanupOrphanedRides } = require('../../src/workers/ride-cleanup.worker'));
});
afterEach(async () => {
    await db.raw('TRUNCATE bookings, trips, wallets, wallet_transactions, notifications CASCADE');
    await cleanDb(db);
});
afterAll(async () => {
    await db.destroy();
    await require('../../src/config/database').closeDb();
    await require('../../src/utils/token-blacklist').disconnect();
});

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000);

describe('Overdue trips', () => {
    let driver, passenger;
    const setup = async (tripStatus, booking = {}) => {
        const [trip] = await db('trips').insert({
            driver_id: driver.user.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 31, to_city: 'Oran',
            departure_date: hoursAgo(7), departure_time: hoursAgo(7), available_seats: 3, total_seats: 4,
            price_per_seat: 1000, status: tripStatus,
        }).returning('*');
        const [row] = await db('bookings').insert({
            trip_id: trip.id, passenger_id: passenger.user.id, num_seats: 1, total_price: 1000,
            status: 'confirmed', payment_status: 'paid', payment_method: 'wallet', ...booking,
        }).returning('*');
        return { trip, booking: row };
    };
    const reload = async ({ trip, booking }) => ({
        trip: (await db('trips').where({ id: trip.id }).first()).status,
        booking: await db('bookings').where({ id: booking.id }).first(),
        balance: Number((await db('wallets').where({ user_id: passenger.user.id }).first())?.balance || 0),
    });

    beforeEach(async () => {
        driver = await createTestUser(db, { role: 'driver' });
        passenger = await createTestUser(db);
    });

    it('never started: cancelled and refunded, once', async () => {
        const rows = await setup('active');
        await updateTripStatuses();
        await updateTripStatuses();
        const after = await reload(rows);
        expect(after).toMatchObject({ trip: 'cancelled', booking: { status: 'cancelled', payment_status: 'refunded' }, balance: 1000 });
    });

    it('under way: completed, nobody who boarded is refunded', async () => {
        const rows = await setup('in_progress', { checked_in_at: hoursAgo(7) });
        await updateTripStatuses();
        expect(await reload(rows)).toMatchObject({ trip: 'completed', booking: { status: 'completed' }, balance: 0 });
    });
});

describe('Orphaned rides', () => {
    const makeRide = async (startedHoursAgo) => {
        const driver = await createTestUser(db, { role: 'driver' });
        const passenger = await createTestUser(db);
        return createTestRide(db, {
            passenger_id: passenger.user.id, driver_id: driver.user.id, status: 'in_progress',
            started_at: hoursAgo(startedHoursAgo), updated_at: hoursAgo(startedHoursAgo),
        });
    };
    const statusOf = async (ride) => (await db('rides').where({ id: ride.id }).first()).status;

    it('a long ride whose driver is still online is not cancelled', async () => {
        const ride = await makeRide(1);
        LocationService.getLastSeen.mockResolvedValue(Date.now());
        await cleanupOrphanedRides();
        expect(await statusOf(ride)).toBe('in_progress');
    });

    it('is left alone when Redis cannot tell', async () => {
        const ride = await makeRide(1);
        LocationService.getLastSeen.mockRejectedValue(new Error('Redis down'));
        await cleanupOrphanedRides();
        expect(await statusOf(ride)).toBe('in_progress');
    });

    it('is cancelled once the driver went silent', async () => {
        const ride = await makeRide(1);
        LocationService.getLastSeen.mockResolvedValue(hoursAgo(0.9).getTime());
        await cleanupOrphanedRides();
        expect(await statusOf(ride)).toBe('cancelled');
    });
});

describe('Push token', () => {
    const call = async (method, user, body = {}) => {
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
        await new NotificationsController({ db })[method]({ user: { userId: user.id }, body }, res);
        return res;
    };
    const tokenOf = async (user) => (await db('users').where({ id: user.id }).first()).fcm_token;

    it('follows the last account used on the phone, and is forgotten at logout', async () => {
        const [{ user: first }, { user: second }] = [await createTestUser(db), await createTestUser(db)];
        await call('registerToken', first, { token: 'phone-1', platform: 'android' });
        await call('registerToken', second, { token: 'phone-1', platform: 'android' });
        expect([await tokenOf(first), await tokenOf(second)]).toEqual([null, 'phone-1']);

        await call('unregisterToken', second);
        expect(await tokenOf(second)).toBeNull();
    });
});

describe('Encryption at rest', () => {
    const service = () => {
        const exported = require('../../src/services/encryption.service');
        return typeof exported === 'function' ? new exported() : exported;
    };

    it('uses 12-byte nonces and rejects altered or truncated data', () => {
        const sealed = service().encrypt('123456789');
        expect(Buffer.from(sealed.iv, 'hex')).toHaveLength(12);
        expect(service().decrypt(sealed)).toBe('123456789');
        expect(() => service().decrypt({ ...sealed, authTag: sealed.authTag.slice(0, 8) })).toThrow();
        const altered = (parseInt(sealed.encrypted[0], 16) ^ 1).toString(16) + sealed.encrypted.slice(1);
        expect(() => service().decrypt({ ...sealed, encrypted: altered })).toThrow();
    });

    it('still reads rows written with the old 16-byte nonces', () => {
        const encryption = service();
        const salt = crypto.randomBytes(64), iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-gcm', encryption.deriveKey(encryption.masterKey, salt), iv);
        const encrypted = cipher.update('ancienne valeur', 'utf8', 'hex') + cipher.final('hex');
        expect(encryption.decrypt({
            encrypted, iv: iv.toString('hex'), salt: salt.toString('hex'), authTag: cipher.getAuthTag().toString('hex'),
        })).toBe('ancienne valeur');
    });
});
