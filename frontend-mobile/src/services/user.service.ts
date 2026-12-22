import http from './http'
import { uploadMultipart } from './upload'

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
        hasCar?: boolean
        hasLicenseTwoYears?: boolean
    }) => http.put('/users/profile', data),

    // Passenger → driver, the only role change an account can make itself.
    // Returns { user, accessToken }: the role is part of the access token.
    becomeDriver: () => http.post('/users/become-driver'),

    uploadAvatar: (formData: FormData) => uploadMultipart('/users/avatar', formData),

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

    uploadVerificationDocs: (formData: FormData) => uploadMultipart('/users/upload-docs', formData),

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

    uploadMedia: (formData: FormData) => uploadMultipart('/chats/upload', formData),
}
