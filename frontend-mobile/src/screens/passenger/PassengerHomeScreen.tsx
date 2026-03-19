/**
 * PassengerHomeScreen.tsx
 * Full passenger ride flow — Mapbox map + sliding panel.
 */

import React, { useState, useRef, useCallback, useEffect } from 'react'
import {
    View, Text, StyleSheet, TouchableOpacity,
    Animated, ActivityIndicator, KeyboardAvoidingView,
    Platform, StatusBar, Alert,
} from 'react-native'
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox'
import { Image } from 'expo-image'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Location from 'expo-location'
import { Map as MapIcon, ArrowLeft } from 'lucide-react-native'
import { useNavigation } from '@react-navigation/native'

import { usePassengerRide } from '../../hooks/usePassengerRide'
import { useAuthStore } from '../../store/authStore'
import { colors, spacing, radius, shadows } from '../../constants/theme'
import RatingModal from '../../components/common/RatingModal'
import LocationSearchInput from '../../components/common/LocationSearchInput'
import http from '../../services/http'

// ── Palette ─ DS v3.0 tokens ───────────────────────────────────────────────

const C = {
    bg: '#F1F2F4',            // DS background
    card: '#FFFFFF',
    border: 'rgba(0,0,0,0.04)',
    primary: '#2E8B4A',       // --p
    green: '#2E8B4A',         // --p
    red: '#DC2626',           // --danger
    orange: '#D97706',        // --warn
    blue: '#1D6FA4',          // --info
    text: '#18181B',          // --n900
    sub: '#71717A',           // --n500
    dim: '#D1D1D6',           // --n300
    surge: '#D97706',         // amber for surge
    mapBg: '#F1F2F4',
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

function AddressSummary({ pickup, dropoff }: { pickup: string; dropoff: string }) {
    return (
        <View style={as.card}>
            <View style={as.content}>
                <View style={as.indicatorCol}>
                    <View style={as.dotPrimary} />
                    <View style={as.line} />
                    <View style={as.dotSquare} />
                </View>
                <View style={as.addressCol}>
                    <Text numberOfLines={1} style={as.pickupText}>{pickup || "Alger Centre"}</Text>
                    <View style={as.divider} />
                    <Text numberOfLines={1} style={as.dropoffText}>{dropoff || "Destination"}</Text>
                </View>
            </View>
        </View>
    )
}

const as = StyleSheet.create({
    card: {
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
        marginHorizontal: 16,
        marginTop: 10,
        ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20 }, android: { elevation: 10 } })
    },
    content: { flexDirection: 'row', gap: 12 },
    indicatorCol: { alignItems: 'center', justifyContent: 'center', width: 12 },
    dotPrimary: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary },
    line: { width: 1, height: 24, backgroundColor: 'rgba(70, 201, 107, 0.2)', marginVertical: 4 },
    dotSquare: { width: 8, height: 8, borderRadius: 2, borderWidth: 2, borderColor: '#94A3B8' },
    addressCol: { flex: 1, gap: 10 },
    pickupText: { color: '#8E8E8E', fontSize: 13, fontWeight: '500' },
    dropoffText: { color: '#232323', fontSize: 14, fontWeight: '600' },
    divider: { height: 1, backgroundColor: 'rgba(0,0,0,0.05)', width: '100%' },
})

