import { create } from 'zustand';
import api from '../services/api';

interface VerificationState {
    identityStatus: 'unverified' | 'pending' | 'verified' | 'approved' | 'rejected';
    /** Remaining step for an in-progress dossier: 'id_card' | 'face' | null (nothing to do) */
    nextStep: 'id_card' | 'face' | null;
    rejectionReason: string | null;
    attemptCount: number;
    isVerificationModalVisible: boolean;

    showVerificationModal: () => void;
    hideVerificationModal: () => void;
    refreshVerificationStatus: () => Promise<void>;
    setIdentityStatus: (status: 'unverified' | 'pending' | 'verified' | 'approved' | 'rejected') => void;
}

export const useUserStore = create<VerificationState>((set) => ({
    identityStatus: 'unverified',
    nextStep: null,
    rejectionReason: null,
    attemptCount: 0,
    isVerificationModalVisible: false,

    showVerificationModal: () => set({ isVerificationModalVisible: true }),
    hideVerificationModal: () => set({ isVerificationModalVisible: false }),
    setIdentityStatus: (status) => set({ identityStatus: status }),

    refreshVerificationStatus: async () => {
        // Guard: don't fire if no access token is available yet (avoids 401 on app boot)
        const { accessToken } = require('./authStore').useAuthStore.getState();
        if (!accessToken) return;
        try {
            const response = await api.get('/verification/status');
            const data = response.data?.data;
            if (data) {
                const status = data.identityStatus === 'none' ? 'unverified' : (data.identityStatus || 'unverified');
                set({
                    identityStatus: status,
                    nextStep: data.nextStep || null,
                    rejectionReason: data.rejectionReason || null,
                    attemptCount: data.attemptCount || 0
                });
            }
        } catch (error) {
            console.error('Failed to fetch verification status', error);
        }
    }
}));
