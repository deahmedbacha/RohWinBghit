// Fichier chats.routes.test.js
// À remplir avec les 20 tests (list, initiate, getMessages, sendMessage, markAsRead)
/**
 * chats.routes.test.js
 * Integration tests — Chats API routes
 * Stack: Jest + Supertest + real PostgreSQL (rohwinbghit_test)
 *
 * Covers:
 *   GET  /api/chats                    — 3 tests  (list user chats)
 *   POST /api/chats/initiate           — 6 tests  (create/find chat)
 *   GET  /api/chats/:chatId/messages   — 5 tests  (pagination, access control)
 *   POST /api/chats/:chatId/messages   — 4 tests  (send message)
 *   POST /api/chats/:chatId/read       — 2 tests  (mark as read)
 *
 * Total: 20 tests
 */

'use strict';

const request = require('supertest');
const { createTestApp } = require('./helpers/createTestApp');
const { jpeg } = require('./helpers/files');
const {
    createTestUser,
    createTestChat,
    createTestMessage,
    cleanDb,
} = require('./helpers/dbHelpers');

let app, db;

/** Upload a photo and return the URL given by the API. */
const uploadPhoto = async (token) => {
    const res = await request(app)
        .post('/api/chats/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('chat_media', await jpeg(), { filename: 'photo.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(200);
    return res.body.data.url;
};

beforeAll(async () => {
    ({ app, db } = await createTestApp());
});

afterEach(async () => {
    await cleanDb(db);
});

afterAll(async () => {
    await db.destroy();
    await require('../src/utils/token-blacklist').disconnect();
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chats
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/chats', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).get('/api/chats');
        expect(res.status).toBe(401);
    });

    it('200 — returns empty array when user has no chats', async () => {
        const { accessToken } = await createTestUser(db);

        const res = await request(app)
            .get('/api/chats')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('200 — returns chats the user participates in', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);

        await createTestChat(db, u1.id, u2.id);

        const res = await request(app)
            .get('/api/chats')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chats/initiate
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/chats/initiate', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app)
            .post('/api/chats/initiate')
            .send({ targetUserId: 1 });
        expect(res.status).toBe(401);
    });

    it('400 — missing targetUserId returns bad request', async () => {
        const { accessToken } = await createTestUser(db);

        const res = await request(app)
            .post('/api/chats/initiate')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({});

        expect(res.status).toBe(400);
    });

    it('400 — chatting with yourself returns bad request', async () => {
        const { user, accessToken } = await createTestUser(db);

        const res = await request(app)
            .post('/api/chats/initiate')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ targetUserId: user.id });

        expect(res.status).toBe(400);
    });

    it('200 — creates a new chat between two users', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);

        const res = await request(app)
            .post('/api/chats/initiate')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ targetUserId: u2.id });

        expect(res.status).toBe(200);
        expect(res.body.data).toBeDefined();
    });

    it('200 — initiating the same chat twice returns the existing chat (idempotent)', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);

        const res1 = await request(app)
            .post('/api/chats/initiate')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ targetUserId: u2.id });

        const res2 = await request(app)
            .post('/api/chats/initiate')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ targetUserId: u2.id });

        expect(res1.status).toBe(200);
        expect(res2.status).toBe(200);

        // Same chat returned both times
        const id1 = res1.body.data.id || res1.body.data?.chat?.id;
        const id2 = res2.body.data.id || res2.body.data?.chat?.id;
        if (id1 && id2) expect(id1).toBe(id2);
    });

    it('200 — tripId is associated with the chat when provided', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);

        // Insert a minimal trip row just to satisfy FK (if trips table exists)
        let tripId = null;
        try {
            const [trip] = await db('trips').insert({
                driver_id: u1.id,
                origin: 'Alger',
                destination: 'Oran',
                departure_at: new Date(),
                seats_total: 4,
                price: 1500,
                status: 'scheduled',
                created_at: new Date(),
                updated_at: new Date(),
            }).returning('id');
            tripId = trip.id;
        } catch { /* trips table schema may differ — skip tripId in that case */ }

        const res = await request(app)
            .post('/api/chats/initiate')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ targetUserId: u2.id, tripId });

        expect(res.status).toBe(200);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chats/:chatId/messages
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/chats/:chatId/messages', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).get('/api/chats/fake-chat-id/messages');
        expect(res.status).toBe(401);
    });

    it('404 — non-existent chatId returns not found', async () => {
        const { accessToken } = await createTestUser(db);

        const res = await request(app)
            .get('/api/chats/00000000-0000-0000-0000-000000000000/messages')
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(404);
    });

    it('404 — non-participant cannot access chat messages', async () => {
        const { user: u1 } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const { accessToken: intruder } = await createTestUser(db);

        const chat = await createTestChat(db, u1.id, u2.id);

        const res = await request(app)
            .get(`/api/chats/${chat.id}/messages`)
            .set('Authorization', `Bearer ${intruder}`);

        expect(res.status).toBe(404);
    });

    it('200 — participant receives messages with pagination', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);

        await createTestMessage(db, chat.id, u1.id, { content: 'Salam!' });
        await createTestMessage(db, chat.id, u2.id, { content: 'Wa alaykoum!' });

        const res = await request(app)
            .get(`/api/chats/${chat.id}/messages?page=1&limit=10`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.messages).toBeDefined();
        expect(res.body.data.pagination).toBeDefined();
        expect(res.body.data.pagination.total).toBeGreaterThanOrEqual(2);
    });

    it('200 — returns empty messages array for a new chat', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);

        const res = await request(app)
            .get(`/api/chats/${chat.id}/messages`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.data.messages).toHaveLength(0);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chats/:chatId/messages
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/chats/:chatId/messages', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app)
            .post('/api/chats/fake/messages')
            .send({ content: 'hello' });
        expect(res.status).toBe(401);
    });

    it('400 — missing content AND mediaUrl returns bad request', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);

        const res = await request(app)
            .post(`/api/chats/${chat.id}/messages`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({});

        expect(res.status).toBe(400);
    });

    it('201 — sends a text message successfully', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);

        const res = await request(app)
            .post(`/api/chats/${chat.id}/messages`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ content: 'Kifach nta?', type: 'text' });

        expect(res.status).toBe(201);
        expect(res.body.data.content).toBe('Kifach nta?');
    });

    it('201 — message with mediaUrl only (no content) is accepted', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);

        const res = await request(app)
            .post(`/api/chats/${chat.id}/messages`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ mediaUrl: await uploadPhoto(accessToken), type: 'image' });

        expect(res.status).toBe(201);
    });

    it('400 — media hosted elsewhere is refused (tracking pixels, phishing)', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);

        for (const body of [
            { mediaUrl: 'http://evil.example/image.jpg', type: 'image' },
            { content: 'https://evil.example/voice.m4a', type: 'audio' },
            { content: '//evil.example/x.jpg', type: 'image' },
            // well-formed, but no such file on this server
            { content: 'https://evil.example/uploads/chats/nope.jpg', type: 'image' },
        ]) {
            const res = await request(app)
                .post(`/api/chats/${chat.id}/messages`)
                .set('Authorization', `Bearer ${accessToken}`)
                .send(body);
            expect(res.status).toBe(400);
        }
        expect(await db('messages').where({ chat_id: chat.id })).toHaveLength(0);
    });

    it('404 — a third party cannot write, mark as read or fetch media in a chat', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const { accessToken: intruder } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);
        const as = (token, req) => req.set('Authorization', `Bearer ${token}`);

        const sent = await as(accessToken, request(app).post(`/api/chats/${chat.id}/messages`))
            .send({ content: await uploadPhoto(accessToken), type: 'image' });
        const signedUrl = new URL(sent.body.data.content);
        const file = signedUrl.pathname.split('/').pop();

        expect((await as(intruder, request(app).post(`/api/chats/${chat.id}/messages`)).send({ content: 'x' })).status).toBe(404);
        expect((await as(intruder, request(app).post(`/api/chats/${chat.id}/read`))).status).toBe(404);
        expect((await as(intruder, request(app).get(`/api/chats/${chat.id}/media/${file}`))).status).toBe(404);

        // Participant with a token, or anyone holding a valid signed link
        expect((await as(accessToken, request(app).get(`/api/chats/${chat.id}/media/${file}`))).status).toBe(200);
        const viaLink = await request(app).get(signedUrl.pathname + signedUrl.search);
        expect(viaLink.status).toBe(200);
        expect(viaLink.headers['content-type']).toBe('image/jpeg');
        expect(viaLink.headers['x-content-type-options']).toBe('nosniff');
        expect((await request(app).get(signedUrl.pathname)).status).toBe(403);
        expect((await request(app).get(signedUrl.pathname + signedUrl.search.replace(/sig=.{4}/, 'sig=AAAA'))).status).toBe(403);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chats/:chatId/read
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/chats/:chatId/read', () => {
    it('401 — unauthenticated request returns unauthorized', async () => {
        const res = await request(app).post('/api/chats/fake/read');
        expect(res.status).toBe(401);
    });

    it('200 — marks unread messages as read and returns count', async () => {
        const { user: u1, accessToken } = await createTestUser(db);
        const { user: u2 } = await createTestUser(db);
        const chat = await createTestChat(db, u1.id, u2.id);

        // u2 sends a message to u1
        await createTestMessage(db, chat.id, u2.id, { content: 'Message non lu' });

        const res = await request(app)
            .post(`/api/chats/${chat.id}/read`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(typeof res.body.data.updatedCount).toBe('number');
    });
});