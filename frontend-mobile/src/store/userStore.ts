import { create } from 'zustand';
import api from '../services/api';

interface VerificationState {
    identityStatus: 'unverified' | 'pending' | 'verified' | 'approved' | 'rejected';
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
                set({
                    identityStatus: data.identityStatus || 'unverified',
                    rejectionReason: data.rejectionReason || null,
                    attemptCount: data.attemptCount || 0
                });
            }
        } catch (error) {
            console.error('Failed to fetch verification status', error);
        }
    }
}));