function FareEstimateCard({
    estimate, onBook, onCancel, loading,
}: {
    estimate: FareEstimate
    onBook: () => void
    onCancel: () => void
    loading: boolean
}) {
    const [selectedType, setSelectedType] = useState('confort')

    const options = [
        { id: 'eco', name: 'Eco', price: Math.round(estimate.finalFareDa * 0.8), time: '4 min', image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDFyNewga7crTROBQ59N9i4VhMgyTYhmorEPYWZ0aTUC2ikb1HK8Yoi7Wn7PZEm8ackjXEqjIqLpQCa67iWpRLVQSa9OIqDurToXtymIp8hCnR4cV2HCCBZ4H33rW0yIWv4oyryWm35xYeqImB44NAsQx4nWJ433cY8qfrRSqjQvbPuL-4xd5fKzs1miDJI0EiBpaCKSUEV_KmAogvdP1pzcsvw9YChvQDaaFsPO7L5HMQ_57KfDnI_elJdtqN9iaom8xCf-v1j5Xs' },
        { id: 'confort', name: 'Confort', price: Math.round(estimate.finalFareDa), time: '6 min', image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDIoStKjaGpXNc6QxfNjqqxyjKtO-EPIjwsl0woz2pru9_pmyckLK1ZHxp7IKlaD4VvOpRRooFpKsajyfXeIKcHQN0W_wfJ9ulvWjL7qYGqTmMwCTdC3O0vghK0lfNj69ZC49_k3p0N6Y2KMsua5FByXJRFo2VqSUGAqH0MePcxpfs5t05XR9YWtSxxesJgWrzxCYiaddRR03JWOX_0AyZxmJEo2rDvmCxhaBlwOrgp12AJM5TITfw5tAA6iAcxZa5pF8A7PoL_B1w', promo: 'MEILLEUR PRIX' },
        { id: 'premium', name: 'Premium', price: Math.round(estimate.finalFareDa * 1.5), time: '9 min', image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBVi-rjm_6KzmhPa72SPDfcP-QxLjtcwm1XyfThGoNXfuUTXSfZXD-7iyYxne9qERz4UOaHNZcWIkij5I5kwDc2KHA11rxwXBSxGC1qvBfQ5fMiLAYvXKFmunJoEM6mYdw-HjFh1oSh2mKSRGGsheV8uoraCHzD6u1-SmtkD_N8Uy29akopuWSxsqMnkITQwK1LxS6fwJ1Pj_5TA-0i2D0J-mKpUphOnKK2mnLMVUV3RYiZLWLbQZ7zMoxCh0JlWE39M7TBQGwKipk' },
    ]

    return (
        <View style={fe.container}>
            <Text style={fe.title}>Choisissez votre trajet</Text>

            <View style={fe.optionsList}>
                {options?.map((opt) => (
                    <TouchableOpacity
                        key={opt.id}
                        style={[fe.optCard, selectedType === opt.id && fe.optCardSelected]}
                        onPress={() => setSelectedType(opt.id)}
                    >
                        <View style={[fe.iconWrap, selectedType === opt.id && fe.iconWrapSelected]}>
                            <Image source={{ uri: opt.image }} style={fe.carImg} contentFit="contain" />
                        </View>
                        <View style={fe.optInfo}>
                            <View style={fe.optMain}>
                                <Text style={fe.optName}>{opt.name}</Text>
                                <Text style={[fe.optTime, selectedType === opt.id && { color: C.sub }]}>Arrivée {opt.time}</Text>
                            </View>
                            <View style={fe.optPriceCol}>
                                <Text style={fe.optPrice}>{opt.price} DA</Text>
                                {opt.promo && <View style={fe.promoBadge}><Text style={fe.promoText}>CONSEILLÉ</Text></View>}
                            </View>
                        </View>
                    </TouchableOpacity>
                ))}
            </View>

            <View style={fe.bottomBar}>
                <View style={fe.paymentType}>
                    <Text style={{ color: C.primary, fontSize: 18 }}>💵</Text>
                    <Text style={fe.paymentLabel}>Espèces</Text>
                    <Text style={{ color: C.sub, fontSize: 10 }}>▼</Text>
                </View>
                <View style={fe.promoAction}>
                    <Text style={{ fontSize: 16 }}>🎟️</Text>
                    <Text style={fe.paymentLabel}>Promo</Text>
                </View>
            </View>

            <TouchableOpacity style={fe.mainBtn} onPress={onBook} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : (
                    <>
                        <Text style={fe.mainBtnText}>Commander maintenant</Text>
                        <Text style={{ color: '#fff', fontSize: 18 }}>→</Text>
                    </>
                )}
            </TouchableOpacity>
        </View>
    )
}

const fe = StyleSheet.create({
    container: { gap: 16 },
    title: { color: C.text, fontSize: 20, fontWeight: '700', marginBottom: 4 },
    optionsList: { gap: 10 },
    optCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: C.card,
        padding: 12,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)'
    },
    optCardSelected: {
        borderColor: C.primary,
        borderWidth: 2,
        backgroundColor: 'rgba(70, 201, 107, 0.05)'
    },
    iconWrap: { width: 56, height: 56, borderRadius: 12, backgroundColor: 'rgba(70, 201, 107, 0.08)', alignItems: 'center', justifyContent: 'center' },
    iconWrapSelected: { backgroundColor: C.primary },
    carImg: { width: 44, height: 44 },
    optInfo: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    optMain: { gap: 2 },
    optName: { color: C.text, fontSize: 17, fontWeight: '700' },
    optTime: { color: C.sub, fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
    optPriceCol: { alignItems: 'flex-end', gap: 2 },
    optPrice: { color: C.text, fontSize: 17, fontWeight: '700' },
    promoBadge: { backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
    promoText: { color: '#fff', fontSize: 8, fontWeight: '800' },
    bottomBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, marginTop: 4 },
    paymentType: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    paymentLabel: { color: C.text, fontSize: 14, fontWeight: '500' },
    promoAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    mainBtn: {
        backgroundColor: C.primary,
        borderRadius: 18,
        paddingVertical: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        ...Platform.select({ ios: { shadowColor: C.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 15 }, android: { elevation: 8 } })
    },
    mainBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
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
    const navigation = useNavigation()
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
                        ...(d.geometry.coordinates ?? []),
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
            pickupAddress: pickupAddr || 'Lieu de départ',
            dropoffLat: dropoffCoords.lat,
            dropoffLng: dropoffCoords.lng,
            dropoffAddress: dropoffAddr || 'Destination',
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
            <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

            {/* Top Navigation */}
            <View style={[s.topNav, { paddingTop: insets.top + (Platform.OS === 'ios' ? 10 : 15) }]}>
                <TouchableOpacity
                    style={s.backNavBtn}
                    onPress={() => navigation.goBack()}
                >
                    <ArrowLeft size={24} color={C.text} />
                </TouchableOpacity>

                <View style={s.brandBadge}>
                    <Text style={s.brandText}>ROHWINBGHIT</Text>
                </View>

                <View style={{ width: 44 }} />
            </View>

            {estimate && (
                <View style={[s.addressOverlay, { top: insets.top + 70 }]}>
                    <AddressSummary pickup={pickupAddr} dropoff={dropoffAddr} />
                </View>
            )}

            {/* ── Mapbox Map ── */}
            {isMapboxAvailable() ? (
                <Mapbox.MapView
                    style={StyleSheet.absoluteFill}
                    styleURL="mapbox://styles/mapbox/light-v11"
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
                    <MapIcon size={48} color={C.dim} />
                    <Text style={{ marginTop: 12, color: C.sub, fontSize: 16, fontWeight: '600' }}>
                        Carte non disponible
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
    root: { flex: 1, backgroundColor: C.bg },
    topNav: {
        position: 'absolute',
        left: 0,
        right: 0,
        zIndex: 100,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
    },
    backNavBtn: {
        width: 44, height: 44, borderRadius: 14,
        backgroundColor: '#FFFFFF',
        alignItems: 'center', justifyContent: 'center',
        ...shadows.sm,
    },
    brandBadge: {
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 16, paddingVertical: 8,
        borderRadius: 20,
        ...shadows.sm,
    },
    brandText: { color: C.text, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
    addressOverlay: { position: 'absolute', left: 0, right: 0, zIndex: 100 },
    kavWrap: { position: 'absolute', bottom: 0, left: 0, right: 0 },
    panel: {
        backgroundColor: C.bg,
        borderTopLeftRadius: 32, borderTopRightRadius: 32,
        padding: 24,
        borderTopWidth: 1, borderColor: '#fff',
        ...shadows.lg,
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
