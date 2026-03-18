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

    getRequests: (params?: { fromWilayaId?: number; toWilayaId?: number; date?: string }) =>
        http.get('/trips/requests', { params }),

    createRequest: (data: { fromWilayaCode: number; toWilayaCode: number; date: string; seats: number }) =>
        http.post('/trips/request', data),
}
