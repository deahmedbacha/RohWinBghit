import http from './http'

export const authApi = {
    login: (email: string, password: string) =>
        http.post('/auth/login', { email, password }),

    register: (data: {
        firstName: string
        lastName: string
        email: string
        phone: string
        password: string
        role: string
    }) => http.post('/auth/register', data),

    sendOtp: (phone: string, role?: string) =>
        http.post('/auth/send-otp', { phone, role }),

    verifyOtp: (phone: string, code: string) =>
        http.post('/auth/verify-otp', { phone, code }),

    completeRegistration: (data: any) =>
        http.post('/auth/complete-registration', data),

    forgotPassword: (email: string) =>
        http.post('/auth/forgot-password', { email }),

    resetPassword: (token: string, password: string) =>
        http.post('/auth/reset-password', { token, password }),

    verifyEmail: (token: string) =>
        http.get(`/auth/verify-email?token=${token}`),

    refreshToken: (refreshToken: string) =>
        http.post('/auth/refresh', { refreshToken }),

    logout: () => http.post('/auth/logout'),

    me: () => http.get('/auth/me'),
}
