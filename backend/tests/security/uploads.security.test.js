/** Regression tests — uploaded files: content checks, encryption, access. */

'use strict';

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { createTestApp } = require('../createTestApp');
const { createTestUser, cleanDb } = require('../dbHelpers');
const { jpeg, PAYLOADS } = require('../helpers/files');
const dirs = require('../../src/config/uploads');

let app, db;
beforeAll(async () => { ({ app, db } = await createTestApp()); });
afterEach(async () => {
    await db.raw('TRUNCATE vehicles, vehicle_documents CASCADE');
    await cleanDb(db);
});
afterAll(async () => {
    await db.destroy();
    await require('../../src/config/database').closeDb();
    await require('../../src/utils/token-blacklist').disconnect();
});

const as = (session, method, url) => request(app)[method](url).set('Authorization', `Bearer ${session.accessToken}`);
const storedFiles = () => [dirs.AVATARS_DIR, dirs.VERIFICATIONS_DIR, dirs.CHATS_DIR, dirs.VEHICLES_DIR, dirs.TMP_DIR]
    .flatMap((dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => path.join(dir, f)) : []));

describe('Upload filter', () => {
    const cases = Object.entries(PAYLOADS).flatMap(([type, content]) => [
        [`${type} content named .jpg`, content, 'photo.jpg'],
        [`${type} content named .${type}`, content, `photo.${type}`],
        [`${type} content named .jpg.${type}`, content, `photo.jpg.${type}`],
    ]);

    it.each(cases)('400 — %s sent as image/jpeg', async (_name, content, filename) => {
        const user = await createTestUser(db);
        const before = storedFiles();
        for (const [url, field] of [['/api/users/avatar', 'avatar'], ['/api/chats/upload', 'chat_media'], ['/api/users/upload-docs', 'identity_front']]) {
            const res = await as(user, 'post', url).attach(field, content, { filename, contentType: 'image/jpeg' });
            expect(res.status).toBe(400);
        }
        expect(storedFiles()).toEqual(before); // nothing left on disk
    });

    it('400 — unexpected field or truncated image; the client file name is never reused', async () => {
        const user = await createTestUser(db);
        const image = await jpeg();
        const send = (field, content, filename) => as(user, 'post', '/api/users/avatar').attach(field, content, { filename, contentType: 'image/jpeg' });
        expect((await send('other', image, 'a.jpg')).status).toBe(400);
        expect((await send('avatar', image.subarray(0, 12), 'a.jpg')).status).toBe(400);
        const ok = await send('avatar', image, '../../evil name.jpg');
        expect(ok.status).toBe(200);
        expect(JSON.stringify(ok.body)).toMatch(/\/uploads\/avatars\/[0-9a-f-]{36}\.jpg/);
    });
});

describe('Identity documents', () => {
    it('are encrypted on disk and served to their owner only', async () => {
        const owner = await createTestUser(db);
        const stranger = await createTestUser(db);
        const image = await jpeg(64, 64);
        const before = new Set(storedFiles());
        const res = await as(owner, 'post', '/api/users/upload-docs').attach('identity_front', image, { filename: 'cin.jpg', contentType: 'image/jpeg' });
        expect(res.status).toBe(200);

        const [file] = storedFiles().filter((f) => !before.has(f));
        const onDisk = fs.readFileSync(file);
        expect(onDisk.subarray(0, 3).equals(image.subarray(0, 3))).toBe(false);
        expect(onDisk.includes(image.subarray(20, 60))).toBe(false);

        const url = '/api/users/me/documents/identity-card-front';
        const mine = await as(owner, 'get', url);
        expect(mine.status).toBe(200);
        expect(mine.body.equals(image)).toBe(true);
        expect(mine.headers['cache-control']).toContain('no-store');
        expect((await as(stranger, 'get', url)).status).toBe(404);
        expect((await request(app).get(url)).status).toBe(401);
        expect((await as(owner, 'get', '/api/users/me/documents/password')).status).toBe(404);
    });

    it('vehicle papers: owner and admins only', async () => {
        const owner = await createTestUser(db, { role: 'driver' });
        const [stranger, admin] = [await createTestUser(db, { role: 'driver' }), await createTestUser(db, { role: 'admin' })];
        const [vehicle] = await db('vehicles').insert({ owner_id: owner.user.id, make: 'Dacia', model: 'Logan', license_plate_encrypted: 'x' }).returning('*');
        const image = await jpeg();
        const upload = (who) => as(who, 'post', `/api/vehicles/${vehicle.id}/documents`)
            .field('documentType', 'assurance').attach('document', image, { filename: 'a.jpg', contentType: 'image/jpeg' });
        expect([403, 404]).toContain((await upload(stranger)).status);
        const res = await upload(owner);
        expect(res.status).toBeLessThan(300);

        const doc = await db('vehicle_documents').where({ vehicle_id: vehicle.id }).first();
        const read = (who) => as(who, 'get', `/api/vehicles/${vehicle.id}/documents/${doc.id}/file`);
        expect([403, 404]).toContain((await read(stranger)).status);
        for (const who of [owner, admin]) expect((await read(who)).body.equals(image)).toBe(true);
    });
});
