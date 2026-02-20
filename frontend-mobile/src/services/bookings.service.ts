import http from './http'

export const bookingsApi = {
    create: (data: any) => http.post('/bookings', data),

    getMyBookings: (params?: { status?: string; page?: number; limit?: number }) =>
        http.get('/bookings/my-bookings', { params }),

    getById: (id: string) => http.get(`/bookings/${id}`),

    getByTrip: (tripId: string) => http.get(`/bookings/trip/${tripId}`),

    cancel: (id: string, reason: string) =>
        http.post(`/bookings/${id}/cancel`, { reason }),

    confirmPayment: (id: string, paymentData: any) =>
        http.post(`/bookings/${id}/confirm-payment`, paymentData),

    updateStatus: (id: string, status: string) =>
        http.patch(`/bookings/${id}/status`, { status }),
}

export const paymentsApi = {
    getMethods: () => http.get('/payments/methods'),

    process: (data: any) => http.post('/payments/process', data),

    createIntent: (data: any) => http.post('/payments/intent', data),

    refund: (bookingId: string, reason: string) =>
        http.post(`/payments/refund/${bookingId}`, { reason }),
}
