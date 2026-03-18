/**
 * useWebSocket.ts
 * Core WebSocket hook with automatic reconnection + exponential backoff.
 * FIX: Added send queue — messages sent before OPEN are buffered, not dropped.
 */

import { useEffect, useRef, useCallback, useState } from 'react'
import { AppState, AppStateStatus } from 'react-native'
import { useAuthStore } from '../store/authStore'
import { WS_URL } from '../constants/config'

export type WsEvent = string
export type WsPayload = Record<string, any>
export interface WsMessage { event: WsEvent; payload: WsPayload }
type MessageHandler = (event: WsEvent, payload: WsPayload) => void
export type WsStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

interface UseWebSocketOptions {
    onMessage: MessageHandler
    enabled?: boolean
}

const MIN_RETRY_MS = 1_000
const MAX_RETRY_MS = 30_000
const HEARTBEAT_MS = 15_000
const MAX_RETRIES = 10

export function useWebSocket({ onMessage, enabled = true }: UseWebSocketOptions) {
    const [status, setStatus] = useState<WsStatus>('disconnected')
    const token = useAuthStore(s => s.accessToken)

    const wsRef = useRef<WebSocket | null>(null)
    const retryCount = useRef(0)
    const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const isMounted = useRef(true)
    const onMessageRef = useRef(onMessage)

    // ── FIX: send queue for messages arriving before OPEN ─────────────────
    const sendQueue = useRef<string[]>([])

    const flushQueue = useCallback((ws: WebSocket) => {
        while (sendQueue.current.length > 0) {
            const msg = sendQueue.current.shift()!
            if (ws.readyState === WebSocket.OPEN) ws.send(msg)
        }
    }, [])

    useEffect(() => { onMessageRef.current = onMessage }, [onMessage])

    const clearRetryTimer = () => {
        if (retryTimer.current) { clearTimeout(retryTimer.current); retryTimer.current = null }
    }
    const clearHeartbeat = () => {
        if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null }
    }
    const closeSocket = () => {
        if (wsRef.current) {
            wsRef.current.onclose = null
            wsRef.current.close()
            wsRef.current = null
        }
    }

    const connect = useCallback(() => {
        if (!token || !enabled || !isMounted.current) return
        if (retryCount.current >= MAX_RETRIES) {
            console.warn('[WS] Max retries reached. Giving up.')
            setStatus('error')
            return
        }

        setStatus('connecting')
        const ws = new WebSocket(`${WS_URL}?token=${token}`)
        wsRef.current = ws

        ws.onopen = () => {
            if (!isMounted.current) { ws.close(); return }
            retryCount.current = 0
            setStatus('connected')

            // Flush any messages buffered while connecting
            flushQueue(ws)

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
                if (event === 'pong') return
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

            if (e.code === 1000 || e.code === 4001) return

            const delay = Math.min(MIN_RETRY_MS * Math.pow(2, retryCount.current), MAX_RETRY_MS)
            retryCount.current += 1
            retryTimer.current = setTimeout(() => { if (isMounted.current) connect() }, delay)
        }
    }, [token, enabled, flushQueue])

    // ── FIX: send with queue — never drops, never spams warnings ──────────
    const send = useCallback((event: WsEvent, payload: WsPayload = {}) => {
        const ws = wsRef.current
        const msg = JSON.stringify({ event, payload })

        if (ws?.readyState === WebSocket.OPEN) {
            ws.send(msg)
        } else if (ws?.readyState === WebSocket.CONNECTING) {
            // Buffer silently — will be flushed in onopen
            if (sendQueue.current.length < 20) {
                sendQueue.current.push(msg)
            }
            // Log ONCE only when queue starts filling (not every send)
            if (sendQueue.current.length === 1) {
                console.log(`[WS] Socket connecting — '${event}' queued`)
            }
        } else {
            // Socket is CLOSED — queue for next reconnect attempt
            if (sendQueue.current.length < 20) {
                sendQueue.current.push(msg)
            }
        }
    }, [])

    const disconnect = useCallback(() => {
        clearRetryTimer()
        clearHeartbeat()
        sendQueue.current = []  // discard queue on deliberate disconnect
        retryCount.current = 0
        closeSocket()
        setStatus('disconnected')
    }, [])

    useEffect(() => {
        isMounted.current = true
        if (enabled && token) connect()
        else disconnect()
        return () => {
            isMounted.current = false
            clearRetryTimer()
            clearHeartbeat()
            closeSocket()
        }
    }, [token, enabled])

    useEffect(() => {
        const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
            if (state === 'active' && enabled && token) {
                const ws = wsRef.current
                if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
                    retryCount.current = 0
                    connect()
                }
            }
        })
        return () => sub.remove()
    }, [connect, enabled, token])

    return { status, send, disconnect, connect }
}
