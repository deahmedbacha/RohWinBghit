/**
 * useVerification
 *
 * Provides face-detection and selfie-submission utilities for FaceCaptureScreen.
 * Keeps a clear separation from useVerificationV2 which handles the full
 * CIN + liveness-video pipeline.
 */
import { useState, useCallback } from 'react';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { API_URL } from '../constants/config';
import http from '../services/http';

interface FaceDetectionResult {
    faceDetected: boolean;
    isCentered: boolean;
    isCloseEnough: boolean;
    confidence?: number;
}

function formatUri(uri: string): string {
    if (Platform.OS === 'android' && !uri.startsWith('file://')) {
        return `file://${uri}`;
    }
    return uri;
}

export function useVerification() {
    const [isLoading, setIsLoading] = useState(false);

    /**
     * detectFace – sends a low-quality frame to the backend and returns
     * whether a centred, close-enough face was detected.
     */
    const detectFace = useCallback(async (imageUri: string): Promise<FaceDetectionResult | null> => {
        try {
            const token = useAuthStore.getState().accessToken;
            const formData = new FormData();

            formData.append('frame', {
                uri: formatUri(imageUri),
                name: 'frame.jpg',
                type: 'image/jpeg',
            } as any);

            const response = await fetch(`${API_URL}/verification/detect-face`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData,
            });

            if (!response.ok) return null;

            const data = await response.json();
            return data?.data ?? data ?? null;
        } catch {
            return null;
        }
    }, []);

    /**
     * submitSelfie – uploads the final high-quality selfie photo.
     */
    const submitSelfie = useCallback(async (imageUri: string): Promise<void> => {
        setIsLoading(true);
        try {
            const formData = new FormData();
            formData.append('selfie', {
                uri: formatUri(imageUri),
                name: 'selfie.jpg',
                type: 'image/jpeg',
            } as any);

            await http.post('/verification/submit-selfie', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
        } finally {
            setIsLoading(false);
        }
    }, []);

    return { detectFace, submitSelfie, isLoading };
}
