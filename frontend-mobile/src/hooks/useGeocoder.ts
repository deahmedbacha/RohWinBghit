/**
 * useGeocoder.ts
 * Mapbox Search Box API — session-based geocoding, Algeria-scoped.
 * Docs: https://docs.mapbox.com/api/search/search-box/
 *
 * Session billing explained:
 *   One UUID covers all suggest + retrieve calls until result is picked
 *   or 60s of inactivity. Token rotates after every retrieve() call.
 *   This keeps billing at "one session per search", not "one per keystroke".
 *
 * Exports:
 *   suggest(query)    — debounced 300ms, populates suggestions[]
 *   retrieve(item)    — resolves mapboxId → { lat, lng, fullAddress }
 *   reverse(lat, lng) — GPS coords → human-readable address label
 *   clearSuggestions  — collapses the dropdown without selecting
 */

import { useState, useCallback, useRef } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────

export interface GeoSuggestion {
    mapboxId: string     // opaque ID — passed to retrieve()
    name: string     // short place name, e.g. "Didouche Mourad"
    fullAddress: string     // full formatted address
}

export interface GeoResult {
    name: string
    fullAddress: string
    lat: number
    lng: number
}

// ── Config ─────────────────────────────────────────────────────────────────

const TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? ''
const COUNTRY = 'DZ'              // Algeria only
const LANGUAGE = 'fr'
const LIMIT = '5'
const BBOX = '-8.6,18.9,12.0,37.1'   // Algeria bounding box [W,S,E,N]

const BASE = 'https://api.mapbox.com/search/searchbox/v1'

// ── UUID (no external dep) ─────────────────────────────────────────────────

function uuid4(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
    })
}

// ── Hook ───────────────────────────────────────────────────────────────────

export function useGeocoder() {
    const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([])
    const [loading, setLoading] = useState(false)
    const [reverseLoading, setReverseLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const sessionToken = useRef(uuid4())
    const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const abortCtrl = useRef<AbortController | null>(null)

    const rotateSession = useCallback(() => {
        sessionToken.current = uuid4()
    }, [])

    // ── suggest ───────────────────────────────────────────────────────────
    // Debounced 300ms. Aborts stale requests.
    const suggest = useCallback((query: string) => {
        if (debounceTimer.current) clearTimeout(debounceTimer.current)

        if (!query || query.trim().length < 2) {
            setSuggestions([])
            return
        }

        debounceTimer.current = setTimeout(async () => {
            abortCtrl.current?.abort()
            abortCtrl.current = new AbortController()
            setLoading(true)
            setError(null)

            try {
                const params = new URLSearchParams({
                    q: query.trim(),
                    access_token: TOKEN,
                    session_token: sessionToken.current,
                    country: COUNTRY,
                    language: LANGUAGE,
                    limit: LIMIT,
                    bbox: BBOX,
                    types: 'place,neighborhood,street,address,poi',
                })

                const res = await fetch(`${BASE}/suggest?${params}`, {
                    signal: abortCtrl.current.signal,
                })
                if (!res.ok) throw new Error(`Suggest HTTP ${res.status}`)
                const data = await res.json()

                setSuggestions(
                    (data.suggestions ?? []).map((s: any) => ({
                        mapboxId: s.mapbox_id,
                        name: s.name ?? s.place_formatted ?? '',
                        fullAddress: s.place_formatted ?? s.name ?? '',
                    }))
                )
            } catch (e: any) {
                if (e.name === 'AbortError') return
                console.warn('[useGeocoder] suggest:', e.message)
                setError('Recherche indisponible. Vérifiez votre connexion.')
                setSuggestions([])
            } finally {
                setLoading(false)
            }
        }, 300)
    }, [])

    // ── retrieve ──────────────────────────────────────────────────────────
    // Resolves a suggestion's mapboxId → exact { lat, lng }.
    // Rotates session token after success.
    const retrieve = useCallback(async (s: GeoSuggestion): Promise<GeoResult | null> => {
        setLoading(true)
        setError(null)
        try {
            const params = new URLSearchParams({
                access_token: TOKEN,
                session_token: sessionToken.current,
            })
            const res = await fetch(
                `${BASE}/retrieve/${encodeURIComponent(s.mapboxId)}?${params}`
            )
            if (!res.ok) throw new Error(`Retrieve HTTP ${res.status}`)
            const data = await res.json()

            const feature = data.features?.[0]
            if (!feature) throw new Error('No feature in retrieve response')

            const [lng, lat] = feature.geometry.coordinates as [number, number]
            const props = feature.properties

            setSuggestions([])
            rotateSession()   // new billing session for next search

            return {
                name: props.name ?? s.name,
                fullAddress: props.full_address ?? props.place_formatted ?? s.fullAddress,
                lat,
                lng,
            }
        } catch (e: any) {
            console.warn('[useGeocoder] retrieve:', e.message)
            setError('Impossible de récupérer ce lieu. Réessayez.')
            return null
        } finally {
            setLoading(false)
        }
    }, [rotateSession])

    // ── reverse ───────────────────────────────────────────────────────────
    // GPS coords → human-readable address. Used to label pickup on mount.
    // Silent fail — cosmetic field, not blocking.
    const reverse = useCallback(async (lat: number, lng: number): Promise<GeoResult | null> => {
        setReverseLoading(true)
        try {
            const params = new URLSearchParams({
                longitude: String(lng),
                latitude: String(lat),
                access_token: TOKEN,
                language: LANGUAGE,
                country: COUNTRY,
                limit: '1',
                types: 'address,street,neighborhood,place',
            })
            const res = await fetch(`${BASE}/reverse?${params}`)
            if (!res.ok) throw new Error(`Reverse HTTP ${res.status}`)
            const data = await res.json()

            const feature = data.features?.[0]
            if (!feature) return null

            const props = feature.properties
            return {
                name: props.name ?? 'Position actuelle',
                fullAddress: props.full_address ?? props.place_formatted ?? 'Position actuelle',
                lat,
                lng,
            }
        } catch (e: any) {
            console.warn('[useGeocoder] reverse:', e.message)
            return null  // silent — label is cosmetic
        } finally {
            setReverseLoading(false)
        }
    }, [])

    const clearSuggestions = useCallback(() => setSuggestions([]), [])

    return {
        suggestions, loading, reverseLoading, error,
        suggest, retrieve, reverse, clearSuggestions,
    }
}
