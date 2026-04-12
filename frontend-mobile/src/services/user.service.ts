import http from './http'
import { useAuthStore } from '../store/authStore'
import { API_URL } from '../constants/config'

export const userApi = {
    // ─── Profile ─────────────────────────────────────────────
    getMe: () => http.get('/users/me'),

    updateProfile: (data: {
        firstName?: string
        lastName?: string
        bio?: string
        city?: string
        wilayaCode?: string
        gender?: string
        role?: string
        hasCar?: boolean
        hasLicenseTwoYears?: boolean
    }) => http.put('/users/profile', data),

    uploadAvatar: async (formData: FormData) => {
        const token = useAuthStore.getState().accessToken;
        const res = await fetch(`${API_URL}/users/avatar`, {
            method: 'POST',
            body: formData,
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Upload failed');
        return { data: await res.json() };
    },

    // ─── Preferences ────────────────────────────────────────
    updatePreferences: (data: {
        notificationsEnabled?: boolean
        language?: 'fr' | 'ar' | 'en'
        theme?: 'light' | 'dark' | 'system'
    }) => http.put('/users/preferences', data),

    // ─── Security & Phone ───────────────────────────────────
    requestPhoneChange: (newPhone: string) =>
        http.post('/users/phone/request-change', { newPhone }),

    confirmPhoneChange: (newPhone: string, otp: string) =>
        http.post('/users/phone/confirm-change', { newPhone, otp }),

    logoutAllDevices: () => http.post('/auth/sessions/logout-all'),

    changePassword: (data: { currentPassword: string; newPassword: string }) =>
        http.put('/users/password', data),

    // ─── Referral ────────────────────────────────────────────
    getReferralInfo: () => http.get('/users/referral'),

    // ─── Notifications (push inbox) ─────────────────────────
    getNotifications: (params?: { page?: number; limit?: number }) =>
        http.get('/users/notifications', { params }),

    markNotificationAsRead: (id: string) =>
        http.post(`/users/notifications/${id}/read`),

    // ─── Verification docs ─────────────────────────────────
    submitVerification: (data: {
        identityCardFrontUrl?: string
        identityCardBackUrl?: string
        licenseFrontUrl?: string
        licenseBackUrl?: string
    }) => http.post('/users/verification/submit', data),

    uploadVerificationDocs: async (formData: FormData) => {
        const token = useAuthStore.getState().accessToken;
        const res = await fetch(`${API_URL}/users/upload-docs`, {
            method: 'POST',
            body: formData,
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Upload failed');
        return { data: await res.json() };
    },

    getPublicProfile: (id: string) => http.get(`/users/public/${id}`),
}

export const reviewsApi = {
    create: (data: any) => http.post('/reviews', data),

    getByUser: (userId: string, params?: { page?: number; limit?: number }) =>
        http.get(`/reviews/user/${userId}`, { params }),

    getCanReview: (bookingId: string) =>
        http.get(`/reviews/can-review/${bookingId}`),
}

export const chatApi = {
    getChats: () => http.get('/chats'),

    getMessages: (chatId: string, params?: { page?: number; limit?: number }) =>
        http.get(`/chats/${chatId}/messages`, { params }),

    sendMessage: (chatId: string, content: string, type?: string) =>
        http.post(`/chats/${chatId}/messages`, { content, type }),

    markAsRead: (chatId: string) =>
        http.post(`/chats/${chatId}/read`),

    initiate: (targetUserId: string, tripId: string) =>
        http.post('/chats/initiate', { targetUserId, tripId }),

    uploadMedia: async (formData: FormData) => {
        // Axios has heavy bugs with React Native FormData boundary generation, causing "Network Error".
        // Using native fetch is the 100% reliable way to upload files in Expo.
        const token = useAuthStore.getState().accessToken;

        const res = await fetch(`${API_URL}/chats/upload`, {
            method: 'POST',
            body: formData,
            headers: {
                Authorization: `Bearer ${token}`
            }
            // Do NOT put Content-Type here, let fetch set the boundary!
        });

        if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
        return { data: await res.json() };
    },
}
