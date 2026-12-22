/** Session store + token refresh: what is kept on the phone, and what leaves it. */
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const mockDisconnect = jest.fn();
const mockAuthenticate = jest.fn();

jest.mock('expo-local-authentication', () => ({
    authenticateAsync: (...args: any[]) => mockAuthenticate(...args),
}));
jest.mock('../services/notifications.service', () => ({
    NotificationsService: {
        registerForPushNotifications: jest.fn(() => Promise.resolve(null)),
        clearBadge: jest.fn(() => Promise.resolve()),
    },
}));
jest.mock('../hooks/useSocket', () => ({ disconnectSocket: mockDisconnect }));
jest.mock('../constants/config', () => ({ API_URL: 'https://api.test/api' }));

import http, { refreshAccessToken } from '../services/http';
import { queryClient } from '../services/queryClient';
import { uploadMultipart } from '../services/upload';
import { useAuthStore } from '../store/authStore';
import { useNotificationsStore } from '../store/notificationsStore';
import { useRideStore } from '../store/rideStore';
import { useUserStore } from '../store/userStore';

const secure = SecureStore as jest.Mocked<typeof SecureStore>;
const USER: any = { id: 'u1', role: 'driver', firstName: 'Amine', phone: '0550123456', email: 'a@test.dz' };

let vault: Record<string, string>;
let requests: any[];
let respond: (config: any) => { status: number; data?: any };

/** Answer every http.* call from `respond`, like a server would. */
const adapter = async (config: any) => {
    requests.push(config);
    const { status, data } = respond(config);
    const response = { status, data, headers: {}, config, statusText: '' };
    if (status === 0) throw Object.assign(new Error('Network Error'), { config });
    if (status >= 400) throw Object.assign(new Error(`HTTP ${status}`), { config, response });
    return response;
};

beforeEach(() => {
    vault = {};
    requests = [];
    respond = () => ({ status: 200, data: { data: { user: USER } } });
    http.defaults.adapter = adapter as any;
    secure.getItemAsync.mockImplementation(async (key) => vault[key] ?? null);
    secure.setItemAsync.mockImplementation(async (key, value) => { vault[key] = value; });
    secure.deleteItemAsync.mockImplementation(async (key) => { delete vault[key]; });
    secure.setItemAsync.mockClear();
    mockDisconnect.mockClear();
    mockAuthenticate.mockReset();
    useAuthStore.setState({
        user: null, isAuthenticated: false, accessToken: null, refreshToken: null, biometricLocked: false,
    });
});
afterEach(() => jest.restoreAllMocks());

describe('storage', () => {
    test('tokens only go to the keychain, readable on this device while unlocked', async () => {
        await useAuthStore.getState().login(USER, 'access-1', 'refresh-1');

        expect(vault).toMatchObject({ accessToken: 'access-1', refreshToken: 'refresh-1' });
        for (const call of secure.setItemAsync.mock.calls) {
            expect(call[2]).toEqual({ keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
        }
        expect(vault.sessionProfile).not.toContain(USER.phone);

        const plain = await AsyncStorage.getItem('auth-storage');
        expect(JSON.parse(plain!).state).toEqual({ hasSeenOnboarding: false });
    });

    test('the profile stored by older versions is erased', async () => {
        await AsyncStorage.setItem('auth-storage', JSON.stringify({
            version: 0, state: { user: USER, hasSeenOnboarding: true },
        }));
        await useAuthStore.persist.rehydrate();

        expect(useAuthStore.getState().user).toBeNull();
        expect(useAuthStore.getState().hasSeenOnboarding).toBe(true);
        expect(await AsyncStorage.getItem('auth-storage')).not.toContain(USER.phone);
        useAuthStore.setState({ hasSeenOnboarding: false });
    });
});

describe('logout', () => {
    test('ends the session on the server and leaves nothing behind', async () => {
        await useAuthStore.getState().login(USER, 'access-1', 'refresh-1');
        queryClient.setQueryData(['wallet'], { balance: 500 });
        useRideStore.setState({ rideId: 'r1', activeRideId: 'r2' });
        useUserStore.setState({ identityStatus: 'verified' });
        useNotificationsStore.setState({ unreadCount: 3 });

        await useAuthStore.getState().logout();

        const call = requests.find((r) => r.url === '/auth/logout');
        expect(call.headers.Authorization).toBe('Bearer access-1');
        expect(JSON.parse(call.data)).toEqual({ refreshToken: 'refresh-1' });
        expect(requests.some((r) => r.method === 'delete' && r.url === '/notifications/token')).toBe(true);

        expect(vault).toEqual({});
        expect(mockDisconnect).toHaveBeenCalled();
        expect(queryClient.getQueryData(['wallet'])).toBeUndefined();
        expect(useRideStore.getState()).toMatchObject({ rideId: null, activeRideId: null });
        expect(useUserStore.getState().identityStatus).toBe('unverified');
        expect(useNotificationsStore.getState().unreadCount).toBe(0);
        expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false, accessToken: null });
    });

    test('still logs out locally when offline', async () => {
        await useAuthStore.getState().login(USER, 'access-1', 'refresh-1');
        respond = () => ({ status: 0 });
        await useAuthStore.getState().logout();
        expect(vault).toEqual({});
        expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });
});

