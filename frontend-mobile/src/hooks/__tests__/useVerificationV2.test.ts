/**
 * __tests__/useVerificationV2.test.ts
 *
 * Tests de useVerificationV2 alignés sur l'implémentation réelle :
 *   - submit(rectoUri, versoUri|null, videoUri) → fetch POST multipart
 *   - Polling via http.get toutes les 3s (MAX_POLL_ATTEMPTS=30, soit 90s max)
 *   - reset() → AbortController (AbortError ignoré)
 *   - startVerification() → http.post
 *
 * Stratégie timer :
 *   - jest.useFakeTimers() avec legacy:false
 *   - Chaque "tick" de polling = jest.advanceTimersByTime(3000) + flush microtasks
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useVerificationV2 } from '../useVerificationV2';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../../store/authStore', () => ({
    useAuthStore: Object.assign(
        jest.fn((selector: any) => selector({ accessToken: 'test-token' })),
        { getState: jest.fn(() => ({ accessToken: 'test-token' })) }
    ),
}));

jest.mock('../../store/userStore', () => ({
    useUserStore: jest.fn(() => ({
        refreshVerificationStatus: jest.fn().mockResolvedValue(undefined),
    })),
}));

const httpMocks = { get: jest.fn(), post: jest.fn() };

jest.mock('../../services/http', () => ({
    __esModule: true,
    default: {
        get: (...a: any[]) => httpMocks.get(...a),
        post: (...a: any[]) => httpMocks.post(...a),
    },
}));

jest.mock('../../constants/config', () => ({ API_URL: 'http://localhost:8080/api' }));

const mockFetch = jest.fn();
global.fetch = mockFetch;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fakeFetchSuccess(verificationId = 'verif-123') {
    mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { verificationId } }),
    });
}

function fakeFetchError(status = 422, message = 'Fichier invalide') {
    mockFetch.mockResolvedValueOnce({
        ok: false,
        status,
        json: () => Promise.resolve({ message }),
    });
}

function fakePollStatus(status: string, extra: Record<string, any> = {}) {
    httpMocks.get.mockResolvedValueOnce({
        data: { data: { status, confidence: 0.99, ...extra } },
    });
}

/** Avance tous les timers et flush les microtasks enchaînées */
async function flushAll() {
    await jest.runAllTimersAsync();
}

// ─── Setup / Teardown ─────────────────────────────────────────────────────────

beforeEach(() => {
    // doNotFake microtask APIs so Promises resolve naturally while setTimeout is controlled
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.clearAllMocks();
});

afterEach(() => {
    jest.useRealTimers();
});

// ─── État initial ─────────────────────────────────────────────────────────────

describe('état initial', () => {
    test('step=idle, progress=0, result=null, error=null', () => {
        const { result } = renderHook(() => useVerificationV2());
        expect(result.current.step).toBe('idle');
        expect(result.current.progress).toBe(0);
        expect(result.current.result).toBeNull();
        expect(result.current.error).toBeNull();
    });

    test('expose submit, reset, startVerification', () => {
        const { result } = renderHook(() => useVerificationV2());
        expect(typeof result.current.submit).toBe('function');
        expect(typeof result.current.reset).toBe('function');
        expect(typeof result.current.startVerification).toBe('function');
    });
});

// ─── startVerification ────────────────────────────────────────────────────────

describe('startVerification', () => {
    test('retourne le verificationId depuis /verification/start', async () => {
        httpMocks.post.mockResolvedValueOnce({
            data: { data: { verificationId: 'verif-abc-123' } },
        });

        const { result } = renderHook(() => useVerificationV2());

        let id: string | undefined;
        await act(async () => {
            id = await result.current.startVerification();
        });

        expect(id).toBe('verif-abc-123');
        expect(httpMocks.post).toHaveBeenCalledWith('/verification/start');
    });

    test('lance une erreur avec le message serveur si échec', async () => {
        httpMocks.post.mockRejectedValueOnce({
            response: { data: { message: 'Session déjà active' } },
        });

        const { result } = renderHook(() => useVerificationV2());

        await expect(
            act(async () => { await result.current.startVerification(); })
        ).rejects.toThrow('Session déjà active');
    });
});

// ─── submit — flow nominal ────────────────────────────────────────────────────

describe('submit — flow nominal (approved)', () => {

    test('step=done, progress=100, result.verified=true après approved', async () => {
        fakeFetchSuccess('verif-xyz');
        fakePollStatus('approved');

        const { result } = renderHook(() => useVerificationV2('passenger'));

        await act(async () => {
            const p = result.current.submit('/recto.jpg', '/verso.jpg', '/liveness.mp4');
            await flushAll();
            await p;
        });

        expect(result.current.step).toBe('done');
        expect(result.current.progress).toBe(100);
        expect(result.current.result).toMatchObject({ verified: true, status: 'approved' });
        expect(result.current.error).toBeNull();
    }, 10_000);

    test('fetch appelé avec la bonne URL et méthode POST', async () => {
        fakeFetchSuccess();
        fakePollStatus('approved');

        const { result } = renderHook(() => useVerificationV2('driver'));

        await act(async () => {
            const p = result.current.submit('recto.jpg', null, 'video.mp4');
            await flushAll();
            await p.catch(() => { });
        });

        expect(mockFetch).toHaveBeenCalledWith(
            'http://localhost:8080/api/verification/submit-video',
            expect.objectContaining({ method: 'POST' })
        );
    }, 10_000);

    test("fetch appelé une seule fois même sans cin_verso", async () => {
        fakeFetchSuccess();
        fakePollStatus('approved');

        const { result } = renderHook(() => useVerificationV2('passenger'));

        await act(async () => {
            const p = result.current.submit('recto.jpg', null, 'video.mp4');
            await flushAll();
            await p.catch(() => { });
        });

        expect(mockFetch).toHaveBeenCalledTimes(1);
    }, 10_000);

    test('appelle refreshVerificationStatus après succès', async () => {
        const { useUserStore } = require('../../store/userStore');
        const refreshMock = jest.fn().mockResolvedValue(undefined);
        (useUserStore as jest.Mock).mockReturnValue({ refreshVerificationStatus: refreshMock });

        fakeFetchSuccess();
        fakePollStatus('approved');

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            const p = result.current.submit('recto.jpg', null, 'video.mp4');
            await flushAll();
            await p.catch(() => { });
        });

        expect(refreshMock).toHaveBeenCalled();
    }, 10_000);
});

