// Fichier rides.routes.test.js
// À remplir avec les 22 tests (history, active, getById, estimate)
/**
 * rides.routes.test.js
 * Integration tests — Rides API routes
 * Stack: Jest + Supertest + real PostgreSQL (rohwinbghit_test)
 *
 * Covers:
 *   GET /api/rides/history   — 7 tests  (pagination, role scope, status filter)
 *   GET /api/rides/active    — 5 tests  (passenger/driver scope, admin blocked)
 *   GET /api/rides/:id       — 6 tests  (participant access, admin access, 403)
 *   GET /api/rides/estimate  — 4 tests  (param validation — Mapbox mocked)
 *
 * Total: 22 tests
 *
 * NOTE: /estimate calls Mapbox Directions API — mocked via jest.mock so tests
 * run offline and don't consume quota.
 */

'use strict';

const request = require('supertest');
const { createTestApp } = require('./helpers/createTestApp');
const { createTestUser, createTestRide, cleanDb } = require('./helpers/dbHelpers');

// ── Mock Mapbox fetch so /estimate never calls the real API ────────────────
jest.mock('node-fetch', () => jest.fn(), { virtual: true });

// global.fetch is used inside rides.controller.js (native fetch in Node 18+)
global.fetch = jest.fn(() =>
    Promise.resolve({
        json: () => Promise.resolve({
            code: 'Ok',
            routes: [{
                distance: 4500,
                duration: 720,
                geometry: { type: 'LineString', coordinates: [] },
            }],
        }),
    })
);

let app, db;

// ─────────────────────────────────────────────────────────────────────────────
// Setup / Teardown
// ─────────────────────────────────────────────────────────────────────────────

beforeAll(async () => {
    ({ app, db } = await createTestApp());
    process.env.MAPBOX_TOKEN = 'mock-mapbox-token-for-tests';
});

afterEach(async () => {
    jest.clearAllMocks();
    await cleanDb(db);
});

