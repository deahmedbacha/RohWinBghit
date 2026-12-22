/**
 * Public live trip tracking — /track/:token
 * No login: the unguessable token shared from the mobile app is the
 * credential. Shows the friend's trip route, the driver's live position
 * gliding along it, progress and ETA. Polls the public API every 3s.
 */
import React, { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { API_BASE_URL } from '../services/config'
import { resolveMediaUrl } from '../utils/media'

type TrackData = {
    expired?: boolean
    status: string
    fromCity: string
    toCity: string
    fromLat: number
    fromLng: number
    toLat: number
    toLng: number
    departureTime: string
    completedAt: string | null
    driver: { firstName: string; rating: number | null; avatarUrl: string | null }
    vehicle: { make: string; model: string; color: string } | null
    position: { lat: number; lng: number; heading: number; ts: number } | null
    stale: boolean
    progress: number | null
    etaSec: number | null
    remainingM: number | null
}

const fmtEta = (sec: number | null) => {
    if (sec === null || sec <= 0) return '—'
    const m = Math.ceil(sec / 60)
    return m > 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m} min`
}
const fmtKm = (m: number | null) => {
    if (m === null) return '—'
    return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`
}

// Map markers are built node by node: nothing received from the API is ever
// parsed as HTML.
const div = (className: string, ...children: (Node | string)[]) => {
    const el = document.createElement('div')
    el.className = className
    el.append(...children)
    return el
}

const carIcon = () => {
    const svg = (tag: string, attributes: Record<string, string>) => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
        Object.entries(attributes).forEach(([name, value]) => el.setAttribute(name, value))
        return el
    }
    const icon = svg('svg', { viewBox: '0 0 24 24', width: '18', height: '18', fill: 'none', stroke: 'white', 'stroke-width': '2', class: 'dark:stroke-gray-900' })
    icon.append(
        svg('path', { d: 'M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2' }),
        svg('circle', { cx: '7', cy: '17', r: '2' }),
        svg('circle', { cx: '17', cy: '17', r: '2' }),
        svg('path', { d: 'M9 17h6' }),
    )
    return icon
}

