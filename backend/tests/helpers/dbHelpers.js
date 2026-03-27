// Fichier dbHelpers.js
// À remplir avec createTestUser(), createTestRide(), createTestChat(), cleanDb()
/**
 * dbHelpers.js
 * Seed helpers for test isolation.
 * Each helper returns the created row so tests can reference real IDs.
 *
 * Convention:
 *   - createTestUser()   → inserts a user, returns { user, token }
 *   - createTestRide()   → inserts a ride row directly via knex
 *   - createTestChat()   → inserts a chat between two users
 *   - cleanDb()          → truncates all test tables in FK-safe order
 */

'use strict';

const bcrypt = require('bcryptjs');
const JWTUtil = require('../../src/utils/jwt.util');

// ── Users ──────────────────────────────────────────────────────────────────

/**
 * Insert a user directly into the DB (bypasses controller validation).
 * Returns { user, accessToken, refreshToken }
 */
async function createTestUser(db, overrides = {}) {
    const defaults = {
        first_name: 'Test',
        last_name: 'User',
        email: `test_${Date.now()}_${Math.random().toString(36).slice(2)}@rohwinbghit.test`,
        phone: `+2136${Math.floor(10000000 + Math.random() * 89999999)}`,
        password: await bcrypt.hash('Password123!', 10),
        role: 'passenger',
        is_verified: true,
        created_at: new Date(),
        updated_at: new Date(),
    };

    const data = { ...defaults, ...overrides };
    const [user] = await db('users').insert(data).returning('*');

    // Build token payload as the real JWTUtil.generateTokenPair does
    const tokenPayload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = JWTUtil.generateAccessToken(tokenPayload);
    const refreshToken = JWTUtil.generateRefreshToken({ userId: user.id });

    return { user, accessToken, refreshToken };
}

// ── Rides ──────────────────────────────────────────────────────────────────

async function createTestRide(db, overrides = {}) {
    let passenger_id = overrides.passenger_id;
    if (!passenger_id) {
        const p = await createTestUser(db, { role: 'passenger' });
        console.log('CREATE_TEST_RIDE_DEBUG_PASSENGER:', p.user);
        passenger_id = p.user.id;
    }

    const defaults = {
        passenger_id,
        status: 'completed',
        pickup_address: 'Alger Centre',
        pickup_lat: 36.7372,
        pickup_lng: 3.0865,
        dropoff_address: 'Bab El Oued',
        dropoff_lat: 36.7753,
        dropoff_lng: 3.0596,
        distance_meters: 4500,
        duration_seconds: 720,
        base_fare: 35000,   // centimes → 350 DA
        surge_multiplier: 1.0,
        final_fare: 35000,
        payment_method: 'cash',
        payment_status: 'pending',
        created_at: new Date(),
        updated_at: new Date(),
    };

    const [ride] = await db('rides').insert({ ...defaults, ...overrides }).returning('*');
    return ride;
}

// ── Chats ──────────────────────────────────────────────────────────────────

async function createTestChat(db, user1Id, user2Id, tripId = null) {
    // Use findOrCreate logic: check if chat already exists
    const existing = await db('chats')
        .where(function () {
            this.where({ user1_id: user1Id, user2_id: user2Id })
                .orWhere({ user1_id: user2Id, user2_id: user1Id });
        })
        .first();

    if (existing) return existing;

    const [chat] = await db('chats').insert({
        user1_id: user1Id,
        user2_id: user2Id,
        trip_id: tripId,
        created_at: new Date(),
        updated_at: new Date(),
    }).returning('*');

    return chat;
}

async function createTestMessage(db, chatId, senderId, overrides = {}) {
    const [msg] = await db('messages').insert({
        chat_id: chatId,
        sender_id: senderId,
        content: 'Hello test',
        type: 'text',
        created_at: new Date(),
        updated_at: new Date(),
        ...overrides,
    }).returning('*');
    return msg;
}

// ── Cleanup ─────────────────────────────────────────────────────────────────

/**
 * Truncate test tables in FK-safe order.
 * Call in afterEach/afterAll to guarantee test isolation.
 */
async function cleanDb(db) {
    // Disable FK checks temporarily (PostgreSQL)
    await db.raw('SET session_replication_role = replica');
    await db('messages').del();
    await db('chats').del();
    await db('earnings').del();
    await db('ratings').del();
    await db('otp_verifications').del();
    await db('rides').del();
    await db('users').del();
    await db.raw('SET session_replication_role = DEFAULT');
}

module.exports = {
    createTestUser,
    createTestRide,
    createTestChat,
    createTestMessage,
    cleanDb,
};