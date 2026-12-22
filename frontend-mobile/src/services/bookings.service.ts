import http from './http'

export const bookingsApi = {
    create: (data: any) => http.post('/bookings', data),

    getMyBookings: (params?: { status?: string; page?: number; limit?: number }) =>
        http.get('/bookings/my-bookings', { params }),

    getById: (id: string) => http.get(`/bookings/${id}`),

    getByTrip: (tripId: string) => http.get(`/bookings/trip/${tripId}`),

    cancel: (id: string, reason: string) =>
        http.post(`/bookings/${id}/cancel`, { reason }),

    updateStatus: (id: string, status: string) =>
        http.patch(`/bookings/${id}/status`, { status }),
}

// QR check-in + mutual face verification at trip start
export const checkinApi = {
    getTicketToken: (bookingId: string) =>
        http.get(`/checkin/ticket-token/${bookingId}`),

    scan: (token: string) => http.post('/checkin/scan', { token }),

    verifyFace: (bookingId: string, formData: FormData) =>
        http.post(`/checkin/${bookingId}/verify-face`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 30000,
        }),
}
