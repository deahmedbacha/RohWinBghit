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

// ── Internal helpers ───────────────────────────────────────────────────────

function connect(setConnected: (v: boolean) => void, token: string) {
    // Don't create a duplicate socket if already connected OR connecting
    if (socketRef && (socketRef.connected || socketRef.active)) return

    // Extract the base host (e.g. http://192.168.1.4:8080) from API_URL
    const baseUrl = API_URL.replace(/\/api$/, '')

    socketRef = io(baseUrl, {
        auth: { token },
        transports: ['websocket'],
        reconnectionDelayMax: 30_000,
        reconnectionAttempts: 10,
        timeout: 10_000,
    })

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
    })

    socketRef.on('disconnect', (reason) => {
        setConnected(false)
        console.log(`[Socket.io] Disconnected: ${reason}`)
    })
}

function disconnect() {
    socketRef?.disconnect()
    socketRef = null
}

// ── Test-only escape hatch — reset singleton state between tests ────────────
// Only called in Jest — tree-shaken in production builds
export function __resetForTesting() {
    socketRef = null
    listenersRef = new Map()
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

// ── Root hook (call exactly once in AppNavigator) ──────────────────────────

export function useSocket() {
    const token = useAuthStore(s => s.accessToken)
    const setConnected = useRideStore(s => s.setSocketConnected)

    useEffect(() => {
        // [FIX 1] No token yet (app boot) — disconnect any stale socket and wait
        if (!token) {
            disconnect()
            return
        }

        // [FIX 1] Small delay to let AsyncStorage hydrate before first connection.
        // This avoids the double "Authentication error" on cold start.
        const connectTimer = setTimeout(() => {
            connect(setConnected, token)
        }, 300)

        // Heartbeat: refresh Redis presence TTL every 10s
        const heartbeatInterval = setInterval(() => {
            if (socketRef?.connected) {
                socketRef.emit('heartbeat', {})
            }
        }, 10_000)

        // Re-connect when app returns to foreground
        const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
            if (state === 'active' && token) {
                if (!socketRef || !socketRef.connected) {
                    connect(setConnected, token)
                }
            }
        })

        return () => {
            clearTimeout(connectTimer)
            clearInterval(heartbeatInterval)
            sub.remove()
            disconnect()
        }
    }, [token, setConnected])
}
