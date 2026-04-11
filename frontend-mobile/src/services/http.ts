import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import { API_URL } from '../constants/config'

const API_BASE_URL = API_URL

// Queue management for 401 token refresh race conditions
let isRefreshing = false
let failedQueue: any[] = []

const processQueue = (error: any, token: string | null = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error)
        } else {
            prom.resolve(token)
        }
    })
    failedQueue = []
}

// Create axios instance
const http: AxiosInstance = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 30000,
})

// Request interceptor
http.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = require('../store/authStore').useAuthStore.getState().accessToken
        if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`
        }
        return config
    },
    (error) => {
        return Promise.reject(error)
    }
)

// Response interceptor
http.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

        // Handle 401 Unauthorized
        const isAuthRoute = originalRequest.url?.includes('/auth/login') ||
            originalRequest.url?.includes('/auth/verify-otp') ||
            originalRequest.url?.includes('/auth/send-otp') ||
            originalRequest.url?.includes('/auth/complete-registration') ||
            originalRequest.url?.includes('/auth/logout') ||
            originalRequest.url?.includes('/auth/refresh');

        if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {

            if (isRefreshing) {
                // If already refreshing, queue this request
                return new Promise(function (resolve, reject) {
                    failedQueue.push({ resolve, reject })
                })
                    .then(token => {
                        if (originalRequest.headers) {
                            originalRequest.headers.Authorization = `Bearer ${token}`
                        }
                        return http(originalRequest)
                    })
                    .catch(err => Promise.reject(err))
            }

            originalRequest._retry = true
            isRefreshing = true

            const { refreshToken, logout, setTokens } = require('../store/authStore').useAuthStore.getState()

            if (refreshToken) {
                try {
                    console.log('[http] Attempting to refresh token');
                    // Try to refresh token
                    const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
                        refreshToken,
                    })

                    const { accessToken, refreshToken: newRefreshToken } = response.data.data

                    await setTokens(accessToken, newRefreshToken)

                    // Process all queued requests
                    processQueue(null, accessToken)

                    // Retry original request
                    if (originalRequest.headers) {
                        originalRequest.headers.Authorization = `Bearer ${accessToken}`
                    }

                    console.log('[http] Token refreshed successfully');
                    return http(originalRequest)
                } catch (refreshError) {
                    console.log('[http] Refresh failed, calling logout()... type of logout:', typeof logout);
                    // Refresh failed, logout user and empty queue
                    processQueue(refreshError, null)
                    if (typeof logout === 'function') {
                        logout()
                        console.log('[http] logout() execution completed');
                    } else {
                        console.error('[http] logout is not a function! Circular dependency issue?');
                    }
                    return Promise.reject(refreshError)
                } finally {
                    isRefreshing = false
                }
            } else {
                console.log('[http] No refresh token, calling logout()... type of logout:', typeof logout);
                // No refresh token available, logout user
                isRefreshing = false
                if (typeof logout === 'function') {
                    logout()
                }
                return Promise.reject(error)
            }
        }

        return Promise.reject(error)
    }
)

export default http
