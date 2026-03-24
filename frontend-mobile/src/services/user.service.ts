import http from './http'

export const userApi = {
    updateProfile: (data: any) => http.put('/users/profile', data),

    uploadAvatar: (formData: FormData) => {
        return http.post('/users/avatar', formData)
    },

    changePassword: (data: { currentPassword: string; newPassword: string }) =>
        http.put('/users/password', data),

    getNotifications: (params?: { page?: number; limit?: number }) =>
        http.get('/users/notifications', { params }),

    markNotificationAsRead: (id: string) =>
        http.post(`/users/notifications/${id}/read`),

    submitVerification: (data: {
        identityCardFrontUrl?: string
        identityCardBackUrl?: string
        licenseFrontUrl?: string
        licenseBackUrl?: string
    }) => http.post('/users/verification/submit', data),

    uploadVerificationDocs: (formData: FormData) =>
        http.post('/users/upload-docs', formData),
    
    getPublicProfile: (id: string) => http.get(`/users/${id}`),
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

    uploadMedia: (formData: FormData) =>
        http.post('/chats/upload', formData, {
            // Do NOT set Content-Type — the interceptor removes it for FormData
            // so axios/fetch can auto-generate the multipart boundary
            timeout: 60000, // 60s for file uploads
        }),
}
