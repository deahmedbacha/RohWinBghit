import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import { API_URL } from '../constants/config'

// Loaded lazily: the store imports this module
const authStore = () => require('../store/authStore').useAuthStore

const http: AxiosInstance = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 30000,
})

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const token = authStore().getState().accessToken
    if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

// ── Token refresh ────────────────────────────────────────────────────────────

let refreshing: Promise<string> | null = null

/**
 * Exchange the refresh token for a new pair. Concurrent callers share a single
 * request: refresh tokens are single-use, a second attempt would be rejected.
 */
export function refreshAccessToken(): Promise<string> {
    if (!refreshing) {
        refreshing = requestNewTokens().finally(() => {
            refreshing = null
        })
    }
    return refreshing
}

async function requestNewTokens(): Promise<string> {
    const { refreshToken } = authStore().getState()
    if (!refreshToken) throw new Error('Session expirée')

    const isSameSession = () => authStore().getState().refreshToken === refreshToken

    let tokens: { accessToken: string; refreshToken: string }
    try {
        const response = await axios.post(`${API_URL}/auth/refresh`, { refreshToken }, { timeout: 15000 })
        tokens = response.data.data
    } catch (error: any) {
        // Only the server can end a session — being offline must not log anyone out
        if ([400, 401, 403].includes(error?.response?.status) && isSameSession()) {
            await authStore().getState().logout()
        }
        throw error
    }

    // Logged out (or switched account) while the request was in flight
    if (!isSameSession()) throw new Error('Session expirée')

    await authStore().getState().setTokens(tokens.accessToken, tokens.refreshToken)
    return tokens.accessToken
}

const AUTH_ROUTES = [
    '/auth/login',
    '/auth/verify-otp',
    '/auth/send-otp',
    '/auth/complete-registration',
    '/auth/logout',
    '/auth/refresh',
]

http.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const request = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
        const canRetry = error.response?.status === 401
            && request
            && !request._retry
            && !AUTH_ROUTES.some((route) => request.url?.includes(route))
            && authStore().getState().refreshToken

        if (!canRetry) return Promise.reject(error)

        request._retry = true

        // Another request may already have refreshed the token since this one left
        const current = authStore().getState().accessToken
        if (!current || request.headers?.Authorization === `Bearer ${current}`) {
            try {
                await refreshAccessToken()
            } catch {
                return Promise.reject(error)
            }
        }
        return http(request)
    }
)

export default http
