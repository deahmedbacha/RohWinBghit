/**
 * __tests__/useSocket.test.ts
 *
 * Tests pour : useSocket, socketSend, socketOn, socketOff, isSocketConnected
 *
 * Points clés de l'implémentation réelle :
 *   - useSocket() utilise useAuthStore(s => s.accessToken) — sélecteur Zustand
 *   - useSocket() utilise useRideStore(s => s.setSocketConnected) — sélecteur Zustand
 *   - connect() est appelé via setTimeout(300ms) [FIX 1]
 *   - Singleton module-level via socketRef
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { AppState } from 'react-native';

// ─── Mock socket.io-client ────────────────────────────────────────────────────
const mockSocketInstance = {
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
    disconnect: jest.fn(),
    connect: jest.fn(),
    onAny: jest.fn(),
    removeAllListeners: jest.fn(),
    connected: false,
    active: false,
};

jest.mock('socket.io-client', () => ({
    io: jest.fn(() => mockSocketInstance),
}));

// ─── Mock stores ─────────────────────────────────────────────────────────────
const mockSetConnected = jest.fn();

let mockAuthState: { accessToken: string | null; isAuthenticated: boolean } = {
    accessToken: 'fake-token-123',
    isAuthenticated: true,
};

jest.mock('../../store/authStore', () => ({
    useAuthStore: Object.assign(jest.fn((selector: any) => selector(mockAuthState)), {
        getState: () => mockAuthState,
    }),
}));

const mockRefreshAccessToken = jest.fn(() => Promise.resolve('new-token'));
jest.mock('../../services/http', () => ({ refreshAccessToken: mockRefreshAccessToken }));

jest.mock('../../store/rideStore', () => ({
    useRideStore: jest.fn((selector: any) => selector({ setSocketConnected: mockSetConnected })),
}));

jest.mock('../../constants/config', () => ({
    API_URL: 'http://localhost:8080/api',
}));

// ─── Import after mocks ────────────────────────────────────────────────────
import { useSocket, socketSend, socketOn, socketOff, isSocketConnected } from '../useSocket';
import { io } from 'socket.io-client';

// ─── Helper: trigger a socket event registered via .on() ─────────────────────
function triggerSocketEvent(eventName: string, payload?: any) {
    const call = mockSocketInstance.on.mock.calls.find((c: any[]) => c[0] === eventName);
    if (call) call[1](payload);
}

// ─── Setup / Teardown ─────────────────────────────────────────────────────────
beforeEach(() => {
    // 1. Reset the module-level singleton FIRST so every test starts with socketRef=null
    try {
        const mod = require('../useSocket');
        mod.__resetForTesting?.();
    } catch {}

    // 2. Then clear all mocks (call counts, implementations)
    jest.useFakeTimers();
    jest.clearAllMocks();

    mockAuthState = { accessToken: 'fake-token-123', isAuthenticated: true };

    // 3. Reset socket instance state
    mockSocketInstance.connected = false;
    mockSocketInstance.active = false;
});

afterEach(() => {
    jest.useRealTimers();
    mockSocketInstance.connected = false;
    mockSocketInstance.active = false;
});

// ─── useSocket — connexion initiale ──────────────────────────────────────────

describe('useSocket — connexion initiale', () => {
    test('ne crée pas de socket si token est absent', () => {
        mockAuthState = { accessToken: null, isAuthenticated: false };

        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        expect(io).not.toHaveBeenCalled();
    });

    test('[FIX 1] attend 300ms avant de connecter (évite race condition auth)', () => {
        renderHook(() => useSocket());

        // Avant l'écoulement du timer → pas encore connecté
        expect(io).not.toHaveBeenCalled();

        act(() => { jest.advanceTimersByTime(300); });

        // Après 300ms → io() est appelé
        expect(io).toHaveBeenCalledTimes(1);
        expect(io).toHaveBeenCalledWith(
            'http://localhost:8080', // API_URL sans /api
            expect.objectContaining({
                auth: expect.any(Function),
                transports: ['websocket'],
            })
        );
    });

    test('[FIX 3] ne crée pas de socket dupliqué si déjà connected', () => {
        // D'abord on crée un socket (premier renderHook + timer)
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        // io() a été appelé une fois pour créer socketRef
        expect(io).toHaveBeenCalledTimes(1);
        (io as jest.Mock).mockClear(); // remet le compteur à 0

        // Le mock socket est maintenant "connecté"
        mockSocketInstance.connected = true;
        mockSocketInstance.active = true;

        // Second hook avec le même singleton — ne doit PAS appeler io() à nouveau
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        expect(io).toHaveBeenCalledTimes(0);
    });

    test('setConnected(true) est appelé quand le socket émet connect', () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        act(() => { triggerSocketEvent('connect'); });

        expect(mockSetConnected).toHaveBeenCalledWith(true);
    });

    test("setConnected(false) est appelé lors du disconnect", () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        act(() => { triggerSocketEvent('disconnect', 'transport close'); });

        expect(mockSetConnected).toHaveBeenCalledWith(false);
    });
});

// ─── useSocket — session ─────────────────────────────────────────────────────

describe('useSocket — session', () => {
    test('un token sans session ouverte (verrou biométrique) ne connecte rien', () => {
        mockAuthState = { accessToken: 'fake-token-123', isAuthenticated: false };
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });
        expect(io).not.toHaveBeenCalled();
    });

    test('chaque connexion utilise le token du moment', () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });
        const { auth } = (io as jest.Mock).mock.calls[0][1];

        mockAuthState = { accessToken: 'rotated-token', isAuthenticated: true };
        const send = jest.fn();
        auth(send);
        expect(send).toHaveBeenCalledWith({ token: 'rotated-token' });
    });

    test("fermer un écran ne coupe pas la connexion des autres", () => {
        const root = renderHook(() => useSocket());
        const screen = renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });
        mockSocketInstance.disconnect.mockClear();

        act(() => { screen.unmount(); });
        expect(mockSocketInstance.disconnect).not.toHaveBeenCalled();
        act(() => { root.unmount(); });
        expect(mockSocketInstance.disconnect).toHaveBeenCalledTimes(1);
    });

    test('token refusé : un seul renouvellement, puis reconnexion', () => {
        const { rerender } = renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        act(() => {
            triggerSocketEvent('connect_error', { message: 'Authentication error' });
            triggerSocketEvent('connect_error', { message: 'Authentication error' });
        });
        expect(mockRefreshAccessToken).toHaveBeenCalledTimes(1);

        (io as jest.Mock).mockClear();
        mockAuthState = { accessToken: 'new-token', isAuthenticated: true };
        rerender();
        expect(io).toHaveBeenCalledTimes(1);
    });
});

// ─── useSocket — heartbeat ────────────────────────────────────────────────────

describe('useSocket — heartbeat', () => {
    test('émet heartbeat toutes les 10s si connecté', () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });
        mockSocketInstance.connected = true;

        act(() => { jest.advanceTimersByTime(10_000); });
        expect(mockSocketInstance.emit).toHaveBeenCalledWith('heartbeat', {});

        act(() => { jest.advanceTimersByTime(10_000); });
        expect(mockSocketInstance.emit).toHaveBeenCalledTimes(2);
    });

    test("n'émet pas heartbeat si déconnecté", () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });
        mockSocketInstance.connected = false;

        act(() => { jest.advanceTimersByTime(10_000); });

        const heartbeatCalls = mockSocketInstance.emit.mock.calls.filter(
            (c: any[]) => c[0] === 'heartbeat'
        );
        expect(heartbeatCalls).toHaveLength(0);
    });
});

// ─── useSocket — AppState foreground ─────────────────────────────────────────

describe('useSocket — AppState foreground', () => {
    test('se reconnecte quand app revient au premier plan (socket déconnecté)', () => {
        let appStateCallback: (state: string) => void = () => {};

        // AppState vient de notre mock react-native.js → jest.fn() configurable
        (AppState.addEventListener as jest.Mock).mockImplementationOnce(
            (_event: string, cb: any) => {
                appStateCallback = cb;
                return { remove: jest.fn() };
            }
        );

        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        // Clear le compteur de io() après la première connexion
        (io as jest.Mock).mockClear();
        mockSocketInstance.connected = false;

        // Simule retour au premier plan → doit reconnecter
        act(() => { appStateCallback('active'); });

        expect(io).toHaveBeenCalledTimes(1);
    });
});

// ─── useSocket — cleanup au unmount ──────────────────────────────────────────

describe('useSocket — cleanup au unmount', () => {
    test('disconnect() est appelé au unmount', () => {
        const { unmount } = renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        // Capture la référence AVANT unmount (clearAllMocks l'aurait réinitialisée)
        const disconnectSpy = mockSocketInstance.disconnect;

        act(() => { unmount(); });

        expect(disconnectSpy).toHaveBeenCalled();
    });
});

// ─── socketSend ──────────────────────────────────────────────────────────────

describe('socketSend', () => {
    test("émet l'événement si socket connecté", () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });
        mockSocketInstance.connected = true;

        socketSend('ride:request', { rideId: '42' });

        expect(mockSocketInstance.emit).toHaveBeenCalledWith('ride:request', { rideId: '42' });
    });

    test('warn + ne crashe pas si socket non connecté', () => {
        const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => { });
        mockSocketInstance.connected = false;

        socketSend('ride:request', { rideId: '42' });

        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining("ride:request")
        );
        warnSpy.mockRestore();
    });
});

// ─── socketOn / socketOff ────────────────────────────────────────────────────

describe('socketOn / socketOff', () => {
    test('socketOn enregistre un listener et reçoit les payloads via onAny', () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        const cb = jest.fn();
        socketOn('chat:message', cb);

        // Simule l'appel du routeur onAny
        const onAnyCall = mockSocketInstance.onAny.mock.calls[0];
        const onAnyHandler = onAnyCall?.[0];
        onAnyHandler?.('chat:message', { text: 'bonjour' });

        expect(cb).toHaveBeenCalledWith({ text: 'bonjour' });
    });

    test('socketOff supprime le listener — plus appelé après', () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        const cb = jest.fn();
        socketOn('chat:message', cb);
        socketOff('chat:message', cb);

        const onAnyHandler = mockSocketInstance.onAny.mock.calls[0]?.[0];
        onAnyHandler?.('chat:message', { text: 'bonjour' });

        expect(cb).not.toHaveBeenCalled();
    });

    test('plusieurs listeners sur le même event sont tous appelés', () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        const cb1 = jest.fn();
        const cb2 = jest.fn();
        socketOn('ride:update', cb1);
        socketOn('ride:update', cb2);

        const onAnyHandler = mockSocketInstance.onAny.mock.calls[0]?.[0];
        onAnyHandler?.('ride:update', { status: 'en route' });

        expect(cb1).toHaveBeenCalledWith({ status: 'en route' });
        expect(cb2).toHaveBeenCalledWith({ status: 'en route' });
    });
});

// ─── isSocketConnected ────────────────────────────────────────────────────────

describe('isSocketConnected', () => {
    test('retourne false si socket non connecté', () => {
        mockSocketInstance.connected = false;
        expect(isSocketConnected()).toBe(false);
    });

    test('retourne true quand mockSocket.connected = true', () => {
        renderHook(() => useSocket());
        act(() => { jest.advanceTimersByTime(300); });

        mockSocketInstance.connected = true;

        expect(isSocketConnected()).toBe(true);
    });
});