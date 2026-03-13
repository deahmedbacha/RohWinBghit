import { useState } from 'react';
import { Platform } from 'react-native';
import api from '../services/api';
import { useUserStore } from '../store/userStore';
import { useAuthStore } from '../store/authStore';
import { API_URL } from '../constants/config';

export const useVerification = () => {
    const [isLoading, setIsLoading] = useState(false);
    const { setIdentityStatus, refreshVerificationStatus } = useUserStore();

    const startVerification = async () => {
        setIsLoading(true);
        try {
            const response = await api.post('/verification/start');
            return response.data?.data?.verificationId;
        } catch (error) {
            console.error('Failed to start verification', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const uploadIdDocuments = async (frontUri: string, backUri: string, idNumber: string) => {
        setIsLoading(true);
        console.log('--- [DEBUG uploadIdDocuments] ---');
        console.log('Front URI:', frontUri);
        console.log('Back URI:', backUri);
        try {
            const formData = new FormData();

            const formatUri = (uri: string) => {
                if (Platform.OS === 'android' && !uri.startsWith('file://')) return `file://${uri}`;
                return uri;
            };

            formData.append('front', {
                uri: formatUri(frontUri),
                type: 'image/jpeg',
                name: 'front.jpg',
            } as any);

            formData.append('back', {
                uri: formatUri(backUri),
                type: 'image/jpeg',
                name: 'back.jpg',
            } as any);

            formData.append('idNumber', idNumber);

            const token = useAuthStore.getState().accessToken;
            const res = await fetch(`${API_URL}/verification/upload-id`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                console.error('Server error upload ID:', errorData);
                throw new Error(errorData.message || 'Failed to upload ID');
            }

            return true;
        } catch (error) {
            console.error('Failed to upload ID docs', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const submitSelfie = async (selfieUri: string) => {
        setIsLoading(true);
        console.log('--- [DEBUG submitSelfie] ---');
        console.log('Selfie URI:', selfieUri);
        try {
            const formData = new FormData();

            const formattedUri = Platform.OS === 'android' && !selfieUri.startsWith('file://')
                ? `file://${selfieUri}`
                : selfieUri;

            formData.append('selfie', {
                uri: formattedUri,
                type: 'image/jpeg',
                name: 'selfie.jpg',
            } as any);

            const token = useAuthStore.getState().accessToken;
            const res = await fetch(`${API_URL}/verification/submit-selfie`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || 'Failed to submit selfie');
            }
            const data = await res.json();

            await refreshVerificationStatus();
            return data?.data;
        } catch (error) {
            console.error('Failed to submit selfie', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const detectFace = async (frameUri: string) => {
        try {
            const formData = new FormData();
            formData.append('image', {
                uri: frameUri,
                type: 'image/jpeg',
                name: 'frame.jpg',
            } as any);

            const token = useAuthStore.getState().accessToken;
            const res = await fetch(`${API_URL}/verification/detect-face`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            if (!res.ok) throw new Error('Face detection failed');
            const data = await res.json();

            return data?.data;
        } catch (error) {
            // silent fail for live tracking
            return null;
        }
    };

    return {
        isLoading,
        startVerification,
        uploadIdDocuments,
        submitSelfie,
        detectFace
    };
};
