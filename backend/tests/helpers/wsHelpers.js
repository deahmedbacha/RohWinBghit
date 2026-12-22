/**
 * wsHelpers.js
 * Utilities for WebSocket integration tests.
 *
 * connectAs(url, user)     — creates an authenticated socket.io-client
 * waitFor(socket, event)   — Promise that resolves on first matching event
 * waitForAny(socket, [...])— Promise that resolves on first of several events
 * seedDriver(db)           — inserts driver + vehicle, returns { user, vehicle, token }
 * seedPassenger(db)        — inserts passenger, returns { user, token }
 * cleanDb(db)              — truncates all test tables
 */

'use strict';

const { io: ioc } = require('socket.io-client');
const bcrypt = require('bcryptjs');
const JWTUtil = require('../../src/utils/jwt.util');

// ── Socket client factory ──────────────────────────────────────────────────

/**
 * Connect a socket.io client authenticated as the given user.
 * Returns a connected socket — caller must call socket.disconnect() in cleanup.
 */
function connectAs(url, user, opts = {}) {
    const token = JWTUtil.generateAccessToken({
        userId: user.id,
        email: user.email || `${user.id}@test.dz`,
        role: user.role,
    });

    return new Promise((resolve, reject) => {
        const socket = ioc(url, {
            auth: { token },
            transports: ['websocket'],
            forceNew: true,
            reconnection: false,
            timeout: 5000,
            ...opts,
        });

        socket.once('connect', () => resolve(socket));
        socket.once('connect_error', (err) => reject(err));
    });
}

// ── Event wait helpers ─────────────────────────────────────────────────────

/**
 * Returns a Promise that resolves with the payload of the next `event`
 * received on `socket`, or rejects after `timeoutMs`.
 */
function waitFor(socket, event, timeoutMs = 4000) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error(`waitFor('${event}') timed out after ${timeoutMs}ms`));
        }, timeoutMs);

        socket.once(event, (payload) => {
            clearTimeout(timer);
            resolve(payload);
        });
    });
}

/**
 * Resolves with { event, payload } for whichever of `events` fires first.
 */
function waitForAny(socket, events, timeoutMs = 4000) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error(`waitForAny([${events.join(', ')}]) timed out after ${timeoutMs}ms`));
        }, timeoutMs);

        const handlers = {};
        events.forEach((ev) => {
            handlers[ev] = (payload) => {
                clearTimeout(timer);
                events.forEach((e) => socket.off(e, handlers[e]));
                resolve({ event: ev, payload });
            };
            socket.once(ev, handlers[ev]);
        });
    });
}

// ── DB seed helpers ────────────────────────────────────────────────────────

async function seedUser(db, overrides = {}) {
    const defaults = {
        first_name: 'Test',
        last_name: 'User',
        email: `ws_${Date.now()}_${Math.random().toString(36).slice(2)}@test.dz`,
        phone: `+2136${Math.floor(10000000 + Math.random() * 89999999)}`,
        password: await bcrypt.hash('Password123!', 10),
        role: 'passenger',
        is_verified: true,
        identity_status: 'verified',
        driver_score: 100.0,
        rating_avg: 5.0,
        created_at: new Date(),
        updated_at: new Date(),
    };
    const [user] = await db('users').insert({ ...defaults, ...overrides }).returning('*');
    return user;
}

async function seedVehicle(db, ownerId, overrides = {}) {
    const [vehicle] = await db('vehicles').insert({
        owner_id: ownerId,
        make: 'Toyota',
        model: 'Corolla',
        color: 'Blanc',
        year: 2020,
        seats_available: 4,
        is_verified: true,
        license_plate_encrypted: '00123-120-16', // no IV: stored in clear, like legacy rows
        license_plate_iv: '',
        license_plate_auth_tag: '',
        created_at: new Date(),
        updated_at: new Date(),
        ...overrides,
    }).returning('*');
    return vehicle;
}

async function seedDriver(db, overrides = {}) {
    const user = await seedUser(db, { role: 'driver', ...overrides });
    const vehicle = await seedVehicle(db, user.id);
    return { user, vehicle };
}

async function seedPassenger(db, overrides = {}) {
    const user = await seedUser(db, { role: 'passenger', ...overrides });
    return { user };
}

// ── DB cleanup ─────────────────────────────────────────────────────────────

async function cleanDb(db) {
    await db.raw('SET session_replication_role = replica');
    const tables = [
        'messages', 'chats', 'earnings', 'ratings',
        'otp_verifications', 'rides', 'vehicles', 'users',
    ];
    for (const t of tables) {
        try { await db(t).del(); } catch { /* table may not exist in test DB */ }
    }
    await db.raw('SET session_replication_role = DEFAULT');
}

// ── Disconnect helper ──────────────────────────────────────────────────────

function disconnect(...sockets) {
    sockets.forEach((s) => { if (s?.connected) s.disconnect(); });
}

module.exports = {
    connectAs,
    waitFor,
    waitForAny,
    seedDriver,
    seedPassenger,
    seedUser,
    seedVehicle,
    cleanDb,
    disconnect,
};