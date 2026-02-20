import http from './http'

export const driverApi = {
    getStats: () => http.get('/driver/stats'),
    getTransactions: () => http.get('/driver/transactions'),
}

export const vehiclesApi = {
    getMyVehicles: () => http.get('/vehicles/my-vehicles'),

    create: (data: any) => http.post('/vehicles', data),

    update: (id: string, data: any) => http.put(`/vehicles/${id}`, data),

    delete: (id: string) => http.delete(`/vehicles/${id}`),

    uploadImage: (formData: FormData) => http.post('/vehicles/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    }),
}
