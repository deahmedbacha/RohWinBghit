import { useState } from 'react';
import api from '../services/api';
import { useUserStore } from '../store/userStore';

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
        try {
            const formData = new FormData();
            formData.append('front', {
                uri: frontUri,
                type: 'image/jpeg',
                name: 'front.jpg',
            } as any);

            formData.append('back', {
                uri: backUri,
                type: 'image/jpeg',
                name: 'back.jpg',
            } as any);

            formData.append('idNumber', idNumber);

            await api.post('/verification/upload-id', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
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
        try {
            const formData = new FormData();
            formData.append('selfie', {
                uri: selfieUri,
                type: 'image/jpeg',
                name: 'selfie.jpg',
            } as any);

            const response = await api.post('/verification/submit-selfie', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 25000,
            });

            await refreshVerificationStatus();
            return response.data?.data;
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

            const response = await api.post('/verification/detect-face', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 3000,
            });
            return response.data?.data;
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