// ─── submit — statuts terminaux ───────────────────────────────────────────────

describe('submit — statuts terminaux du poll', () => {
    test('rejected → step=done, result.verified=false, reason=Photo floue', async () => {
        fakeFetchSuccess();
        fakePollStatus('rejected', { rejectionReason: 'Photo floue' });

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            const p = result.current.submit('r.jpg', null, 'v.mp4');
            await flushAll();
            await p.catch(() => { });
        });

        expect(result.current.result).toMatchObject({
            verified: false,
            status: 'rejected',
            reason: 'Photo floue',
        });
    }, 10_000);

    test('manual_review → result.status=manual_review', async () => {
        fakeFetchSuccess();
        fakePollStatus('manual_review');

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            const p = result.current.submit('r.jpg', null, 'v.mp4');
            await flushAll();
            await p.catch(() => { });
        });

        expect(result.current.result?.status).toBe('manual_review');
    }, 10_000);

    test('pending_review → traité comme manual_review', async () => {
        fakeFetchSuccess();
        fakePollStatus('pending_review');

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            const p = result.current.submit('r.jpg', null, 'v.mp4');
            await flushAll();
            await p.catch(() => { });
        });

        expect(result.current.result?.status).toBe('manual_review');
    }, 10_000);
});

// ─── submit — erreurs ─────────────────────────────────────────────────────────

describe('submit — erreurs', () => {
    test('step=error si le fetch upload échoue (4xx)', async () => {
        fakeFetchError(422, 'Fichier invalide');

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            await result.current.submit('r.jpg', null, 'v.mp4').catch(() => { });
        });

        expect(result.current.step).toBe('error');
        expect(result.current.error).toContain('Fichier invalide');
    });

    test("step=error si verificationId absent dans la réponse", async () => {
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve({ data: {} }),
        });

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            await result.current.submit('r.jpg', null, 'v.mp4').catch(() => { });
        });

        expect(result.current.step).toBe('error');
        expect(result.current.error).toContain('identifiant de vérification');
    });

    test('step=error si le poll retourne status=error', async () => {
        fakeFetchSuccess();
        httpMocks.get.mockResolvedValueOnce({ data: { data: { status: 'error' } } });

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            const p = result.current.submit('r.jpg', null, 'v.mp4');
            await flushAll();
            await p.catch(() => { });
        });

        expect(result.current.step).toBe('error');
    }, 10_000);

    test('step=error si timeout après MAX_POLL_ATTEMPTS × 3s', async () => {
        fakeFetchSuccess();
        for (let i = 0; i < 32; i++) {
            fakePollStatus('processing');
        }

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            const p = result.current.submit('r.jpg', null, 'v.mp4');
            await flushAll(); // runs all 30 timers // 31 polls × 3s = 93s → timeout déclenché après 30
            await p.catch(() => { });
        });

        expect(result.current.step).toBe('error');
        expect(result.current.error).toContain('timeout');
    }, 20_000);
});

// ─── reset ────────────────────────────────────────────────────────────────────

describe('reset', () => {
    test("remet l'état à idle depuis error", async () => {
        fakeFetchError(500, 'Erreur serveur');

        const { result } = renderHook(() => useVerificationV2());

        await act(async () => {
            await result.current.submit('r.jpg', null, 'v.mp4').catch(() => { });
        });

        expect(result.current.step).toBe('error');

        act(() => { result.current.reset(); });

        expect(result.current.step).toBe('idle');
        expect(result.current.progress).toBe(0);
        expect(result.current.result).toBeNull();
        expect(result.current.error).toBeNull();
    });

    test('annule un upload en cours (AbortError ignoré → step reste idle)', async () => {
        let rejectPending: (e: Error) => void = () => {};
        mockFetch.mockImplementationOnce(
            () => new Promise((_res, rej) => { rejectPending = rej; })
        );

        const { result } = renderHook(() => useVerificationV2());

        act(() => {
            result.current.submit('r.jpg', null, 'v.mp4').catch(() => { });
        });

        // abort → idle
        act(() => { result.current.reset(); });

        const abortError = Object.assign(new Error('Aborted'), { name: 'AbortError' });
        act(() => { rejectPending(abortError); });

        await act(async () => { await Promise.resolve(); });

        expect(result.current.step).toBe('idle');
    });
});