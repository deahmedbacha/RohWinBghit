/**
 * createWsTestServer.js
 * Builds an isolated http + Socket.io server for WebSocket integration tests.
 *
 * What this does NOT start:
 *   - No Redis pub/sub adapter  (matching.service checks NODE_ENV=test)
 *   - No BullMQ workers
 *   - No earnings reconciliation
 *   - No Heatmap background worker
 *
 * What IS real:
 *   - Real Socket.io server (same initWebSocketServer code path)
 *   - Real PostgreSQL test DB (rohwinbghit_test)
 *   - Real JWT auth middleware on the socket handshake
 *   - Real matching logic, real event handlers
 *
 * Redis is replaced by a full in-memory mock that supports:
 *   get / set / del / exists / get (with EX) / geoadd / geosearch / incr
 * This covers every redisClient call in matching.service.js
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-rohwinbghit';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-rohwinbghit';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'test-encryption-key-must-be-32-chars!!';
process.env.MAPBOX_TOKEN = 'mock-mapbox-token';

const http = require('http');
const knex = require('knex');
const dbConfig = require('../../src/config/database');

// ── Full Redis in-memory mock ──────────────────────────────────────────────
// Replaces ../../src/config/redis before matching.service.js loads it.

const store = new Map();

const redisMock = {
    // Core KV
    get: jest.fn(async (key) => store.get(key) ?? null),
    set: jest.fn(async (key, val) => { store.set(key, String(val)); return 'OK'; }),
    del: jest.fn(async (key) => { const had = store.has(key); store.delete(key); return had ? 1 : 0; }),
    exists: jest.fn(async (key) => store.has(key) ? 1 : 0),
    incr: jest.fn(async (key) => {
        const v = parseInt(store.get(key) || '0', 10) + 1;
        store.set(key, String(v));
        return v;
    }),

    // GEO commands — used by LocationService internally if it falls back to Redis
    // We mock them so they never throw even if LocationService calls them.
    geoadd: jest.fn(async () => 1),
    geosearch: jest.fn(async () => []),
    geodist: jest.fn(async () => null),

    // Pub/Sub stubs (not used in test but imported by redis-adapter path)
    publish: jest.fn(async () => 0),
    subscribe: jest.fn(async () => { }),
    duplicate: jest.fn(function () { return this; }),

    disconnect: jest.fn(),

    // Helper used by tests to reset state between runs
    _clear: () => store.clear(),
};

// Intercept the config/redis module BEFORE matching.service loads
jest.mock('../../src/config/redis', () => redisMock);

// ── LocationService mock ───────────────────────────────────────────────────
// Avoids real Redis GEO calls while keeping the matching flow testable.
// Each test suite can override getNearbyDrivers to simulate proximity.

const locationStoreMock = new Map(); // driverId → { lat, lng, status }

const locationServiceMock = {
    setOnline: jest.fn(async ({ driverId, lat, lng }) => {
        locationStoreMock.set(driverId, { lat, lng, status: 'available' });
    }),
    setOffline: jest.fn(async (driverId) => locationStoreMock.delete(driverId)),
    setAvailable: jest.fn(async (driverId) => {
        if (locationStoreMock.has(driverId))
            locationStoreMock.get(driverId).status = 'available';
    }),
    setBusy: jest.fn(async (driverId) => {
        if (locationStoreMock.has(driverId))
            locationStoreMock.get(driverId).status = 'busy';
    }),
    updateLocation: jest.fn(async (driverId, lat, lng) => {
        locationStoreMock.set(driverId, { ...(locationStoreMock.get(driverId) || {}), lat, lng });
    }),
    getDriverPosition: jest.fn(async (driverId) => locationStoreMock.get(driverId) ?? null),

    // Default: return empty list — override per test with:
    //   LocationService.getNearbyDrivers.mockResolvedValueOnce([...])
    getNearbyDrivers: jest.fn(async () => []),
    _store: locationStoreMock,
};

jest.mock('../../src/services/location.service', () => locationServiceMock);

// ── FraudDetectionService mock — never blocks in tests ────────────────────
jest.mock('../../src/services/fraud-detection.service', () => {
    return jest.fn().mockImplementation(() => ({
        checkDriverTelemetry: jest.fn().mockResolvedValue(null),
        checkPassengerSpam: jest.fn().mockResolvedValue({ blocked: false }),
    }));
});

// ── HeatmapService mock ────────────────────────────────────────────────────
jest.mock('../../src/services/heatmap.service', () => ({
    recordRequest: jest.fn().mockResolvedValue(null),
    getHeatZones: jest.fn().mockResolvedValue([]),
    startBackgroundWorker: jest.fn(),
}));

// ── Mapbox mock — used in ride:request when coords not pre-supplied ────────
global.fetch = jest.fn(() => Promise.resolve({
    json: () => Promise.resolve({
        code: 'Ok',
        routes: [{ distance: 4500, duration: 720 }],
    }),
}));

// ── SurgeService mock ──────────────────────────────────────────────────────
jest.mock('../../src/services/surge.service', () => ({
    getMultiplier: jest.fn().mockResolvedValue(1.0),
}));

// ── DriverScoreService mock ────────────────────────────────────────────────
jest.mock('../../src/services/driver-score.service', () => {
    return jest.fn().mockImplementation(() => ({
        updateDriverScore: jest.fn().mockResolvedValue(null),
    }));
});

// ── PublicApiService mock ──────────────────────────────────────────────────
jest.mock('../../src/services/public-api.service', () => ({
    getWeather: jest.fn().mockResolvedValue({ condition: 'clear', temp: 25 }),
    getHolidays: jest.fn().mockResolvedValue(['2026-01-01']),
}));

// ── Server factory ─────────────────────────────────────────────────────────

async function createWsTestServer() {
    const db = knex(dbConfig);
    await db.migrate.latest();

    const httpServer = http.createServer();
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));

    const { port } = httpServer.address();
    const url = `http://127.0.0.1:${port}`;

    // jest.isolateModules garantit que matching.service.js est rechargé
    // dans ce contexte avec les jest.mock() déjà en place,
    // même si une autre suite l'a chargé avant dans le même worker.
    let result;
    jest.isolateModules(() => {
        const { initWebSocketServer } = require('../../src/services/matching.service');
        const io = initWebSocketServer(httpServer, db);
        // Same module instance as the server (isolated registry)
        const { revokeUserSessions } = require('../../src/utils/session.util');
        const isolatedDbConfig = require('../../src/config/database');
        result = {
            httpServer,
            io,
            db,
            url,
            redisMock,
            locationServiceMock,
            revokeUserSessions,
            closeIsolatedDb: isolatedDbConfig.closeDb,
        };
    });

    return result;
}

async function closeWsTestServer({ httpServer, io, db, closeIsolatedDb }) {
    io.close();
    await new Promise((resolve) => httpServer.close(resolve));
    if (closeIsolatedDb) await closeIsolatedDb();
    if (dbConfig.closeDb) await dbConfig.closeDb();
    await db.destroy();
}

module.exports = { createWsTestServer, closeWsTestServer, redisMock, locationServiceMock };