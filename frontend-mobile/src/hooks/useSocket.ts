/**
 * useSocket.ts
 * Singleton WebSocket connection — one socket for the entire app lifetime.
 *
 * Fixes applied:
 *   - [FIX 1] Auth race condition: wait for token to be set before connecting
 *             (avoids "Authentication error" on app start)
 *   - [FIX 2] Server errors renamed 'error' → 'app:error' on backend.
 *             Frontend handles 'app:error' via listenersRef like any other event.
 *             The reserved 'error' event is now logged only for connectivity issues.
 *   - [FIX 3] Don't create a new socket if one is already pending (connecting).
 */

import { useEffect } from 'react'
import { AppState, AppStateStatus } from 'react-native'
import { useAuthStore } from '../store/authStore'
import { useRideStore } from '../store/rideStore'
import { API_URL } from '../constants/config'
import { io, Socket } from 'socket.io-client'

// ── Singleton — module-level (shared across all hook instances) ─────────────

let socketRef: Socket | null = null
let listenersRef: Map<string, Set<(payload: any) => void>> = new Map()

// Several screens mount useSocket(): only the last one to leave may disconnect
let activeHooks = 0

// A refused token is refreshed at most once a minute
const TOKEN_RETRY_MS = 60_000
let lastTokenRetry = 0

// ── Internal helpers ───────────────────────────────────────────────────────

function connect(setConnected: (v: boolean) => void) {
    // Don't create a duplicate socket if already connected OR connecting
    if (socketRef && (socketRef.connected || socketRef.active)) return
    socketRef?.disconnect()

    // Extract the base host (e.g. http://192.168.1.4:8080) from API_URL
    const baseUrl = API_URL.replace(/\/api$/, '')

    const socket = io(baseUrl, {
        // Read at every (re)connection: the access token changes while we run
        auth: (cb) => cb({ token: useAuthStore.getState().accessToken }),
        transports: ['websocket'],
        reconnectionDelayMax: 30_000,
        reconnectionAttempts: 10,
        timeout: 10_000,
    })
    socketRef = socket

    socketRef.on('connect', () => {
        console.log('[Socket.io] Connected to', baseUrl)
        setConnected(true)
    })

    // Route ALL incoming events to our listener map
    socketRef.onAny((event, ...args) => {
        const payload = args[0] || {}
        listenersRef.get(event)?.forEach(cb => cb(payload))
    })

    // [FIX 2] 'error' is reserved by Socket.io — log it but don't crash
    socketRef.on('error', (err: any) => {
        console.warn('[Socket.io] Transport error:', err?.message ?? err)
    })

    socketRef.on('connect_error', (err) => {
        // Only log — Socket.io will retry automatically
        console.warn(`[Socket.io] Connection Error: ${err.message}`)

        // Refused by the server (≠ network error): socket.io won't retry by
        // itself. Usually the token expired — a new one triggers a reconnection.
        if (!socket.active && Date.now() - lastTokenRetry > TOKEN_RETRY_MS) {
            lastTokenRetry = Date.now()
            require('../services/http').refreshAccessToken().catch(() => {})
        }
    })

    socketRef.on('disconnect', (reason) => {
        setConnected(false)
        console.log(`[Socket.io] Disconnected: ${reason}`)
    })
}

/** Close the shared connection (also called by the session store at logout) */
export function disconnectSocket() {
    socketRef?.disconnect()
    socketRef = null
    lastTokenRetry = 0
}

// ── Test-only escape hatch — reset singleton state between tests ────────────
// Only called in Jest — tree-shaken in production builds
export function __resetForTesting() {
    socketRef = null
    listenersRef = new Map()
    activeHooks = 0
    lastTokenRetry = 0
}

// ── Public API (used by child hooks) ───────────────────────────────────────

/** Emit an event directly into the Socket.IO pipeline */
export function socketSend(event: string, payload: object = {}) {
    if (socketRef?.connected) {
        socketRef.emit(event, payload)
    } else {
        console.warn(`[WS] Cannot send '${event}' — socket not connected`)
    }
}

/** Subscribe to a server-pushed event */
export function socketOn(event: string, cb: (payload: any) => void) {
    if (!listenersRef.has(event)) listenersRef.set(event, new Set())
    listenersRef.get(event)!.add(cb)
}

/** Unsubscribe from a server-pushed event */
export function socketOff(event: string, cb: (payload: any) => void) {
    listenersRef.get(event)?.delete(cb)
}

/** Check if socket is currently connected */
export function isSocketConnected(): boolean {
    return !!socketRef?.connected
}

// ── Hook (AppNavigator keeps it mounted; screens may mount it too) ──────────

export function useSocket() {
    const token = useAuthStore(s => s.accessToken)
    const isAuthenticated = useAuthStore(s => s.isAuthenticated)
    const setConnected = useRideStore(s => s.setSocketConnected)

    // A token alone is not enough: the session may still be locked or unverified
    const enabled = isAuthenticated && !!token

    useEffect(() => {
        if (!enabled) {
            disconnectSocket()
            return
        }

        activeHooks += 1

        // [FIX 1] Small delay to let the stores settle before the first connection
        const connectTimer = setTimeout(() => connect(setConnected), 300)

        // Heartbeat: refresh Redis presence TTL every 10s
        const heartbeatInterval = setInterval(() => {
            if (socketRef?.connected) {
                socketRef.emit('heartbeat', {})
            }
        }, 10_000)

        // Re-connect when app returns to foreground
        const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
            if (state === 'active') connect(setConnected)
        })

        return () => {
            clearTimeout(connectTimer)
            clearInterval(heartbeatInterval)
            sub.remove()
            activeHooks = Math.max(0, activeHooks - 1)
            if (activeHooks === 0) disconnectSocket()
        }
    }, [enabled, setConnected])

    // The token was renewed: revive a socket the server had refused
    useEffect(() => {
        if (enabled && socketRef) connect(setConnected)
    }, [token, enabled, setConnected])
}
