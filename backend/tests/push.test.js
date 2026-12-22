/** Push notifications through the real Firebase SDK, network call excepted. */

'use strict';

const { generateKeyPairSync } = require('crypto');
const { deleteApp, getApps } = require('firebase-admin/app');
const { Messaging } = require('firebase-admin/messaging');
const NotificationService = require('../src/services/notification.service');

const PUSH = { title: 'Titre', body: 'Texte', type: 'booking_new', notificationId: 7, data: { tripId: 12 } };

afterEach(async () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    jest.restoreAllMocks();
    await Promise.all(getApps().map(deleteApp));
});

it('sends through Firebase when a service account is configured', async () => {
    const { privateKey } = generateKeyPairSync('rsa', {
        modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({
        type: 'service_account', project_id: 'test', client_email: 'push@test.iam.gserviceaccount.com',
        private_key: privateKey.replace(/\n/g, '\\n'), // the way hosting dashboards store it
    });
    const messages = [];
    jest.spyOn(Messaging.prototype, 'send').mockImplementation(async (message) => { messages.push(message); return 'sent'; });

    await expect(NotificationService.sendPush('device-token', PUSH)).resolves.toBe('sent');
    expect(messages[0]).toMatchObject({
        token: 'device-token',
        notification: { title: 'Titre', body: 'Texte' },
        data: { notificationId: '7', type: 'booking_new', tripId: '12' },
    });
});

it('does nothing without a service account', async () => {
    await expect(NotificationService.sendPush('device-token', PUSH)).resolves.toBeUndefined();
    expect(getApps()).toHaveLength(0);
});
