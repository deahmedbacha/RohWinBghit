import http from './http'

export interface WithdrawalPayload {
    amount: number
    method: 'baridimob' | 'ccp' | 'cash'
    speed?: 'express' | 'standard'
    accountName?: string
    accountNumber?: string
    phone?: string
}

export const driverApi = {
    getStats: () => http.get('/driver/stats'),
    getTransactions: () => http.get('/driver/transactions'),
    updateStatus: (data: { online: boolean; latitude?: number; longitude?: number }) =>
        http.patch('/driver/status', data),
    getWithdrawals: () => http.get('/driver/withdrawals'),
    createWithdrawal: (data: WithdrawalPayload) => http.post('/driver/withdrawals', data),
}

export type DriverDocumentType = 'permis_recto' | 'permis_verso' | 'carte_grise' | 'assurance'

export interface DriverDocument {
    id: string
    type: DriverDocumentType
    label: string
    fileName: string | null
    status: 'pending' | 'approved' | 'rejected'
    rejectionReason: string | null
    uploadedAt: string
    reviewedAt: string | null
}

export const driverDocumentsApi = {
    list: () => http.get('/driver/documents'),
    upload: (formData: FormData) =>
        http.post('/driver/documents', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),
    // Protected file — must be loaded with the Authorization header (see screen)
    fileUrl: (id: string) => `${http.defaults.baseURL}/driver/documents/${id}/file`,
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
