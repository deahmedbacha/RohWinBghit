/**
 * useSocket.ts
 * Singleton WebSocket connection — one socket for the entire app lifetime.
 *
 * Module-level refs (outside React) ensure a single connection is shared
 * across all hooks. No duplicate connections.
 *
 * Features:
 *   - JWT auth via ?token= query param (reads from useAuthStore)
 *   - Exponential back-off reconnect: 1s → 30s cap, 10 attempt limit
 *   - 15s heartbeat ping — keeps connection alive + refreshes Redis driver TTL
 *   - AppState listener — reconnects when app returns to foreground
 *   - Event emitter pattern (socketOn/socketOff) for clean hook subscriptions
 *
 * Call once at AppNavigator root:
 *   useSocket()    // sets up the singleton connection
 *
 * In any child hook:
 *   socketSend('ride:request', { ... })
 *   socketOn('ride:matched', handler)
 *   socketOff('ride:matched', handler)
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
    if (socketRef && socketRef.connected) return

    // Extract the base host (e.g. http://localhost:8080) from API_URL
    const baseUrl = API_URL.replace(/\/api$/, '')

    socketRef = io(baseUrl, {
        auth: { token },
        transports: ['websocket'],
        reconnectionDelayMax: 30000,
    })

    socketRef.on('connect', () => {
        console.log('[Socket.io] Connected to', baseUrl)
        setConnected(true)
    })

    // Listen to ALL incoming events via wildcard onAny
    socketRef.onAny((event, ...args) => {
        const payload = args[0] || {}
        listenersRef.get(event)?.forEach(cb => cb(payload))
    })

    socketRef.on('connect_error', (err) => {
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

// ── Public API (used by child hooks) ───────────────────────────────────────

/** Emit an event directly into the Socket.IO pipeline */
export function socketSend(event: string, payload: object = {}) {
    if (socketRef?.connected) {
        // Socket.io standard emit
        socketRef.emit(event, payload)
    } else {
        console.warn(`[WS] Cannot send '${event}' — socket not ready/connected`)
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
        if (!token) { disconnect(); return }

        connect(setConnected, token)

        // Heartbeat: refresh Redis presence TTL every 10s
        const heartbeatInterval = setInterval(() => {
            if (socketRef?.connected) {
                socketRef.emit('heartbeat', {});
            }
        }, 10_000);

        // Force reconnect logic natively supported by IO, but we patch AppState bounds
        const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
            if (state === 'active' && token) {
                if (!socketRef || !socketRef.connected) {
                    connect(setConnected, token)
                }
            }
        })

        return () => {
            clearInterval(heartbeatInterval)
            sub.remove()
            disconnect()
        }
    }, [token, setConnected])
}
