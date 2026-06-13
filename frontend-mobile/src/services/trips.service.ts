import http from './http'

export const tripsApi = {
    search: (params: {
        fromWilayaId?: number
        toWilayaId?: number
        from_city?: string
        to_city?: string
        date?: string
        seats?: number
        page?: number
        limit?: number
    }) => http.get('/trips/search', { params }),

    getById: (id: string) => http.get(`/trips/${id}`),

    create: (data: any) => http.post('/trips', data),

    update: (id: string, data: any) => http.put(`/trips/${id}`, data),

    delete: (id: string) => http.delete(`/trips/${id}`),

    getMyTrips: (params?: { status?: string; page?: number; limit?: number }) =>
        http.get('/trips/my-trips', { params }),

    cancel: (id: string, reason: string) =>
        http.post(`/trips/${id}/cancel`, { reason }),

    start: (id: string) => http.post(`/trips/${id}/start`),

    complete: (id: string) => http.post(`/trips/${id}/complete`),

    getShareLink: (id: string) => http.get(`/trips/${id}/share-link`),

    createTripRequest: (data: any) =>
        http.post('/trip-requests', data),

    getAvailableRequests: (params?: { from_wilaya_code?: number; to_wilaya_code?: number; date?: string }) =>
        http.get('/trip-requests/available', { params }),

    getMyRequests: () =>
        http.get('/trip-requests/my-requests'),

    confirmRequest: (id: string) =>
        http.post(`/trip-requests/${id}/confirm`, {}),

    rejectRequest: (id: string) =>
        http.post(`/trip-requests/${id}/reject`, {}),

    cancelRequest: (id: string) =>
        http.delete(`/trip-requests/${id}`),
}
