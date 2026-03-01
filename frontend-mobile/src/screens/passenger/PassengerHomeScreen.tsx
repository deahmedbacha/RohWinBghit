/**
 * PassengerHomeScreen.tsx
 * Full passenger ride flow — Mapbox map + sliding panel.
 *
 * Flow:
 *   Idle (inputs + estimate card)
 *   → Searching (pulsing overlay)
 *   → Matched/In-progress (DriverCard + live map tracking)
 *   → Completed (fare receipt → auto-show RatingModal after 800ms)
 *   → Cancelled (reason + retry button)
 *
 * Prerequisites:
 *   EXPO_PUBLIC_MAPBOX_TOKEN=pk.xxx in frontend-mobile/.env
 *   Replace onEndEditing stub with Mapbox Search geocoder in production.
 */

import React, { useState, useRef, useCallback, useEffect } from 'react'
import {
    View, Text, StyleSheet, TouchableOpacity,
    Animated, ActivityIndicator, KeyboardAvoidingView,
    Platform, StatusBar, Alert,
} from 'react-native'
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Location from 'expo-location'
import { Map as MapIcon } from 'lucide-react-native'

import { usePassengerRide } from '../../hooks/usePassengerRide'
import { useAuthStore } from '../../store/authStore'
import RatingModal from '../../components/common/RatingModal'
import LocationSearchInput from '../../components/common/LocationSearchInput'
import http from '../../services/http'



// ── Palette ────────────────────────────────────────────────────────────────

const C = {
    bg: '#0F1923',
    card: '#1A2733',
    border: '#243447',
    green: '#2ECC71',
    red: '#E74C3C',
    orange: '#E67E22',
    blue: '#2E86AB',
    text: '#FFFFFF',
    sub: '#8899AA',
    dim: '#4A6070',
    surge: '#F39C12',
    mapBg: '#1A2A3A',
}

const ALGIERS = [3.0865, 36.7372]  // [lng, lat]