export default function TripTracking() {
    const { token } = useParams<{ token: string }>()
    const mapContainer = useRef<HTMLDivElement>(null)
    const map = useRef<maplibregl.Map | null>(null)
    const mapLoaded = useRef(false)
    const carMarker = useRef<maplibregl.Marker | null>(null)
    const carEl = useRef<HTMLDivElement | null>(null)
    const didFit = useRef(false)
    const triedFallback = useRef(false)
    const [mapReady, setMapReady] = useState(false)
    const [mapError, setMapError] = useState<string | null>(null)

    // Bulletproof basemap: plain OSM raster tiles, no external style JSON
    const fallbackStyle: any = {
        version: 8,
        sources: {
            osm: {
                type: 'raster',
                tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
                tileSize: 256,
                attribution: '© OpenStreetMap',
            },
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
    }

    // Live trip state (poll every 3s)
    const { data, isLoading, isError } = useQuery<TrackData>({
        queryKey: ['track', token],
        queryFn: async () => {
            const res = await axios.get(`${API_BASE_URL}/track/${encodeURIComponent(token!)}`)
            return res.data.data
        },
        enabled: !!token,
        refetchInterval: (query: any) => {
            const d = query?.state?.data
            if (!d || d.expired || d.status === 'completed' || d.status === 'cancelled') return false
            return 3000
        },
        retry: 1,
    })

    // Route geometry (one Mapbox Directions call per view)
    const { data: geometry } = useQuery({
        queryKey: ['track-route', token],
        queryFn: async () => {
            const res = await axios.get(`${API_BASE_URL}/rides/estimate`, {
                params: {
                    pickupLat: data!.fromLat, pickupLng: data!.fromLng,
                    dropoffLat: data!.toLat, dropoffLng: data!.toLng,
                },
            })
            return res.data?.geometry || res.data?.data?.geometry || null
        },
        enabled: !!data && Number.isFinite(data.fromLat) && Number.isFinite(data.toLat) && !data.expired,
        staleTime: Infinity,
    })

    // Init map
    useEffect(() => {
        if (map.current || !mapContainer.current) return
        const isDark = document.documentElement.classList.contains('dark')
        let m: maplibregl.Map
        try {
            m = new maplibregl.Map({
                container: mapContainer.current,
                style: isDark
                    ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
                    : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
                center: [3.0, 33.0],
                zoom: 4.5,
                attributionControl: false,
            })
        } catch (e: any) {
            // WebGL unavailable or init failure — surface it instead of a grey void
            console.error('[Track] map init failed:', e)
            setMapError(e?.message || 'Carte non supportée sur ce navigateur')
            return
        }
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
        m.on('load', () => {
            mapLoaded.current = true
            setMapReady(true)
            m.resize()
            setTimeout(() => m.resize(), 500) // iOS Safari viewport settle
        })
        m.on('error', (e: any) => {
            console.error('[Track] map error:', e?.error || e)
            // If the Carto style fails to load (blocked CDN, offline…), swap
            // to plain OSM raster tiles instead of showing a blank canvas
            if (!mapLoaded.current && !triedFallback.current) {
                triedFallback.current = true
                try { m.setStyle(fallbackStyle) } catch { /* ignore */ }
            }
        })
        map.current = m
        return () => { m.remove(); map.current = null; mapLoaded.current = false }
    }, [])

    // Draw route + endpoints
    useEffect(() => {
        const m = map.current
        if (!m || !mapReady || !data || data.expired) return

        // endpoint markers (idempotent: add once)
        if (!didFit.current) {
            const originEl = div('relative flex items-center justify-center',
                div('absolute w-6 h-6 rounded-full bg-green-500/30 animate-ping'),
                div('w-4 h-4 rounded-full bg-green-600 border-2 border-white shadow'))
            new maplibregl.Marker({ element: originEl }).setLngLat([data.fromLng, data.fromLat]).addTo(m)

            const destEl = div('w-7 h-7 rounded-full bg-white shadow-lg flex items-center justify-center text-sm text-green-700 material-symbols-outlined', 'flag')
            new maplibregl.Marker({ element: destEl }).setLngLat([data.toLng, data.toLat]).addTo(m)

            m.fitBounds(
                new maplibregl.LngLatBounds(
                    [Math.min(data.fromLng, data.toLng), Math.min(data.fromLat, data.toLat)],
                    [Math.max(data.fromLng, data.toLng), Math.max(data.fromLat, data.toLat)],
                ),
                { padding: { top: 80, bottom: 320, left: 60, right: 60 }, duration: 1200 },
            )
            didFit.current = true
        }

        try {
            if (geometry && !m.getSource('route')) {
                m.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry } })
                m.addLayer({
                    id: 'route-casing', type: 'line', source: 'route',
                    paint: { 'line-color': '#16a34a', 'line-opacity': 0.25, 'line-width': 10 },
                    layout: { 'line-join': 'round', 'line-cap': 'round' },
                })
                m.addLayer({
                    id: 'route-line', type: 'line', source: 'route',
                    paint: { 'line-color': '#16a34a', 'line-width': 4.5 },
                    layout: { 'line-join': 'round', 'line-cap': 'round' },
                })
            }
        } catch (e) {
            // style mid-swap — the next poll re-runs this effect
            console.warn('[Track] route layer deferred:', e)
        }
    }, [data, geometry, mapReady])

    // Car marker: glide between polls with a CSS transition
    useEffect(() => {
        const m = map.current
        if (!m || !mapReady || !data?.position || data.status === 'completed') return
        const { lat, lng, heading } = data.position
        const safeHeading = Number.isFinite(Number(heading)) ? Number(heading) : 0
        const rotation = `rotate(${safeHeading}deg)`

        if (!carMarker.current) {
            const car = div('w-9 h-9 rounded-full bg-gray-900 dark:bg-white shadow-xl flex items-center justify-center', carIcon())
            car.style.transform = rotation
            carEl.current = car

            const el = div('relative flex items-center justify-center',
                div(`absolute w-12 h-12 rounded-full ${data.stale ? 'bg-gray-400/20' : 'bg-green-500/20'} animate-pulse`), car)
            el.style.transition = 'transform 2.8s linear'
            carMarker.current = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(m)
        } else {
            carMarker.current.setLngLat([lng, lat])
            if (carEl.current) carEl.current.style.transform = rotation
        }
    }, [data?.position?.lat, data?.position?.lng, data?.position?.heading, mapReady, data?.status])

    // UI states
    const pct = Math.round(((data?.status === 'completed' ? 1 : data?.progress) ?? 0) * 100)
    const isCompleted = data?.status === 'completed'
    const isLive = data?.status === 'in_progress'
    const statusChip = data?.expired
        ? { label: 'Lien expiré', cls: 'bg-gray-100 text-gray-600' }
        : isCompleted
            ? { label: 'Bien arrivé', cls: 'bg-green-100 text-green-700' }
            : data?.stale
                ? { label: 'Signal perdu…', cls: 'bg-amber-100 text-amber-700' }
                : isLive && data?.position
                    ? { label: 'En route', cls: 'bg-green-100 text-green-700' }
                    : { label: 'En attente du GPS', cls: 'bg-blue-100 text-blue-700' }

    if (isError) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-6">
                <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-xl p-10 text-center max-w-md">
                    <div className="mb-4 text-gray-400"><span className="material-symbols-outlined text-5xl" aria-hidden="true">link_off</span></div>
                    <h1 className="text-xl font-bold text-gray-900 dark:text-white">Lien de suivi introuvable</h1>
                    <p className="text-gray-500 mt-2">Ce lien est invalide ou a été révoqué. Demandez à votre ami de vous renvoyer le lien depuis l'application RohWinBghit.</p>
                </div>
            </div>
        )
    }

    return (
        <div className="relative h-screen w-screen overflow-hidden bg-gray-100 dark:bg-gray-950">
            {/* Map */}
            <div ref={mapContainer} className="absolute inset-0 w-full h-full" />
            {mapError && (
                <div className="absolute inset-x-0 top-20 z-10 flex justify-center px-6">
                    <div className="bg-red-50 text-red-700 text-xs font-semibold rounded-xl px-4 py-2 shadow">
                        Carte indisponible : {mapError}
                    </div>
                </div>
            )}

            {/* Top brand bar */}
            <div className="absolute top-0 inset-x-0 z-10 flex items-center justify-between px-4 py-3 pointer-events-none">
                <div className="flex items-center gap-2 bg-white/90 dark:bg-gray-900/90 backdrop-blur rounded-2xl px-4 py-2 shadow-lg">
                    <span className="material-symbols-outlined text-xl text-brand-green" aria-hidden="true">directions_car</span>
                    <span className="font-extrabold text-gray-900 dark:text-white">RohWinBghit</span>
                </div>
                <div className="flex items-center gap-2 bg-white/90 dark:bg-gray-900/90 backdrop-blur rounded-2xl px-3 py-2 shadow-lg">
                    <span className={`inline-block w-2 h-2 rounded-full ${isLive && !data?.stale ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-200">SUIVI EN DIRECT</span>
                </div>
            </div>

            {/* Bottom sheet card */}
            <div className="absolute bottom-0 inset-x-0 z-10 p-4 sm:p-6 flex justify-center">
                <div className="w-full max-w-lg bg-white/95 dark:bg-gray-900/95 backdrop-blur rounded-3xl shadow-2xl p-6">
                    {isLoading || !data ? (
                        <div className="flex items-center justify-center py-8">
                            <div className="w-8 h-8 border-4 border-brand-green border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : data.expired ? (
                        <div className="text-center py-4">
                            <div className="mb-3 text-gray-400"><span className="material-symbols-outlined text-4xl" aria-hidden="true">hourglass_bottom</span></div>
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Ce lien a expiré</h2>
                            <p className="text-sm text-gray-500 mt-1">Le trajet est terminé ou a été annulé.</p>
                        </div>
                    ) : (
                        <>
                            {/* Driver header */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    {resolveMediaUrl(data.driver.avatarUrl) ? (
                                        <img
                                            src={resolveMediaUrl(data.driver.avatarUrl)}
                                            alt=""
                                            className="w-11 h-11 rounded-full object-cover ring-2 ring-green-500/40"
                                        />
                                    ) : (
                                        <div className="w-11 h-11 rounded-full bg-green-600 text-white flex items-center justify-center font-bold text-lg">
                                            {data.driver.firstName?.charAt(0) || '?'}
                                        </div>
                                    )}
                                    <div>
                                        <h2 className="font-bold text-gray-900 dark:text-white leading-tight">
                                            Trajet de {data.driver.firstName}
                                            {data.driver.rating ? <span className="ml-2 inline-flex items-center gap-0.5 text-amber-500 text-sm font-semibold"><span className="material-symbols-outlined text-base" aria-hidden="true">star</span>{data.driver.rating}</span> : null}
                                        </h2>
                                        {data.vehicle && (
                                            <p className="text-xs text-gray-500">{data.vehicle.make} {data.vehicle.model}{data.vehicle.color ? ` • ${data.vehicle.color}` : ''}</p>
                                        )}
                                    </div>
                                </div>
                                <span className={`text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap ${statusChip.cls}`}>
                                    {statusChip.label}
                                </span>
                            </div>

                            {/* Route */}
                            <div className="flex items-center gap-3 mt-5">
                                <div className="flex flex-col items-center">
                                    <span className="w-3 h-3 rounded-full bg-green-600" />
                                    <span className="w-px h-5 bg-gray-300 dark:bg-gray-700" />
                                    <span className="material-symbols-outlined text-base text-green-700" aria-hidden="true">flag</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-gray-900 dark:text-white truncate">{data.fromCity}</p>
                                    <p className="font-semibold text-gray-900 dark:text-white truncate mt-2">{data.toCity}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[11px] uppercase tracking-wide text-gray-400 font-bold">{isCompleted ? 'Arrivé' : 'ETA'}</p>
                                    <p className="font-extrabold text-gray-900 dark:text-white">{isCompleted ? <span className="material-symbols-outlined text-green-600" aria-hidden="true">check_circle</span> : fmtEta(data.etaSec)}</p>
                                    {!isCompleted && <p className="text-xs text-gray-500">{fmtKm(data.remainingM)} restants</p>}
                                </div>
                            </div>

                            {/* Progress bar with car riding it */}
                            <div className="mt-5">
                                <div className="relative h-2.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-visible">
                                    <div
                                        className={`h-full rounded-full transition-all duration-1000 ${isCompleted ? 'bg-green-500' : 'bg-gradient-to-r from-green-600 to-emerald-400'}`}
                                        style={{ width: `${pct}%` }}
                                    />
                                    {!isCompleted && pct > 0 && pct < 100 && (
                                        <span
                                            className="material-symbols-outlined absolute -top-2 text-xl text-green-700 transition-all duration-1000"
                                            aria-hidden="true"
                                            style={{ left: `calc(${Math.min(pct, 96)}% - 8px)` }}
                                        >directions_car</span>
                                    )}
                                </div>
                                <div className="flex justify-between mt-1.5 text-xs text-gray-400 font-medium">
                                    <span>{pct}%</span>
                                    <span>{isCompleted ? 'Destination atteinte' : data.stale ? 'Position en cours d\'actualisation…' : 'Mise à jour en direct'}</span>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                                <p className="text-[11px] text-gray-400">Suivi sécurisé par RohWinBghit — روح وين بغيت</p>
                                <a
                                    href="/"
                                    className="text-xs font-bold text-white bg-brand-green hover:bg-green-700 px-3 py-1.5 rounded-xl transition-colors"
                                >
                                    Télécharger l'app
                                </a>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}