describe('app start', () => {
    beforeEach(() => {
        vault = { accessToken: 'access-1', refreshToken: 'refresh-1' };
    });

    test('biometric lock: no token in memory before the check succeeds', async () => {
        vault.biometricEnabled = 'true';
        await useAuthStore.getState().initializeAuth();
        expect(useAuthStore.getState()).toMatchObject({
            accessToken: null, refreshToken: null, isAuthenticated: false, biometricLocked: true,
        });
        expect(requests).toHaveLength(0);

        mockAuthenticate.mockResolvedValueOnce({ success: false });
        expect(await useAuthStore.getState().unlockWithBiometrics()).toBe(false);
        expect(useAuthStore.getState().accessToken).toBeNull();

        mockAuthenticate.mockResolvedValueOnce({ success: true });
        expect(await useAuthStore.getState().unlockWithBiometrics()).toBe(true);
        expect(useAuthStore.getState()).toMatchObject({ accessToken: 'access-1', isAuthenticated: true, user: USER });
    });

    test('the server decides whether the stored session is still valid', async () => {
        respond = (config) => ({ status: config.url === '/users/me' ? 403 : 200 });
        await useAuthStore.getState().initializeAuth();
        expect(useAuthStore.getState().isAuthenticated).toBe(false);
        expect(vault.accessToken).toBeUndefined();
    });

    test('offline: opens with the minimal profile and keeps the session', async () => {
        vault.sessionProfile = JSON.stringify({ id: 'u1', role: 'driver', firstName: 'Amine' });
        respond = () => ({ status: 0 });
        await useAuthStore.getState().initializeAuth();
        expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: true, user: { id: 'u1', role: 'driver' } });
        expect(vault.refreshToken).toBe('refresh-1');
    });
});

describe('token refresh', () => {
    beforeEach(() => useAuthStore.getState().login(USER, 'old', 'refresh-1'));

    test('parallel 401s share one refresh and are replayed', async () => {
        const post = jest.spyOn(axios, 'post').mockResolvedValue({
            data: { data: { accessToken: 'new', refreshToken: 'refresh-2' } },
        });
        respond = (config) => ({ status: config.headers.Authorization === 'Bearer new' ? 200 : 401 });

        const results = await Promise.all([http.get('/a'), http.get('/b'), http.get('/c')]);
        expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
        expect(post).toHaveBeenCalledTimes(1);
        expect(vault.refreshToken).toBe('refresh-2');
    });

    test('a refused refresh logs out, a network failure does not', async () => {
        const post = jest.spyOn(axios, 'post').mockRejectedValueOnce(new Error('Network Error'));
        await expect(refreshAccessToken()).rejects.toThrow();
        expect(useAuthStore.getState().isAuthenticated).toBe(true);

        post.mockRejectedValueOnce({ response: { status: 401 } });
        await expect(refreshAccessToken()).rejects.toBeDefined();
        expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });

    test('a refresh that ends after logout does not bring the session back', async () => {
        let finish: (value: any) => void = () => {};
        jest.spyOn(axios, 'post').mockReturnValue(new Promise((resolve) => { finish = resolve; }));
        const pending = refreshAccessToken();
        await useAuthStore.getState().logout();
        finish({ data: { data: { accessToken: 'new', refreshToken: 'refresh-2' } } });

        await expect(pending).rejects.toThrow();
        expect(useAuthStore.getState().accessToken).toBeNull();
        expect(vault).toEqual({});
    });

    test('uploads refresh the token once and keep the server message', async () => {
        jest.spyOn(axios, 'post').mockResolvedValue({
            data: { data: { accessToken: 'new', refreshToken: 'refresh-2' } },
        });
        const reply = (status: number, body: any) => ({ status, ok: status < 400, json: async () => body });
        const fetchMock = jest.fn()
            .mockResolvedValueOnce(reply(401, {}))
            .mockResolvedValueOnce(reply(200, { data: { url: '/x' } }))
            .mockResolvedValueOnce(reply(400, { message: 'Format refusé' }));
        (global as any).fetch = fetchMock;

        const body = {} as FormData;
        expect(await uploadMultipart('/chats/upload', body)).toEqual({ data: { data: { url: '/x' } } });
        expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer new');
        await expect(uploadMultipart('/chats/upload', body)).rejects.toMatchObject({
            message: 'Format refusé', response: { status: 400 },
        });
    });
});
