import http from './http'

export const userApi = {
    updateProfile: (data: any) => http.put('/users/profile', data),

    uploadAvatar: (formData: FormData) => {
        return http.post('/users/avatar', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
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
        http.post('/users/upload-docs', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),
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

    initiate: (targetUserId: string) =>
        http.post('/chats/initiate', { targetUserId }),
}