const fmtEta = (sec: number) => sec < 60 ? `${sec}s` : `${Math.round(sec / 60)} min`
const fmtDist = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`

// ── Types ──────────────────────────────────────────────────────────────────

interface FareEstimate {
    finalFareDa: number
    surgeMultiplier: number
    isSurge: boolean
    distanceM: number
    durationS: number
    geometry: any
    breakdown: { baseFareDa: number; distanceFareDa: number; timeFareDa: number }
}

// ── FareEstimateCard ───────────────────────────────────────────────────────

function FareEstimateCard({
    estimate, onBook, onCancel, loading,
}: {
    estimate: FareEstimate
    onBook: () => void
    onCancel: () => void
    loading: boolean
}) {
    return (
        <View style={fe.card}>
            <View style={fe.topRow}>
                <View>
                    <Text style={fe.fareLabel}>Tarif estimé</Text>
                    <View style={fe.fareRow}>
                        <Text style={fe.fare}>{Math.round(estimate.finalFareDa)} DA</Text>
                        {estimate.isSurge && (
                            <View style={fe.surgeBadge}>
                                <Text style={fe.surgeText}>×{estimate.surgeMultiplier.toFixed(1)}</Text>
                            </View>
                        )}
                    </View>
                </View>
                <View style={fe.metaCol}>
                    <Text style={fe.meta}>{fmtDist(estimate.distanceM)}</Text>
                    <Text style={fe.meta}>~{fmtEta(estimate.durationS)}</Text>
                </View>
            </View>

            <View style={fe.breakdown}>
                <Text style={fe.bdItem}>Base: {estimate.breakdown.baseFareDa} DA</Text>
                <Text style={fe.bdItem}>Distance: {Math.round(estimate.breakdown.distanceFareDa)} DA</Text>
                <Text style={fe.bdItem}>Temps: {Math.round(estimate.breakdown.timeFareDa)} DA</Text>
            </View>

            <View style={fe.btnRow}>
                <TouchableOpacity style={fe.cancelBtn} onPress={onCancel} disabled={loading}>
                    <Text style={fe.cancelText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={fe.bookBtn} onPress={onBook} disabled={loading}>
                    {loading
                        ? <ActivityIndicator color="#fff" />
                        : <Text style={fe.bookText}>Commander</Text>
                    }
                </TouchableOpacity>
            </View>
        </View>
    )
}

const fe = StyleSheet.create({
    card: { backgroundColor: C.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: C.border },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
    fareLabel: { color: C.sub, fontSize: 12, marginBottom: 2 },
    fareRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    fare: { color: C.green, fontSize: 34, fontWeight: '800' },
    surgeBadge: { backgroundColor: C.surge, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
    surgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
    metaCol: { alignItems: 'flex-end', gap: 4 },
    meta: { color: C.sub, fontSize: 14 },
    breakdown: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
    bdItem: { color: C.dim, fontSize: 12 },
    btnRow: { flexDirection: 'row', gap: 10 },
    cancelBtn: { flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
    cancelText: { color: C.sub, fontSize: 15, fontWeight: '600' },
    bookBtn: { flex: 2, backgroundColor: C.green, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
    bookText: { color: '#fff', fontSize: 15, fontWeight: '700' },
})

// ── DriverCard ─────────────────────────────────────────────────────────────

function DriverCard({ onCancel }: { onCancel: () => void }) {
    const { driver, driverLoc, rideStatus, canCancel } = usePassengerRide()
    if (!driver) return null

    const statusText: Record<string, string> = {
        matched: `En route · ${driverLoc ? fmtEta(driverLoc.eta) : '...'}`,
        driver_arriving: 'Votre chauffeur est arrivé ! 📍',
        in_progress: 'Course en cours...',
    }

    return (
        <View style={dc.card}>
            <View style={dc.row}>
                <View style={dc.avatar}>
                    <Text style={dc.avatarText}>
                        {driver.firstName?.[0]}{driver.lastName?.[0]}
                    </Text>
                </View>
                <View style={dc.info}>
                    <Text style={dc.name}>{driver.firstName} {driver.lastName}</Text>
                    <Text style={dc.vehicle}>
                        {driver.vehicle.color} {driver.vehicle.make} {driver.vehicle.model} · {driver.vehicle.plateNumber}
                    </Text>
                    <Text style={dc.rating}>⭐ {driver.rating.toFixed(1)}</Text>
                </View>
                <View style={dc.etaBox}>
                    <Text style={dc.etaVal}>{driverLoc ? fmtEta(driverLoc.eta) : '—'}</Text>
                    <Text style={dc.etaLabel}>ETA</Text>
                </View>
            </View>

            <Text style={dc.status}>{statusText[rideStatus] ?? ''}</Text>

            {canCancel && (
                <TouchableOpacity style={dc.cancelBtn} onPress={onCancel}>
                    <Text style={dc.cancelText}>Annuler la course</Text>
                </TouchableOpacity>
            )}
        </View>
    )
}

const dc = StyleSheet.create({
    card: { backgroundColor: C.card, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: C.border },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
    avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
    avatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
    info: { flex: 1 },
    name: { color: C.text, fontSize: 16, fontWeight: '700' },
    vehicle: { color: C.sub, fontSize: 13, marginTop: 2 },
    rating: { color: C.sub, fontSize: 13, marginTop: 2 },
    etaBox: { alignItems: 'center' },
    etaVal: { color: C.green, fontSize: 22, fontWeight: '800' },
    etaLabel: { color: C.sub, fontSize: 11 },
    status: { color: C.orange, fontSize: 14, fontWeight: '600', marginBottom: 10 },
    cancelBtn: { borderWidth: 1, borderColor: C.red, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
    cancelText: { color: C.red, fontSize: 14, fontWeight: '600' },
})

// ── SearchingOverlay ───────────────────────────────────────────────────────

function SearchingOverlay({ estimatedFare, onCancel }: {
    estimatedFare: number | null
    onCancel: () => void
}) {
    const pulse = useRef(new Animated.Value(1)).current
    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1.15, duration: 800, useNativeDriver: true }),
                Animated.timing(pulse, { toValue: 1.0, duration: 800, useNativeDriver: true }),
            ])
        ).start()
    }, [])

    return (
        <View style={so.card}>
            <Animated.Text style={[so.icon, { transform: [{ scale: pulse }] }]}>🔍</Animated.Text>
            <Text style={so.title}>Recherche d'un chauffeur...</Text>
            {estimatedFare != null && (
                <Text style={so.fare}>Tarif estimé: {Math.round(estimatedFare)} DA</Text>
            )}
            <TouchableOpacity style={so.cancelBtn} onPress={onCancel}>
                <Text style={so.cancelText}>Annuler</Text>
            </TouchableOpacity>
        </View>
    )
}

const so = StyleSheet.create({
    card: { backgroundColor: C.card, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: C.border, alignItems: 'center' },
    icon: { fontSize: 48, marginBottom: 12 },
    title: { color: C.text, fontSize: 18, fontWeight: '700', marginBottom: 6 },
    fare: { color: C.sub, fontSize: 14, marginBottom: 20 },
    cancelBtn: { borderWidth: 1, borderColor: C.red, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 24 },
    cancelText: { color: C.red, fontSize: 14, fontWeight: '600' },
})

// ── Main Screen ────────────────────────────────────────────────────────────

export default function PassengerHomeScreen() {
    const insets = useSafeAreaInsets()
    const user = useAuthStore(s => s.user)

    const {
        rideStatus, isSearching, isMatched, isInProgress,
        isCompleted, isCancelled, estimatedFare,
        driver, driverLoc, completedRide, cancelReason, canCancel,
        requestRide, cancelRide, resetRide,
    } = usePassengerRide()

    // ── Location state ─────────────────────────────────────────────────────
    const [pickupAddr, setPickupAddr] = useState('')
    const [dropoffAddr, setDropoffAddr] = useState('')
    const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null)
    const [dropoffCoords, setDropoffCoords] = useState<{ lat: number; lng: number } | null>(null)
    const [routeGeometry, setRouteGeometry] = useState<any>(null)
    const [mapCenter, setMapCenter] = useState<[number, number]>([3.0865, 36.7372])
    const cameraRef = useRef<MapboxCameraRef>(null)

    // ── Estimate state ─────────────────────────────────────────────────────
    const [estimate, setEstimate] = useState<FareEstimate | null>(null)
    const [estimateLoading, setEstimateLoading] = useState(false)
    const [estimateError, setEstimateError] = useState<string | null>(null)
    const [bookingLoading, setBookingLoading] = useState(false)

    // ── Rating modal ───────────────────────────────────────────────────────
    const [showRating, setShowRating] = useState(false)

    // Get user location on mount
    useEffect(() => {
        ; (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync()
            if (status !== 'granted') return
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
            const coords: [number, number] = [loc.coords.longitude, loc.coords.latitude]
            setMapCenter(coords)
            setPickupCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude })
        })()
    }, [])

    // Show RatingModal 800ms after completion
    useEffect(() => {
        if (isCompleted && completedRide) {
            const t = setTimeout(() => setShowRating(true), 800)
            return () => clearTimeout(t)
        }
    }, [isCompleted, completedRide])

    // Follow driver location with camera
    useEffect(() => {
        if (driverLoc && cameraRef.current) {
            cameraRef.current.setCamera({
                centerCoordinate: [driverLoc.lng, driverLoc.lat],
                zoomLevel: 15,
                animationDuration: 1000,
            })
        }
    }, [driverLoc])

    // ── Fetch estimate ─────────────────────────────────────────────────────

    const fetchEstimate = useCallback(async () => {
        if (!pickupCoords || !dropoffCoords) return
        setEstimateLoading(true)
        setEstimateError(null)
        setEstimate(null)
        try {
            const res = await http.get('/rides/estimate', {
                params: {
                    pickupLat: pickupCoords.lat,
                    pickupLng: pickupCoords.lng,
                    dropoffLat: dropoffCoords.lat,
                    dropoffLng: dropoffCoords.lng,
                    wilayaCode: 16,
                },
            })
            const d = res.data?.data ?? res.data
            setEstimate({
                finalFareDa: d.finalFareDa,
                surgeMultiplier: d.surgeMultiplier,
                isSurge: d.isSurge,
                distanceM: d.distanceM,
                durationS: d.durationS,
                geometry: d.geometry,
                breakdown: d.breakdown,
            })
            if (d.geometry && pickupCoords && dropoffCoords) {
                setRouteGeometry({
                    ...d.geometry,
                    coordinates: [
                        [pickupCoords.lng, pickupCoords.lat],
                        ...d.geometry.coordinates,
                        [dropoffCoords.lng, dropoffCoords.lat]
                    ]
                })
            }
        } catch {
            setEstimateError('Impossible de calculer le tarif. Réessayez.')
        } finally {
            setEstimateLoading(false)
        }
    }, [pickupCoords, dropoffCoords])

    useEffect(() => {
        if (pickupCoords && dropoffCoords) fetchEstimate()
    }, [pickupCoords, dropoffCoords])

    // ── Actions ────────────────────────────────────────────────────────────

    const handleBook = useCallback(async () => {
        if (!pickupCoords || !dropoffCoords) return
        setBookingLoading(true)
        requestRide({
            pickupLat: pickupCoords.lat,
            pickupLng: pickupCoords.lng,
            pickupAddress: pickupAddr || 'Lieu de départ',  // FIX #8 — key renamed to match RideRequest
            dropoffLat: dropoffCoords.lat,
            dropoffLng: dropoffCoords.lng,
            dropoffAddress: dropoffAddr || 'Destination',     // FIX #8 — key renamed to match RideRequest
            paymentMethod: 'cash',
        })
        setEstimate(null)
        setBookingLoading(false)
    }, [pickupCoords, dropoffCoords, pickupAddr, dropoffAddr, requestRide])

    const handleCancel = useCallback(() => {
        Alert.alert(
            'Annuler la course ?',
            "Des frais peuvent s'appliquer si un chauffeur a été assigné.",
            [
                { text: 'Non', style: 'cancel' },
                { text: 'Oui, annuler', style: 'destructive', onPress: () => cancelRide() },
            ]
        )
    }, [cancelRide])

    const handleReset = useCallback(() => {
        resetRide()
        setEstimate(null)
        setRouteGeometry(null)
        setDropoffAddr('')
        setDropoffCoords(null)
        setShowRating(false)
    }, [resetRide])

    const isRideActive = isSearching || isMatched || isInProgress

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            {/* ── Mapbox Map ── */}
            {isMapboxAvailable() ? (
                <Mapbox.MapView
                    style={StyleSheet.absoluteFill}
                    styleURL="mapbox://styles/mapbox/streets-v12"
                    logoEnabled={false}
                    attributionEnabled={false}
                    compassEnabled={false}
                >
                    <Mapbox.Camera
                        ref={cameraRef}
                        centerCoordinate={mapCenter}
                        zoomLevel={14}
                        animationDuration={0}
                    />

                    <Mapbox.UserLocation visible animated />

                    {pickupCoords && (
                        <Mapbox.PointAnnotation
                            id="pickup"
                            coordinate={[pickupCoords.lng, pickupCoords.lat]}
                        >
                            <View style={m.marker}>
                                <Text style={{ fontSize: 28 }}>📍</Text>
                            </View>
                        </Mapbox.PointAnnotation>
                    )}

                    {dropoffCoords && (
                        <Mapbox.PointAnnotation
                            id="dropoff"
                            coordinate={[dropoffCoords.lng, dropoffCoords.lat]}
                        >
                            <View style={m.marker}>
                                <Text style={{ fontSize: 28 }}>🏁</Text>
                            </View>
                        </Mapbox.PointAnnotation>
                    )}

                    {routeGeometry && (
                        <Mapbox.ShapeSource
                            id="routeSource"
                            shape={routeGeometry}
                        >
                            <Mapbox.LineLayer
                                id="routeFill"
                                style={{
                                    lineColor: C.blue,
                                    lineWidth: 6,
                                    lineJoin: 'round',
                                    lineCap: 'round',
                                    lineOpacity: 0.85,
                                }}
                            />
                        </Mapbox.ShapeSource>
                    )}

                    {driverLoc && (
                        <Mapbox.PointAnnotation
                            id="driver"
                            coordinate={[driverLoc.lng, driverLoc.lat]}
                        >
                            <Text style={{ fontSize: 24 }}>🚗</Text>
                        </Mapbox.PointAnnotation>
                    )}
                </Mapbox.MapView>
            ) : (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }]}>
                    <MapIcon size={48} color={C.border} />
                    <Text style={{ marginTop: 12, color: C.dim, fontSize: 16, fontWeight: '600' }}>
                        Carte non disponible (Expo Go)
                    </Text>
                    <Text style={{ marginTop: 8, color: C.dim, fontSize: 13, textAlign: 'center', paddingHorizontal: 40 }}>
                        Pour afficher la carte de navigation en temps réel, lancez une compilation native ("Development Build").
                    </Text>
                </View>
            )}

            {/* ── Bottom Sliding Panel ── */}
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={s.kavWrap}
                pointerEvents="box-none"
            >
                <View style={[s.panel, { paddingBottom: insets.bottom + 16 }]}>

                    {/* Idle — input + estimate */}
                    {!isRideActive && !isCompleted && !isCancelled && (
                        <>
                            <Text style={s.panelTitle}>Où allez-vous ?</Text>

                            {/* Pickup — auto reverse-geocodes GPS on mount */}
                            <LocationSearchInput
                                label="Lieu de départ"
                                dotColor={C.green}
                                value={pickupAddr}
                                autoReverseGPS
                                userLocation={mapCenter}
                                onSelect={(result) => {
                                    setPickupAddr(result.fullAddress)
                                    setPickupCoords({ lat: result.lat, lng: result.lng })
                                    cameraRef.current?.setCamera({
                                        centerCoordinate: [result.lng, result.lat],
                                        zoomLevel: 15,
                                        animationDuration: 600,
                                    })
                                }}
                                testID="pickup-input"
                            />

                            {/* Dropoff — triggers fare estimate fetch on selection */}
                            <LocationSearchInput
                                label="Destination"
                                dotColor={C.red}
                                value={dropoffAddr}
                                onSelect={(result) => {
                                    setDropoffAddr(result.fullAddress)
                                    setDropoffCoords({ lat: result.lat, lng: result.lng })
                                    if (pickupCoords) {
                                        cameraRef.current?.setCamera({
                                            centerCoordinate: [
                                                (pickupCoords.lng + result.lng) / 2,
                                                (pickupCoords.lat + result.lat) / 2,
                                            ],
                                            zoomLevel: 12,
                                            animationDuration: 800,
                                        })
                                    }
                                }}
                                testID="dropoff-input"
                            />

                            {estimateLoading && (
                                <View style={s.loadingRow}>
                                    <ActivityIndicator color={C.green} size="small" />
                                    <Text style={s.loadingText}>Calcul du tarif...</Text>
                                </View>
                            )}
                            {estimateError && <Text style={s.errorText}>{estimateError}</Text>}
                            {estimate && (
                                <FareEstimateCard
                                    estimate={estimate}
                                    onBook={handleBook}
                                    onCancel={() => {
                                        setEstimate(null)
                                        setDropoffCoords(null)
                                        setDropoffAddr('')
                                    }}
                                    loading={bookingLoading}
                                />
                            )}
                        </>
                    )}

                    {/* Searching */}
                    {isSearching && (
                        <SearchingOverlay
                            estimatedFare={estimatedFare}
                            onCancel={handleCancel}
                        />
                    )}

                    {/* Matched / In-progress */}
                    {(isMatched || isInProgress) && <DriverCard onCancel={handleCancel} />}

                    {/* Completed */}
                    {isCompleted && completedRide && (
                        <View style={s.resultCard}>
                            <Text style={s.resultIcon}>✅</Text>
                            <Text style={s.resultTitle}>Course terminée !</Text>
                            <Text style={s.resultFare}>{Math.round(completedRide.fareDa)} DA</Text>
                            <Text style={s.resultMeta}>
                                {fmtDist(completedRide.distanceM)} · {fmtEta(completedRide.duration)}
                            </Text>
                            <TouchableOpacity style={s.actionBtn} onPress={handleReset}>
                                <Text style={s.actionBtnText}>Nouvelle course</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Cancelled */}
                    {isCancelled && (
                        <View style={s.resultCard}>
                            <Text style={s.resultIcon}>❌</Text>
                            <Text style={s.resultTitle}>{cancelReason ?? 'Course annulée'}</Text>
                            <TouchableOpacity style={s.actionBtn} onPress={handleReset}>
                                <Text style={s.actionBtnText}>Réessayer</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                </View>
            </KeyboardAvoidingView>

            {/* ── Rating Modal ── */}
            <RatingModal
                visible={showRating}
                rideId={completedRide?.rideId ?? null}
                reviewee={driver ? {
                    name: `${driver.firstName} ${driver.lastName}`,
                    avatarUrl: driver.avatarUrl ?? null,
                    role: 'driver',
                } : null}
                onDismiss={() => { setShowRating(false); handleReset() }}
            />
        </View>
    )
}

const m = StyleSheet.create({
    marker: { alignItems: 'center', justifyContent: 'center' },
})

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.mapBg },
    kavWrap: { position: 'absolute', bottom: 0, left: 0, right: 0 },
    panel: {
        backgroundColor: C.bg,
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        padding: 20,
        borderTopWidth: 1, borderColor: C.border,
        shadowColor: '#000', shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.3, shadowRadius: 12, elevation: 20,
    },
    panelTitle: { color: C.text, fontSize: 18, fontWeight: '700', marginBottom: 14 },

    loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
    loadingText: { color: C.sub, fontSize: 14 },
    errorText: { color: C.red, fontSize: 13, marginBottom: 8 },

    resultCard: { alignItems: 'center', paddingVertical: 16 },
    resultIcon: { fontSize: 48, marginBottom: 12 },
    resultTitle: { color: C.text, fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
    resultFare: { color: C.green, fontSize: 32, fontWeight: '800', marginBottom: 4 },
    resultMeta: { color: C.sub, fontSize: 14, marginBottom: 20 },

    actionBtn: { backgroundColor: C.green, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 40, alignItems: 'center' },
    actionBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
})
