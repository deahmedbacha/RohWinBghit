import http from './http'

export const wilayasApi = {
    getAll: () => http.get('/wilayas'),

    getByCode: (code: number) => http.get(`/wilayas/${code}`),

    search: (query: string) => http.get('/wilayas/search', { params: { q: query } }),

    getPopular: () => http.get('/wilayas/popular'),
}

export const adminApi = {
    getStats: () => http.get('/admin/stats'),

    getUsers: (params?: { query?: string; role?: string; limit?: number; offset?: number }) =>
        http.get('/admin/users', { params }),

    updateUserRole: (id: string, role: string) =>
        http.patch(`/admin/users/${id}/role`, { role }),

    verifyUser: (id: string) =>
        http.patch(`/admin/users/${id}/verify`),

    getVehicles: (params?: { status?: string }) =>
        http.get('/admin/vehicles', { params }),

    verifyVehicle: (id: string) =>
        http.patch(`/admin/vehicles/${id}/verify`),

    rejectVehicle: (id: string) =>
        http.patch(`/admin/vehicles/${id}/reject`),

    getTrips: (params?: { status?: string }) =>
        http.get('/admin/trips', { params }),
}
