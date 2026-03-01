/**
 * DriverDashboardScreen.tsx
 * Full driver dashboard — 4 panels wired to useDriverSession + rideStore.
 *
 * Panels compose based on state (never shown simultaneously):
 *   Header       — greeting, live status dot, online/offline Switch
 *   EarningsWidget — fetches GET /api/earnings/summary
 *   OfferCard    — animated progress bar countdown (green→orange→red)
 *   ActiveTripCard — 3-step FSM: enroute → arrived → inprogress
 *   IdleCard     — shown when online but no active offer/ride
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import {
    View, Text, StyleSheet, TouchableOpacity,
    Switch, Animated, ActivityIndicator, Alert, StatusBar,
    Platform,
} from 'react-native'
import { Map as MapIcon, Megaphone } from 'lucide-react-native'
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox'
import * as Location from 'expo-location'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { shadows } from '../../constants/theme'
import { useDriverSession } from '../../hooks/useDriverSession'
import { useRideStore } from '../../store/rideStore'
import { useAuthStore } from '../../store/authStore'
import { BlurView } from 'expo-blur'
if (Mapbox && typeof Mapbox.setAccessToken === 'function') {
    Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '');
}
import http from '../../services/http'

const ALGIERS: [number, number] = [3.0865, 36.7372]

// ── Palette ────────────────────────────────────────────────────────────────

const C = {
    bg: '#0F1923',
    card: '#1A2733',
    border: '#243447',
    green: '#2ECC71',
    greenDim: '#1A7A44',
    red: '#E74C3C',
    orange: '#E67E22',
    blue: '#2E86AB',
    text: '#FFFFFF',
    sub: '#8899AA',
    dim: '#4A6070',
    surge: '#F39C12',
}

// ── Helpers ────────────────────────────────────────────────────────────────

const fmtDA = (da: number) => `${Math.round(da)} DA`
const fmtDist = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`
const fmtEta = (sec: number) => sec < 60 ? `${sec}s` : `${Math.round(sec / 60)} min`

// ── OfferCountdown ─────────────────────────────────────────────────────────

function OfferCountdown({ expiresAt }: { expiresAt: number }) {
    const [remaining, setRemaining] = useState(
        Math.max(0, Math.round((expiresAt - Date.now()) / 1000))
    )
    const progress = useRef(new Animated.Value(remaining / 30)).current

    useEffect(() => {
        const id = setInterval(() => {
            const left = Math.max(0, Math.round((expiresAt - Date.now()) / 1000))
            setRemaining(left)
            Animated.timing(progress, {
                toValue: left / 30,
                duration: 900,
                useNativeDriver: false,
            }).start()
            if (left === 0) clearInterval(id)
        }, 1000)
        return () => clearInterval(id)
    }, [expiresAt])

    const color = remaining > 15 ? C.green : remaining > 7 ? C.orange : C.red

    return (
        <View style={cd.wrap}>
            <View style={cd.track}>
                <Animated.View
                    style={[cd.bar, {
                        width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                        backgroundColor: color,
                    }]}
                />
            </View>
            <Text style={[cd.label, { color }]}>{remaining}s</Text>
        </View>
    )
}

const cd = StyleSheet.create({
    wrap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
    track: { flex: 1, height: 6, backgroundColor: C.border, borderRadius: 3, overflow: 'hidden' },
    bar: { height: '100%', borderRadius: 3 },
    label: { fontSize: 14, fontWeight: '700', minWidth: 30, textAlign: 'right' },
})

// ── OfferCard ──────────────────────────────────────────────────────────────

function OfferCard() {
    const { incomingOffer, acceptOffer, declineOffer } = useDriverSession()
    const [loading, setLoading] = useState(false)

    if (!incomingOffer) return null

    const { rideId, passenger, pickup, dropoff,
        fareDa, surgeMultiplier, distanceToPickupM, expiresAt } = incomingOffer
    const isSurge = surgeMultiplier > 1.0

    const handleAccept = () => { setLoading(true); acceptOffer(rideId) }
    const handleDecline = () => declineOffer(rideId)

    return (
        <View style={oc.card}>
            <Text style={oc.title}>Nouvelle course 🔔</Text>
            <OfferCountdown expiresAt={expiresAt} />

            {/* Fare */}
            <View style={oc.fareRow}>
                <Text style={oc.fare}>{fmtDA(fareDa)}</Text>
                {isSurge && (
                    <View style={oc.surgeBadge}>
                        <Text style={oc.surgeText}>×{surgeMultiplier.toFixed(1)} surge</Text>
                    </View>
                )}
            </View>

            {/* Route */}
            <View style={oc.routeWrap}>
                <View style={oc.routeRow}>
                    <View style={[oc.dot, { backgroundColor: C.green }]} />
                    <Text style={oc.routeText} numberOfLines={1}>{pickup.address}</Text>
                </View>
                <View style={oc.routeLine} />
                <View style={oc.routeRow}>
                    <View style={[oc.dot, { backgroundColor: C.red }]} />
                    <Text style={oc.routeText} numberOfLines={1}>{dropoff.address}</Text>
                </View>
            </View>

            <Text style={oc.meta}>
                📍 À {fmtDist(distanceToPickupM)} · {passenger.firstName} ⭐{passenger.rating?.toFixed(1) ?? '5.0'}
            </Text>

            <View style={oc.btnRow}>
                <TouchableOpacity style={oc.declineBtn} onPress={handleDecline} disabled={loading}>
                    <Text style={oc.declineText}>Refuser</Text>
                </TouchableOpacity>
                <TouchableOpacity style={oc.acceptBtn} onPress={handleAccept} disabled={loading}>
                    {loading
                        ? <ActivityIndicator color="#fff" />
                        : <Text style={oc.acceptText}>Accepter</Text>
                    }
                </TouchableOpacity>
            </View>
        </View>
    )
}

