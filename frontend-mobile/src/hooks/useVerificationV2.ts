// hooks/useVerificationV2.ts
import { useState, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { useUserStore } from '../store/userStore';
import http from '../services/http';
import { API_URL } from '../constants/config';

type VerificationStep = 'idle' | 'uploading' | 'processing' | 'done' | 'error';

interface VerificationResult {
    verified: boolean;
    confidence: number;
    status: 'approved' | 'rejected' | 'manual_review' | 'pending_review';
    reason?: string;
}

interface VerificationState {
    step: VerificationStep;
    progress: number; // 0-100
    result: VerificationResult | null;
    error: string | null;
}

const MAX_POLL_ATTEMPTS = 30;    // 30 × 3s = 90s max
const POLL_INTERVAL_MS  = 3000;

/**
 * Formats a local file URI for cross-platform use.
 */
function formatUri(uri: string): string {
    if (Platform.OS === 'android' && !uri.startsWith('file://')) {
        return `file://${uri}`;
    }
    return uri;
}

/**
 * useVerificationV2
 *
 * Drives the new full-pipeline verification flow:
 *   1. Upload CIN recto (+ verso for drivers) + liveness video
 *   2. Wait for verificationId response
 *   3. Poll /verification/status/:id until done
 *
 * @param userRole - 'driver' | 'passenger' (affects thresholds server-side)
 */
export function useVerificationV2(userRole: 'driver' | 'passenger' = 'passenger') {
    const [state, setState] = useState<VerificationState>({
        step: 'idle',
        progress: 0,
        result: null,
        error: null,
    });

    const { refreshVerificationStatus } = useUserStore();
    const abortRef = useRef<AbortController | null>(null);

    const startVerification = async () => {
        try {
            const res = await http.post('/verification/start');
            return res.data?.data?.verificationId;
        } catch (error: any) {
            console.error('Failed to start verification', error);
            const msg = error.response?.data?.message || error.message;
            throw new Error(msg);
        }
    };

    const submit = useCallback(async (
        cinRectoUri: string,
        cinVersoUri: string | null,
        videoUri: string,
    ) => {
        setState({ step: 'uploading', progress: 10, result: null, error: null });

        // Cancel any previous in-flight request
        abortRef.current?.abort();
        abortRef.current = new AbortController();

        try {
            const formData = new FormData();

            formData.append('cin_recto', {
                uri: formatUri(cinRectoUri),
                name: 'cin_recto.jpg',
                type: 'image/jpeg',
            } as any);

            if (cinVersoUri) {
                formData.append('cin_verso', {
                    uri: formatUri(cinVersoUri),
                    name: 'cin_verso.jpg',
                    type: 'image/jpeg',
                } as any);
            }

            formData.append('liveness_video', {
                uri: formatUri(videoUri),
                name: 'liveness.mp4',
                type: 'video/mp4',
            } as any);

            formData.append('role', userRole);

            const token = useAuthStore.getState().accessToken;

            setState(s => ({ ...s, progress: 30 }));

            const response = await fetch(`${API_URL}/verification/submit-video`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData,
                signal: abortRef.current.signal,
            });

            if (!response.ok) {
                const errBody = await response.json().catch(() => ({}));
                throw new Error(errBody.message || `Erreur serveur (${response.status})`);
            }

            const responseData = await response.json();
            const verificationId = responseData?.data?.verificationId;

            if (!verificationId) {
                throw new Error('Aucun identifiant de vérification reçu');
            }

            setState(s => ({ ...s, step: 'processing', progress: 60 }));

            // Poll for result
            const result = await pollVerificationResult(verificationId);

            // Refresh user store
            await refreshVerificationStatus().catch(() => {});

            setState({ step: 'done', progress: 100, result, error: null });

            return result;
        } catch (e: any) {
            if (e.name === 'AbortError' || e.code === 'ERR_CANCELED') return;
            const msg = e.response?.data?.message || e.message;
            setState({ step: 'error', progress: 0, result: null, error: msg });
            throw new Error(msg);
        }
    }, [userRole]);

    const reset = useCallback(() => {
        abortRef.current?.abort();
        setState({ step: 'idle', progress: 0, result: null, error: null });
    }, []);

    return { ...state, submit, startVerification, reset };
}


// ────────────────────────────────────────────────────────────────
// Polling helper
// ────────────────────────────────────────────────────────────────

async function pollVerificationResult(
    verificationId: string,
): Promise<VerificationResult> {
    for (let i = 0; i < MAX_POLL_ATTEMPTS; i++) {
        await new Promise(r => setTimeout(r, POLL_INTERVAL_MS));

        try {
            const res = await http.get(`/verification/status/${verificationId}`);
            const data = res.data?.data || res.data;

            const status = data.status;

            // Terminal states
            if (status === 'verified' || status === 'approved') {
                return {
                    verified: true,
                    confidence: data.confidence || data.ai_score || 0,
                    status: 'approved',
                };
            }

            if (status === 'rejected') {
                return {
                    verified: false,
                    confidence: data.confidence || 0,
                    status: 'rejected',
                    reason: data.rejectionReason || 'Vérification refusée',
                };
            }

            if (status === 'pending_review' || status === 'manual_review') {
                return {
                    verified: false,
                    confidence: data.confidence || 0,
                    status: 'manual_review',
                    reason: 'En attente de vérification manuelle',
                };
            }

            if (status === 'error') {
                throw new Error('Erreur interne — veuillez réessayer');
            }

            // Still 'processing' — continue polling
        } catch (e: any) {
            if (e.response?.status === 404) continue; // Not found yet
            if (e.response?.data?.message?.includes('Erreur')) throw new Error(e.response.data.message);
            // Network glitch or other — keep polling
        }
    }

    throw new Error('Vérification timeout — veuillez réessayer plus tard');
}
