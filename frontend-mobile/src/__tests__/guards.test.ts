/** Untrusted input: payment links, push payloads, crash reports, build config. */
jest.mock('expo-notifications', () => ({}));
jest.mock('../services/payments.service', () => ({ paymentsApi: {} }));
jest.mock('../store/notificationsStore', () => ({ useNotificationsStore: jest.fn() }));
jest.mock('../store/authStore', () => ({ useAuthStore: jest.fn() }));

import { isChargilyUrl } from '../services/chargily-flow';
import { resolveRoute } from '../hooks/useNotificationListeners';
import { scrubBreadcrumb, scrubEvent } from '../utils/sentryScrub';

const ID = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';

test.each([
    ['https://pay.chargily.net/test/checkouts/abc/pay', true],
    ['https://pay.chargily.com/checkouts/abc', true],
    ['https://pay.chargily.dz?x=1', true],
    ['http://pay.chargily.net/x', false],
    ['https://pay.chargily.net.evil.dz/x', false],
    ['https://evil-chargily.com/x', false],
    ['https://pay.chargily.net@evil.dz/x', false],
    ['https://pay.chargily.net\\@evil.dz/x', false],
    ['https://evil.dz/#https://pay.chargily.net/', false],
    ['javascript:alert(1)//https://pay.chargily.net/', false],
    [undefined, false],
])('isChargilyUrl(%s) → %s', (url, expected) => {
    expect(isChargilyUrl(url)).toBe(expected);
});

describe('notification taps', () => {
    test('only a UUID is passed on as an id', () => {
        expect(resolveRoute('chat_message', `/chats/${ID}`, 'passenger')).toEqual({ screen: 'ChatDetail', params: { chatId: ID } });
        expect(resolveRoute('chat_message', '/chats/../../admin', 'passenger')).toEqual({ screen: 'Notifications' });
        expect(resolveRoute('trip_reminder', "/trips/1' OR 1=1", 'passenger')).toEqual({ screen: 'MyBookings' });
    });
    test('a role never opens the screens of the other one', () => {
        expect(resolveRoute('payment_received', null, 'driver')).toEqual({ screen: 'DriverEarnings' });
        expect(resolveRoute('payment_received', null, 'passenger')).toEqual({ screen: 'Notifications' });
        expect(resolveRoute('trip_reminder', `/trips/${ID}`, 'driver')).toEqual({ screen: 'TripManage', params: { tripId: ID } });
    });
    test('unknown types and missing roles open nothing', () => {
        expect(resolveRoute('constructor', null, 'driver')).toBeNull();
        expect(resolveRoute('system', null, undefined)).toBeNull();
    });
});

test('crash reports carry no personal data', () => {
    const event = scrubEvent({
        message: 'Echec pour a.b@test.dz au 0550 12 34 56',
        user: { id: 'u1', email: 'a@test.dz', ip_address: '1.2.3.4' },
        request: { url: 'https://api.test/x?token=abc', headers: { Authorization: 'Bearer abc' }, data: { otp: '123456' } },
        exception: { values: [{ type: 'Error', value: 'Bearer abc.def NIN 123456789012345678' }] },
        extra: { accessToken: 'abc', nested: { phone: '0550123456', status: 500 } },
        breadcrumbs: [{ category: 'http', data: { url: 'https://api.test/y?phone=0550123456', status_code: 401 } }],
    });
    const text = JSON.stringify(event);
    for (const secret of ['test.dz', '0550', '1.2.3.4', 'abc', '123456']) expect(text).not.toContain(secret);
    expect(event.extra.nested.status).toBe(500);
    expect(event.breadcrumbs[0].data).toEqual({ url: 'https://api.test/y', status_code: 401 });
    expect(scrubBreadcrumb({ message: 'Bearer xyz' }).message).toBe('[filtré]');
});

describe('build config', () => {
    const OLD = process.env;
    afterEach(() => { process.env = OLD; (global as any).__DEV__ = true; jest.resetModules(); });

    test.each([[undefined], ['http://10.0.0.1:8080/api']])('a release refuses the API address %s', (url) => {
        process.env = { ...OLD, EXPO_PUBLIC_API_URL: url as any };
        (global as any).__DEV__ = false;
        expect(() => jest.isolateModules(() => { require('../constants/config'); })).toThrow(/https/);
    });

    test('the Mapbox token is never written to settings.gradle', () => {
        process.env = { ...OLD, MAPBOX_DOWNLOADS_TOKEN: 'sk.secret-token' };
        let gradle = 'dependencyResolutionManagement {\n  repositories {\n  }\n}';
        jest.isolateModules(() => {
            jest.doMock('@expo/config-plugins', () => ({
                withSettingsGradle: (config: any, action: any) => action(config),
            }));
            const plugin = require('../../plugins/withMapboxGradle');
            gradle = plugin({ modResults: { contents: gradle } }).modResults.contents;
        });
        expect(gradle).not.toContain('sk.secret-token');
        expect(gradle).toContain('providers.environmentVariable("MAPBOX_DOWNLOADS_TOKEN")');
    });
});