const oc = StyleSheet.create({
    card: { backgroundColor: C.card, borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: C.green },
    title: { color: C.text, fontSize: 18, fontWeight: '700', marginBottom: 12 },
    fareRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    fare: { color: C.green, fontSize: 32, fontWeight: '800' },
    surgeBadge: { backgroundColor: C.surge, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
    surgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
    routeWrap: { marginBottom: 10 },
    routeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    routeLine: { width: 2, height: 12, backgroundColor: C.border, marginLeft: 4, marginVertical: 2 },
    routeText: { color: C.text, fontSize: 14, flex: 1 },
    meta: { color: C.sub, fontSize: 13, marginBottom: 16 },
    btnRow: { flexDirection: 'row', gap: 10 },
    declineBtn: { flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
    declineText: { color: C.sub, fontSize: 15, fontWeight: '600' },
    acceptBtn: { flex: 2, backgroundColor: C.green, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
    acceptText: { color: '#fff', fontSize: 15, fontWeight: '700' },
})

// ── ActiveTripCard ─────────────────────────────────────────────────────────

function ActiveTripCard() {
    const { activeRideId, passenger, activeRideStatus, notifyArrived, startTrip, completeTrip } = useDriverSession()
    const [loading, setLoading] = useState(false)

    if (!activeRideId) return null

    // Map backend/store status to UI steps
    const step = activeRideStatus === 'in_progress' ? 'inprogress'
        : activeRideStatus === 'driver_arriving' ? 'arrived'
            : 'enroute'

    const handleArrived = () => notifyArrived(activeRideId)
    const handleStart = () => startTrip(activeRideId)
    const handleComplete = async () => {
        setLoading(true)
        await completeTrip(activeRideId)
        setLoading(false)
    }

    const cfg = {
        enroute: { label: 'En route vers le passager', btn: "J'arrive", color: C.blue, action: handleArrived },
        arrived: { label: 'Vous êtes arrivé(e) !', btn: 'Démarrer la course', color: C.orange, action: handleStart },
        inprogress: { label: 'Course en cours...', btn: 'Terminer la course', color: C.green, action: handleComplete },
    }[step]

    return (
        <View style={[at.card, { borderColor: cfg.color }]}>
            <View style={at.header}>
                <View style={[at.dot, { backgroundColor: cfg.color }]} />
                <Text style={at.status}>{cfg.label}</Text>
            </View>

            {passenger && (
                <Text style={at.passenger}>
                    👤 {passenger.firstName} {passenger.lastName} · ⭐ {passenger.rating?.toFixed(1) ?? '5.0'}
                </Text>
            )}

            <TouchableOpacity
                style={[at.btn, { backgroundColor: cfg.color }]}
                onPress={cfg.action}
                disabled={loading}
            >
                {loading
                    ? <ActivityIndicator color="#fff" />
                    : <Text style={at.btnText}>{cfg.btn}</Text>
                }
            </TouchableOpacity>
        </View>
    )
}

const at = StyleSheet.create({
    card: { backgroundColor: C.card, borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    status: { color: C.text, fontSize: 16, fontWeight: '700' },
    passenger: { color: C.sub, fontSize: 14, marginBottom: 16 },
    btn: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
    btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})

// ── EarningsWidget ─────────────────────────────────────────────────────────

function EarningsWidget() {
    const [data, setData] = useState<{ netDa: number; rideCount: number } | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        http.get('/earnings/summary')
            .then(r => {
                const d = r.data?.data ?? r.data
                setData({ netDa: d.netDa ?? d.netAmount / 100, rideCount: d.rideCount ?? 0 })
            })
            .catch(() => { })
            .finally(() => setLoading(false))
    }, [])

    return (
        <View style={ew.card}>
            <Text style={ew.label}>Gains aujourd'hui</Text>
            {loading
                ? <ActivityIndicator color={C.green} style={{ marginVertical: 4 }} />
                : <>
                    <Text style={ew.value}>{fmtDA(data?.netDa ?? 0)}</Text>
                    <Text style={ew.sub}>{data?.rideCount ?? 0} course{(data?.rideCount ?? 0) !== 1 ? 's' : ''}</Text>
                </>
            }
        </View>
    )
}

const ew = StyleSheet.create({
    card: { backgroundColor: 'rgba(26, 39, 51, 0.9)', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: C.border, alignItems: 'center', width: 140 },
    label: { color: C.sub, fontSize: 10, marginBottom: 2 },
    value: { color: C.green, fontSize: 20, fontWeight: '800' },
    sub: { color: C.dim, fontSize: 10 },
})

// ── Main Screen ────────────────────────────────────────────────────────────

export default function DriverDashboardScreen() {
    const insets = useSafeAreaInsets()
    const navigation = useNavigation<any>()
    const user = useAuthStore(s => s.user)

    const socketConnected = useRideStore(s => s.socketConnected)

    const {
        isOnline, isBusy, hasOffer, isOnActiveRide,
        incomingOffer, activeRideId, pickupCoords,
        goOnline, goOffline, fetchActiveRide,
    } = useDriverSession()

    // Fetch active ride on mount
    useEffect(() => {
        fetchActiveRide()
    }, [])

    // ── Map State ──────────────────────────────────────────────────────────
    const [currentLoc, setCurrentLoc] = useState<[number, number] | null>(null)
    const [mapCenter, setMapCenter] = useState<[number, number]>(ALGIERS)
    const [routeGeometry, setRouteGeometry] = useState<any>(null)
    const cameraRef = useRef<MapboxCameraRef>(null)
    const [toggling, setToggling] = useState(false)

    // Get user location on mount (aligned with Passenger pattern)
    useEffect(() => {
        ; (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync()
            if (status !== 'granted') return
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
            const coords: [number, number] = [loc.coords.longitude, loc.coords.latitude]
            setMapCenter(coords)
            setCurrentLoc(coords)
        })()
    }, [])

    // Watch location when online
    useEffect(() => {
        let sub: Location.LocationSubscription | null = null;

        if (isOnline || isBusy) {
            Location.requestForegroundPermissionsAsync().then(({ status }) => {
                if (status !== 'granted') {
                    console.warn('[Location] Permission refusée');
                    return;
                }
                Location.watchPositionAsync(
                    { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
                    (loc) => {
                        // Vérification défensive avant d'accéder aux coords
                        if (!loc?.coords) return;
                        const coords: [number, number] = [loc.coords.longitude, loc.coords.latitude];
                        setCurrentLoc(coords);
                        if (!hasOffer && !isOnActiveRide) {
                            cameraRef.current?.setCamera({
                                centerCoordinate: coords,
                                zoomLevel: 15,
                                animationDuration: 1000,
                            });
                        }
                    }
                ).then(s => { sub = s; });
            });
        }

        return () => { sub?.remove(); };
    }, [isOnline, isBusy, hasOffer, isOnActiveRide]);

    // Fetch route geometry for offer
    useEffect(() => {
        if (
            hasOffer &&
            incomingOffer?.pickup?.lat != null &&
            incomingOffer?.pickup?.lng != null &&
            incomingOffer?.dropoff?.lat != null &&
            incomingOffer?.dropoff?.lng != null
        ) {
            http.get('/rides/estimate', {
                params: {
                    pickupLat: incomingOffer.pickup.lat,
                    pickupLng: incomingOffer.pickup.lng,
                    dropoffLat: incomingOffer.dropoff.lat,
                    dropoffLng: incomingOffer.dropoff.lng,
                }
            })
                .then(r => {
                    const d = r.data?.data ?? r.data;
                    const geo = d?.geometry;
                    if (geo && incomingOffer.pickup && incomingOffer.dropoff) {
                        setRouteGeometry({
                            ...geo,
                            coordinates: [
                                [incomingOffer.pickup.lng, incomingOffer.pickup.lat],
                                ...geo.coordinates,
                                [incomingOffer.dropoff.lng, incomingOffer.dropoff.lat]
                            ]
                        });
                    }
                })
                .catch(() => { });
        } else if (!isOnActiveRide) {
            setRouteGeometry(null);
        }
    }, [hasOffer, incomingOffer, isOnActiveRide]);

    const handleToggle = useCallback(async (val: boolean) => {
        if (toggling) return
        setToggling(true)
        try {
            if (val) await goOnline(user?.vehicleId ?? '')
            else goOffline()
        } finally {
            setToggling(false)
        }
    }, [toggling, goOnline, goOffline, user])

    const statusLabel = isBusy ? 'En course' : isOnline ? 'Disponible' : 'Hors ligne'
    const statusColor = isBusy ? C.orange : isOnline ? C.green : C.dim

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

                    {/* Route */}
                    {routeGeometry && (
                        <Mapbox.ShapeSource id="routeSource" shape={routeGeometry}>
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

                    {/* Offer Markers */}
                    {incomingOffer && (
                        <>
                            <Mapbox.PointAnnotation id="pickup" coordinate={[incomingOffer.pickup.lng, incomingOffer.pickup.lat]}>
                                <View style={s.marker}><Text style={{ fontSize: 28 }}>📍</Text></View>
                            </Mapbox.PointAnnotation>
                            <Mapbox.PointAnnotation id="dropoff" coordinate={[incomingOffer.dropoff.lng, incomingOffer.dropoff.lat]}>
                                <View style={s.marker}><Text style={{ fontSize: 28 }}>🏁</Text></View>
                            </Mapbox.PointAnnotation>
                        </>
                    )}
                </Mapbox.MapView>
            ) : (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, alignItems: 'center', paddingTop: '40%' }]}>
                    <MapIcon size={48} color={C.border} />
                    <Text style={{ marginTop: 12, color: C.dim, fontSize: 16, fontWeight: '600' }}>
                        Carte non disponible (Expo Go)
                    </Text>
                    <Text style={{ marginTop: 8, color: C.dim, fontSize: 13, textAlign: 'center', paddingHorizontal: 40 }}>
                        Pour afficher la carte de navigation en temps réel, lancez une compilation native ("Development Build").
                    </Text>
                </View>
            )}

            <View style={[s.uiOverlay, { paddingTop: insets.top + 10, paddingBottom: 110 }]}>
                {/* Header Overlay */}
                <BlurView intensity={80} tint="dark" style={s.header}>
                    <View>
                        <Text style={s.greeting}>Bonjour, {user?.firstName}</Text>
                        <View style={s.statusRow}>
                            <View style={[s.statusDot, { backgroundColor: statusColor }]} />
                            <Text style={[s.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
                        </View>
                    </View>
                    <View style={s.toggleWrap}>
                        <Switch
                            value={isOnline || isBusy}
                            onValueChange={handleToggle}
                            disabled={isBusy || toggling}
                            trackColor={{ false: C.border, true: C.greenDim }}
                            thumbColor={isOnline ? C.green : C.dim}
                        />
                    </View>
                </BlurView>

                {/* Widgets */}
                <View style={s.topWidgets}>
                    <EarningsWidget />
                </View>

                {/* Bottom Panel */}
                <View style={s.bottomPanel}>
                    {hasOffer && <OfferCard />}
                    {isOnActiveRide && <ActiveTripCard />}

                    {!hasOffer && !isOnActiveRide && (
                        <BlurView intensity={40} tint="dark" style={s.idleCard}>
                            <Text style={s.idleTitle}>
                                {isOnline ? 'Prêt à rouler ? 🚗' : 'Déconnecté'}
                            </Text>
                            <Text style={s.idleSub}>
                                {isOnline ? 'Restez sur cette page pour recevoir des courses.' : 'Passez en ligne pour commencer à gagner.'}
                            </Text>
                            <TouchableOpacity
                                style={s.requestBtn}
                                onPress={() => navigation.navigate('TripRequests')}
                            >
                                <Megaphone size={18} color="#fff" />
                                <Text style={s.requestBtnText}>Voir les demandes passagers</Text>
                            </TouchableOpacity>
                        </BlurView>
                    )}
                </View>
            </View>
        </View>
    )
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    uiOverlay: { ...StyleSheet.absoluteFillObject, paddingHorizontal: 20, justifyContent: 'space-between' },
    header: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        padding: 16, borderRadius: 20, overflow: 'hidden',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    },
    greeting: { color: C.text, fontSize: 16, fontWeight: '700' },
    statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
    statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
    statusLabel: { fontSize: 12, fontWeight: '600' },
    toggleWrap: { height: 36, justifyContent: 'center' },

    topWidgets: { marginTop: 12, alignItems: 'flex-start' },

    bottomPanel: { marginBottom: 10 },
    idleCard: {
        padding: 20, borderRadius: 24, overflow: 'hidden',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
    },
    idleTitle: { color: C.text, fontSize: 18, fontWeight: '800', marginBottom: 4 },
    idleSub: { color: C.sub, fontSize: 13, textAlign: 'center', marginBottom: 16 },
    requestBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: C.blue,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 14,
        marginTop: 10,
        ...shadows.md,
    },
    requestBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

    marker: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    markerContainer: { alignItems: 'center', justifyContent: 'center' },
    markerCenter: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#fff' },
    markerBeam: { position: 'absolute', width: 40, height: 40, borderRadius: 20, opacity: 0.2 },
})
