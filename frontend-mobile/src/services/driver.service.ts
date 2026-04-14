import http from './http'

export const driverApi = {
    getStats: () => http.get('/driver/stats'),
    getTransactions: () => http.get('/driver/transactions'),
    updateStatus: (data: { online: boolean; latitude?: number; longitude?: number }) =>
        http.patch('/driver/status', data),
}

export const earningsApi = {
    getSummary: () => http.get('/earnings/summary'),
    getToday: () => http.get('/earnings/today'),
    getWeekly: () => http.get('/earnings/weekly'),
}

export const heatmapApi = {
    get: () => http.get('/trips/heatmap'),
}

export const vehiclesApi = {
    getMyVehicles: () => http.get('/vehicles/my-vehicles'),

    create: (data: any) => http.post('/vehicles', data),

    update: (id: string, data: any) => http.put(`/vehicles/${id}`, data),

    delete: (id: string) => http.delete(`/vehicles/${id}`),

    uploadImage: (formData: FormData) => http.post('/vehicles/upload-image', formData),

    getPhotos: (vehicleId: string) => http.get(`/vehicles/${vehicleId}/photos`),

    uploadPhotos: (vehicleId: string, formData: FormData) =>
        http.post(`/vehicles/${vehicleId}/photos`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),

    deletePhoto: (vehicleId: string, photoId: string) =>
        http.delete(`/vehicles/${vehicleId}/photos/${photoId}`),
}