afterAll(async () => {
    await db.destroy();
    await require('../src/utils/token-blacklist').disconnect();
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/rides/history
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/rides/history', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).get('/api/rides/history');
        expect(res.status).toBe(401);
    });

    it('200 — passenger only sees their own rides', async () => {
        const { user: pax, accessToken } = await createTestUser(db, { role: 'passenger' });
        const { user: other } = await createTestUser(db, { role: 'passenger' });

        // Own ride
        await createTestRide(db, { passenger_id: pax.id, status: 'completed' });
        // Another user's ride — must NOT appear
        await createTestRide(db, { passenger_id: other.id, status: 'completed' });

        const res = await request(app)
            .get('/api/rides/history')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.data).toHaveLength(1);
        expect(res.body.data.data[0].passenger.id).toBe(pax.id);
    });

    it('200 — driver only sees rides where they are the driver', async () => {
        const { user: drv, accessToken } = await createTestUser(db, { role: 'driver' });

        await createTestRide(db, { driver_id: drv.id, status: 'completed' });
        await createTestRide(db, { driver_id: null, status: 'completed' }); // unrelated

        const res = await request(app)
            .get('/api/rides/history')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.data).toHaveLength(1);
    });

    it('200 — only terminal statuses (completed/cancelled) are returned by default', async () => {
        const { user: pax, accessToken } = await createTestUser(db, { role: 'passenger' });

        await createTestRide(db, { passenger_id: pax.id, status: 'completed' });
        await createTestRide(db, { passenger_id: pax.id, status: 'in_progress' }); // active — must not appear

        const res = await request(app)
            .get('/api/rides/history')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.data.every(r => ['completed', 'cancelled'].includes(r.status))).toBe(true);
    });

    it('200 — ?status=cancelled filters to cancelled only', async () => {
        const { user: pax, accessToken } = await createTestUser(db, { role: 'passenger' });

        await createTestRide(db, { passenger_id: pax.id, status: 'completed' });
        await createTestRide(db, { passenger_id: pax.id, status: 'cancelled' });

        const res = await request(app)
            .get('/api/rides/history?status=cancelled')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.data.every(r => r.status === 'cancelled')).toBe(true);
    });

    it('200 — pagination fields are correct', async () => {
        const { user: pax, accessToken } = await createTestUser(db, { role: 'passenger' });

        // Insert 3 rides
        for (let i = 0; i < 3; i++) {
            await createTestRide(db, { passenger_id: pax.id, status: 'completed' });
        }

        const res = await request(app)
            .get('/api/rides/history?page=1&limit=2')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.pagination.page).toBe(1);
        expect(res.body.data.pagination.limit).toBe(2);
        expect(res.body.data.pagination.total).toBe(3);
        expect(res.body.data.pagination.totalPages).toBe(2);
        expect(res.body.data.data).toHaveLength(2);
    });

    it('200 — returns empty data array when user has no rides', async () => {
        const { accessToken } = await createTestUser(db, { role: 'passenger' });

        const res = await request(app)
            .get('/api/rides/history')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.data).toHaveLength(0);
        expect(res.body.data.pagination.total).toBe(0);
    });

    it('200 — limit is capped at 50 regardless of ?limit param', async () => {
        const { user: pax, accessToken } = await createTestUser(db, { role: 'passenger' });
        await createTestRide(db, { passenger_id: pax.id, status: 'completed' });

        const res = await request(app)
            .get('/api/rides/history?limit=999')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.pagination.limit).toBeLessThanOrEqual(50);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/rides/active
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/rides/active', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).get('/api/rides/active');
        expect(res.status).toBe(401);
    });

    it('200 — returns null when no active ride exists', async () => {
        const { accessToken } = await createTestUser(db, { role: 'passenger' });

        const res = await request(app)
            .get('/api/rides/active')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.ride).toBeNull();
    });

    it('200 — passenger sees their in_progress ride', async () => {
        const { user: pax, accessToken } = await createTestUser(db, { role: 'passenger' });
        await createTestRide(db, { passenger_id: pax.id, status: 'in_progress' });

        const res = await request(app)
            .get('/api/rides/active')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.ride).not.toBeNull();
        expect(res.body.data.ride.status).toBe('in_progress');
    });

    it('200 — driver sees their matched ride', async () => {
        const { user: drv, accessToken } = await createTestUser(db, { role: 'driver' });
        await createTestRide(db, { driver_id: drv.id, status: 'matched' });

        const res = await request(app)
            .get('/api/rides/active')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.ride.status).toBe('matched');
    });

    it('403 — admin role is rejected from active endpoint', async () => {
        const { accessToken } = await createTestUser(db, { role: 'admin' });

        const res = await request(app)
            .get('/api/rides/active')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(403);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/rides/:id
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/rides/:id', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).get('/api/rides/999');
        expect(res.status).toBe(401);
    });

    it('404 — non-existent ride ID returns not found', async () => {
        const { accessToken } = await createTestUser(db, { role: 'passenger' });

        const res = await request(app)
            .get('/api/rides/00000000-0000-0000-0000-000000000000')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(404);
    });

    it('200 — passenger participant can view their ride receipt', async () => {
        const { user: pax, accessToken } = await createTestUser(db, { role: 'passenger' });
        const ride = await createTestRide(db, { passenger_id: pax.id, status: 'completed' });

        const res = await request(app)
            .get(`/api/rides/${ride.id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.ride.id).toBe(ride.id);
    });

    it('200 — driver participant can view their ride receipt', async () => {
        const { user: drv, accessToken } = await createTestUser(db, { role: 'driver' });
        const ride = await createTestRide(db, { driver_id: drv.id, status: 'completed' });

        const res = await request(app)
            .get(`/api/rides/${ride.id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
    });

    it('403 — non-participant user is denied access', async () => {
        const { user: pax } = await createTestUser(db, { role: 'passenger' });
        const { accessToken: otherToken } = await createTestUser(db, { role: 'passenger' });
        const ride = await createTestRide(db, { passenger_id: pax.id, status: 'completed' });

        const res = await request(app)
            .get(`/api/rides/${ride.id}`)
            .set('Authorization', `Bearer ${otherToken}`);

        expect(res.status).toBe(403);
    });

    it('200 — admin can view any ride', async () => {
        const { user: pax } = await createTestUser(db, { role: 'passenger' });
        const { accessToken: adminToken } = await createTestUser(db, { role: 'admin' });
        const ride = await createTestRide(db, { passenger_id: pax.id, status: 'completed' });

        const res = await request(app)
            .get(`/api/rides/${ride.id}`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/rides/estimate
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/rides/estimate', () => {
    const validParams = 'pickupLat=36.7372&pickupLng=3.0865&dropoffLat=36.7753&dropoffLng=3.0596';

    it('200 — valid coords return fare estimate with correct shape', async () => {
        const res = await request(app).get(`/api/rides/estimate?${validParams}`);

        expect(res.status).toBe(200);
        expect(res.body.data.finalFareDa).toBeDefined();
        expect(res.body.data.distanceM).toBeDefined();
        expect(res.body.data.durationS).toBeDefined();
        expect(res.body.data.surgeMultiplier).toBeGreaterThanOrEqual(1);
        expect(res.body.data.breakdown).toBeDefined();
    });

    it('400 — missing dropoffLat returns bad request', async () => {
        const res = await request(app)
            .get('/api/rides/estimate?pickupLat=36.7&pickupLng=3.0&dropoffLng=3.0');

        expect(res.status).toBe(400);
    });

    it('400 — non-numeric coordinates return bad request', async () => {
        const res = await request(app)
            .get('/api/rides/estimate?pickupLat=abc&pickupLng=xyz&dropoffLat=36.7&dropoffLng=3.0');

        expect(res.status).toBe(400);
    });

    it('200 — estimate is accessible without authentication (open route)', async () => {
        // /estimate is deliberately public — no auth header
        const res = await request(app).get(`/api/rides/estimate?${validParams}`);
        expect(res.status).toBe(200);
    });
});