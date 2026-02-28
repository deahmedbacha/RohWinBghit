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
import { WS_URL } from '../constants/config'

// ── Config ─────────────────────────────────────────────────────────────────

const HEARTBEAT_MS = 15_000
const RECONNECT_BASE = 1_000    // 1s
const RECONNECT_MAX = 30_000   // 30s cap
const RECONNECT_LIMIT = 10       // give up after this many consecutive failures

// ── Singleton — module-level (shared across all hook instances) ─────────────

let socketRef: WebSocket | null = null
let listenersRef: Map<string, Set<(payload: any) => void>> = new Map()
let heartbeatTimer: ReturnType<typeof setInterval> | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let reconnectAttempts: number = 0
let intentionalClose: boolean = false
let pendingQueue: string[] = []   // messages buffered while socket is CONNECTING

// ── Internal helpers ───────────────────────────────────────────────────────

function dispatch(event: string, payload: any) {
    listenersRef.get(event)?.forEach(cb => cb(payload))
}

function clearTimers() {
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null }
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }
}

function connect(setConnected: (v: boolean) => void, token: string) {
    if (socketRef?.readyState === WebSocket.OPEN ||
        socketRef?.readyState === WebSocket.CONNECTING) return

    intentionalClose = false
    const ws = new WebSocket(`${WS_URL}?token=${token}`)
    socketRef = ws

    ws.onopen = () => {
        console.log('[WS] Connected to', WS_URL)
        reconnectAttempts = 0
        setConnected(true)

        // Flush any messages that were queued while connecting
        if (pendingQueue.length > 0) {
            pendingQueue.forEach(msg => ws.send(msg))
            pendingQueue = []
        }

        // Heartbeat — keeps connection alive + refreshes Redis driver TTL
        clearTimers()
        heartbeatTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ event: 'ping', payload: {} }))
            }
        }, HEARTBEAT_MS)
    }

    ws.onmessage = (e) => {
        try {
            const { event, payload } = JSON.parse(e.data)
            if (event === 'pong') return   // heartbeat ack
            dispatch(event, payload ?? {})
        } catch {
            console.warn('[WS] Unparseable message:', e.data)
        }
    }

    ws.onerror = (e) => {
        console.warn('[WS] Error:', (e as any).message ?? e)
    }

    ws.onclose = (e) => {
        clearTimers()
        setConnected(false)
        socketRef = null

        // No retry on deliberate close or auth rejection
        if (intentionalClose || e.code === 1000 || e.code === 4001) {
            console.log(`[WS] Clean close (code=${e.code})`)
            return
        }

        if (reconnectAttempts >= RECONNECT_LIMIT) {
            console.warn('[WS] Reconnect limit reached — stopping')
            return
        }

        const delay = Math.min(
            RECONNECT_BASE * Math.pow(2, reconnectAttempts),
            RECONNECT_MAX
        )
        reconnectAttempts++
        console.log(`[WS] Reconnecting in ${delay}ms (attempt ${reconnectAttempts})`)
        reconnectTimer = setTimeout(() => {
            const t = useAuthStore.getState().accessToken
            if (t) connect(setConnected, t)
        }, delay)
    }
}

function disconnect() {
    intentionalClose = true
    clearTimers()
    pendingQueue = []   // discard buffered messages on deliberate close
    socketRef?.close(1000, 'App unmounted')
    socketRef = null
}

// ── Public API (used by child hooks) ───────────────────────────────────────

/** Send a typed JSON event to the server.
 *  If the socket is CONNECTING, the message is queued and sent once open.
 *  If the socket is CLOSED or null, the message is dropped with a warning.
 */
export function socketSend(event: string, payload: object = {}) {
    const msg = JSON.stringify({ event, payload })
    if (socketRef?.readyState === WebSocket.OPEN) {
        socketRef.send(msg)
    } else if (socketRef?.readyState === WebSocket.CONNECTING) {
        // Buffer — will be flushed in ws.onopen
        pendingQueue.push(msg)
        console.log(`[WS] Queued '${event}' (connecting...)`)
    } else {
        console.warn(`[WS] Cannot send '${event}' — socket not ready`)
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

// ── Root hook (call exactly once in AppNavigator) ──────────────────────────

export function useSocket() {
    const token = useAuthStore(s => s.accessToken)
    const setConnected = useRideStore(s => s.setSocketConnected)

    useEffect(() => {
        if (!token) { disconnect(); return }

        connect(setConnected, token)

        // Reconnect when app returns to foreground
        const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
            if (state === 'active' && token) {
                if (!socketRef ||
                    socketRef.readyState === WebSocket.CLOSED ||
                    socketRef.readyState === WebSocket.CLOSING) {
                    reconnectAttempts = 0
                    connect(setConnected, token)
                }
            }
            // Keep socket alive in background so driver gets offers
        })

        return () => {
            sub.remove()
            disconnect()
        }
    }, [token, setConnected])   // reconnect when token refreshes
}
