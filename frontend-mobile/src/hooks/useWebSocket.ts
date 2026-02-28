/**
 * useWebSocket.ts
 * Core WebSocket hook with automatic reconnection + exponential backoff.
 *
 * Uses React Native's built-in WebSocket API (no extra dependencies).
 * The server expects JSON messages: { event: string, payload: object }
 *
 * Features:
 *   - JWT auth via query param on connect
 *   - Exponential backoff: 1s → 2s → 4s → ... max 30s
 *   - Heartbeat (ping/pong) every 15s to detect dead connections
 *   - Typed event emitter via onMessage callback
 *   - Cleans up on unmount / token change
 */

import { useEffect, useRef, useCallback, useState } from 'react'
import { AppState, AppStateStatus } from 'react-native'
import { useAuthStore } from '../store/authStore'
import { WS_URL } from '../constants/config'

// ── Types ──────────────────────────────────────────────────────────────────

export type WsEvent = string
export type WsPayload = Record<string, any>

export interface WsMessage {
    event: WsEvent
    payload: WsPayload
}

type MessageHandler = (event: WsEvent, payload: WsPayload) => void

export type WsStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

interface UseWebSocketOptions {
    /** Called every time a message arrives. Stable reference recommended (useCallback). */
    onMessage: MessageHandler
    /** If false, the socket will not connect. Useful for role gating. Default: true */
    enabled?: boolean
}

// ── Constants ──────────────────────────────────────────────────────────────

const MIN_RETRY_MS = 1_000
const MAX_RETRY_MS = 30_000
const HEARTBEAT_MS = 15_000
const MAX_RETRIES = 10     // give up completely after 10 consecutive failures

// ── Hook ───────────────────────────────────────────────────────────────────

export function useWebSocket({ onMessage, enabled = true }: UseWebSocketOptions) {
    const [status, setStatus] = useState<WsStatus>('disconnected')
    const token = useAuthStore(s => s.accessToken)

    const wsRef = useRef<WebSocket | null>(null)
    const retryCount = useRef(0)
    const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const isMounted = useRef(true)
    const onMessageRef = useRef(onMessage)

    // Keep onMessage ref up-to-date without reconnecting
    useEffect(() => { onMessageRef.current = onMessage }, [onMessage])

    // ── Cleanup helpers ────────────────────────────────────────────────────

    const clearRetryTimer = () => {
        if (retryTimer.current) { clearTimeout(retryTimer.current); retryTimer.current = null }
    }
    const clearHeartbeat = () => {
        if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null }
    }
    const closeSocket = () => {
        if (wsRef.current) {
            wsRef.current.onclose = null  // prevent retrigger of onclose
            wsRef.current.close()
            wsRef.current = null
        }
    }

    // ── Connect ────────────────────────────────────────────────────────────

    const connect = useCallback(() => {
        if (!token || !enabled || !isMounted.current) return
        if (retryCount.current >= MAX_RETRIES) {
            console.warn('[WS] Max retries reached. Giving up.')
            setStatus('error')
            return
        }

        setStatus('connecting')
        const url = `${WS_URL}?token=${token}`
        const ws = new WebSocket(url)
        wsRef.current = ws

        ws.onopen = () => {
            if (!isMounted.current) { ws.close(); return }
            console.log('[WS] Connected')
            retryCount.current = 0
            setStatus('connected')

            // Start heartbeat ping every 15s
            clearHeartbeat()
            heartbeatRef.current = setInterval(() => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({ event: 'ping', payload: {} }))
                }
            }, HEARTBEAT_MS)
        }

        ws.onmessage = (e) => {
            try {
                const { event, payload } = JSON.parse(e.data)
                if (event === 'pong') return  // heartbeat ack — discard
                onMessageRef.current(event, payload ?? {})
            } catch {
                console.warn('[WS] Invalid message:', e.data)
            }
        }

        ws.onerror = (e) => {
            console.warn('[WS] Error:', (e as any).message ?? 'unknown')
        }

        ws.onclose = (e) => {
            if (!isMounted.current) return
            clearHeartbeat()
            wsRef.current = null
            setStatus('disconnected')

            // Don't retry on deliberate close (code 1000) or auth failure (4001)
            if (e.code === 1000 || e.code === 4001) {
                console.log(`[WS] Clean close (code=${e.code}). Not retrying.`)
                return
            }

            const delay = Math.min(MIN_RETRY_MS * Math.pow(2, retryCount.current), MAX_RETRY_MS)
            retryCount.current += 1
            console.log(`[WS] Reconnecting in ${delay}ms (attempt ${retryCount.current})`)
            retryTimer.current = setTimeout(() => { if (isMounted.current) connect() }, delay)
        }
    }, [token, enabled])

    // ── Send ───────────────────────────────────────────────────────────────

    const send = useCallback((event: WsEvent, payload: WsPayload = {}) => {
        const ws = wsRef.current
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            console.warn(`[WS] Cannot send '${event}' — not connected`)
            return
        }
        ws.send(JSON.stringify({ event, payload }))
    }, [])

    // ── Disconnect ─────────────────────────────────────────────────────────

    const disconnect = useCallback(() => {
        clearRetryTimer()
        clearHeartbeat()
        retryCount.current = 0
        closeSocket()
        setStatus('disconnected')
    }, [])

    // ── Lifecycle: token/enabled changes ───────────────────────────────────

    useEffect(() => {
        isMounted.current = true
        if (enabled && token) {
            connect()
        } else {
            disconnect()
        }
        return () => {
            isMounted.current = false
            clearRetryTimer()
            clearHeartbeat()
            closeSocket()
        }
    }, [token, enabled])   // reconnect on token change (refresh)

    // ── Reconnect on app foreground ────────────────────────────────────────

    useEffect(() => {
        const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
            if (state === 'active' && enabled && token) {
                const ws = wsRef.current
                if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
                    retryCount.current = 0  // reset counter for foreground reconnect
                    connect()
                }
            }
        })
        return () => sub.remove()
    }, [connect, enabled, token])

    return { status, send, disconnect, connect }
}
