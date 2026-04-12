/**
 * DriverDashboardScreen.tsx
 * Full driver dashboard — themed and cleaned up.
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import {
    View, StyleSheet, TouchableOpacity,
    Switch, Animated, ActivityIndicator, StatusBar,
    Platform,
} from 'react-native'
import { Map as MapIcon, Megaphone, Bell } from 'lucide-react-native'
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox'
import * as Location from 'expo-location'
import * as Haptics from 'expo-haptics'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { spacing, radius, shadows, colors as DSColors } from '../../constants/theme'
import { useTheme } from '../../context/ThemeContext'
import { useDriverSession } from '../../hooks/useDriverSession'
import { useRideStore } from '../../store/rideStore'
import { useAuthStore } from '../../store/authStore'
import { Card, Button, Typography, Avatar, ListItem, Section, Badge } from '../../components/index'
import BlurBox from '../../components/common/BlurBox'
import http from '../../services/http'
import { socketSend, socketOn, socketOff } from '../../hooks/useSocket'

const ALGIERS: [number, number] = [3.0865, 36.7372]

const fmtDA = (da: number) => `${Math.round(da)} DA`
const fmtDist = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`
const fmtEta = (sec: number) => sec < 60 ? `${sec}s` : `${Math.round(sec / 60)} min`

// ── Components ──────────────────────────────────────────────────────────────

function OfferCountdown({ expiresAt }: { expiresAt: number }) {
    const { colors } = useTheme()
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

    const color = remaining > 15 ? colors.success : remaining > 7 ? colors.warning : colors.danger

    return (
        <View style={cd.wrap}>
            <View style={[cd.track, { backgroundColor: colors.border }]}>
                <Animated.View
                    style={[cd.bar, {
                        width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                        backgroundColor: color,
                    }]}
                />
            </View>
            <Typography variant="captionBold" style={{ color, minWidth: 30, textAlign: 'right' }}>{remaining}s</Typography>
        </View>
    )
}

function OfferCard() {
    const { colors } = useTheme()
    const { incomingOffer, acceptOffer, declineOffer } = useDriverSession()
    const [loading, setLoading] = useState(false)

    if (!incomingOffer) return null

    const { rideId, passenger, pickup, dropoff,
        fareDa, surgeMultiplier, distanceToPickupM, expiresAt } = incomingOffer
    const isSurge = surgeMultiplier > 1.0

    const handleAccept = () => { setLoading(true); acceptOffer(rideId) }
    const handleDecline = () => declineOffer(rideId)

    return (
        <Card variant="elevated" style={[oc.card, { borderColor: colors.primary }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Typography variant="h3">Nouvelle course 🔔</Typography>
                {isSurge && (
                    <Badge label={`×${surgeMultiplier.toFixed(1)} surge`} variant="warning" />
                )}
            </View>
            
            <OfferCountdown expiresAt={expiresAt} />

            <View style={oc.fareRow}>
                <Typography variant="hero" color={colors.primary}>{fmtDA(fareDa)}</Typography>
            </View>

            <View style={oc.routeWrap}>
                <View style={oc.routeRow}>
                    <View style={[oc.dot, { backgroundColor: colors.success }]} />
                    <Typography variant="body" numberOfLines={1} style={{ flex: 1 }}>{pickup.address}</Typography>
                </View>
                <View style={[oc.routeLine, { backgroundColor: colors.border }]} />
                <View style={oc.routeRow}>
                    <View style={[oc.dot, { backgroundColor: colors.danger }]} />
                    <Typography variant="body" numberOfLines={1} style={{ flex: 1 }}>{dropoff.address}</Typography>
                </View>
            </View>

            <ListItem
                left={<Avatar name={passenger.firstName} size="sm" />}
                title={passenger.firstName}
                subtitle={`📍 À ${fmtDist(distanceToPickupM)} · ⭐ ${passenger.rating?.toFixed(1) ?? '5.0'}`}
                borderBottom={false}
                style={{ paddingHorizontal: 0, marginBottom: 16 }}
            />

            <View style={oc.btnRow}>
                <Button label="Refuser" onPress={handleDecline} variant="outline" disabled={loading} style={{ flex: 1 }} />
                <Button label="Accepter" onPress={handleAccept} variant="primary" loading={loading} style={{ flex: 2 }} />
            </View>
        </Card>
    )
}

function ActiveTripCard() {
    const { colors } = useTheme()
    const { activeRideId, passenger, activeRideStatus, notifyArrived, startTrip, completeTrip } = useDriverSession()
    const [loading, setLoading] = useState(false)

    if (!activeRideId) return null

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
        enroute: { label: 'En route vers le passager', btn: "J'arrive", color: colors.info, action: handleArrived, variant: 'info' },
        arrived: { label: 'Vous êtes arrivé(e) !', btn: 'Démarrer la course', color: colors.warning, action: handleStart, variant: 'warning' },
        inprogress: { label: 'Course en cours...', btn: 'Terminer la course', color: colors.success, action: handleComplete, variant: 'success' },
    }[step] as any

    return (
        <Card variant="elevated" style={[at.card, { borderColor: cfg.color }]}>
            <View style={at.header}>
                <Badge label={cfg.label} variant={cfg.variant} />
            </View>

            <ListItem
                left={<Avatar name={passenger?.firstName} size="sm" />}
                title={`${passenger?.firstName} ${passenger?.lastName}`}
                subtitle={`⭐ ${passenger?.rating?.toFixed(1) ?? '5.0'}`}
                borderBottom={false}
                style={{ paddingHorizontal: 0, marginBottom: 16 }}
            />

            <Button
                label={cfg.btn}
                onPress={cfg.action}
                loading={loading}
                variant="primary"
                style={{ backgroundColor: cfg.color }}
            />
        </Card>
    )
}

function EarningsWidget() {
    const { colors } = useTheme()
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
        <Card variant="elevated" style={ew.card}>
            <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 }}>
                GAINS AUJOURDH'HUI
            </Typography>
            {loading ? (
                <ActivityIndicator size="small" color={colors.primary} />
            ) : (
                <>
                    <Typography variant="h1" color={colors.primary} style={{ fontWeight: '900' }}>
                        {fmtDA(data?.netDa ?? 0)}
                    </Typography>
                    <Typography variant="micro" color={colors.textSecondary} style={{ marginTop: 4, fontWeight: '600', opacity: 0.8 }}>
                        {data?.rideCount} courses terminées
                    </Typography>
                </>
            )}
        </Card>
    )
}

// ── Main Screen ────────────────────────────────────────────────────────────

const DriverDashboardScreen = () => {
    const navigation = useNavigation<any>()
    const insets = useSafeAreaInsets()
    const { colors, isDark } = useTheme()
    const user = useAuthStore((state) => state.user)

    const socketConnected = useRideStore(s => s.socketConnected)

    const {
        isOnline, isBusy, hasOffer, isOnActiveRide,
        incomingOffer, activeRideId, pickupCoords,
        goOnline, goOffline, fetchActiveRide,
    } = useDriverSession()

    useEffect(() => {
        fetchActiveRide()
    }, [])

    const [currentLoc, setCurrentLoc] = useState<[number, number] | null>(null)
    const [mapCenter, setMapCenter] = useState<[number, number]>(ALGIERS)
    const [routeGeometry, setRouteGeometry] = useState<any>(null)
    const cameraRef = useRef<MapboxCameraRef>(null)
    const [toggling, setToggling] = useState(false)

    // ── DEMAND HEATMAP STATE ──────────────────────────────────
    const [heatmapZones, setHeatmapZones] = useState<any[]>([])
    const [showHeatmap, setShowHeatmap] = useState(false)

    useEffect(() => {
        const handler = (zones: any[]) => setHeatmapZones(zones)
        socketOn('heatmap:zones', handler)
        return () => socketOff('heatmap:zones', handler)
    }, [])

    useEffect(() => {
        if (!showHeatmap || !socketConnected) return
        socketSend('driver:heatmap:get')
        const interval = setInterval(() => {
            socketSend('driver:heatmap:get')
        }, 15000)
        return () => clearInterval(interval)
    }, [showHeatmap, socketConnected])

    // Actively render the visual boundary clusters
    const heatmapGeoJSON = useMemo(() => ({
        type: "FeatureCollection",
        features: heatmapZones.map(zone => ({
            type: "Feature",
            properties: { heat: zone.heat_score },
            geometry: {
                type: "Point",
                coordinates: [zone.lng, zone.lat]
            }
        }))
    }), [heatmapZones])
    // ──────────────────────────────────────────────────────────

    // Request location once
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

    useEffect(() => {
        let sub: Location.LocationSubscription | null = null;
        if (isOnline || isBusy) {
            Location.requestForegroundPermissionsAsync().then(({ status }) => {
                if (status !== 'granted') return;
                Location.watchPositionAsync(
                    { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
                    (loc) => {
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

    // Update route if needed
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
                                ...(geo.coordinates ?? []),
                                [incomingOffer.dropoff.lng, incomingOffer.dropoff.lat]
                            ]
                        });
                        cameraRef.current?.fitBounds(
                            [Math.max(incomingOffer.pickup.lng, incomingOffer.dropoff.lng), Math.max(incomingOffer.pickup.lat, incomingOffer.dropoff.lat)],
                            [Math.min(incomingOffer.pickup.lng, incomingOffer.dropoff.lng), Math.min(incomingOffer.pickup.lat, incomingOffer.dropoff.lat)],
                            [100, 100, 100, 100],
                            1000
                        );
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
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
        try {
            if (val) await goOnline(user?.vehicleId ?? '')
            else goOffline()
        } finally {
            setToggling(false)
        }
    }, [toggling, goOnline, goOffline, user])

    const statusLabel = isBusy ? 'En course' : isOnline ? 'Disponible' : 'Hors ligne'
    const statusColor = isBusy ? colors.warning : isOnline ? colors.primary : colors.textSecondary

    const s = useMemo(() => getStyles(colors, isDark, insets), [colors, isDark, insets]);

    return (
        <View style={[s.root, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />

            {isMapboxAvailable() ? (
                <Mapbox.MapView
                    style={StyleSheet.absoluteFill}
                    styleURL={isDark ? "mapbox://styles/mapbox/dark-v11" : "mapbox://styles/mapbox/light-v11"}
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
                    {routeGeometry && (
                        <Mapbox.ShapeSource id="routeSource" shape={routeGeometry}>
                            <Mapbox.LineLayer
                                id="routeFill"
                                style={{
                                    lineColor: colors.info,
                                    lineWidth: 6,
                                    lineJoin: 'round',
                                    lineCap: 'round',
                                    lineOpacity: 0.85,
                                }}
                            />
                        </Mapbox.ShapeSource>
                    )}
                    {incomingOffer && (
                        <>
                            <Mapbox.PointAnnotation id="pickup" coordinate={[incomingOffer.pickup.lng, incomingOffer.pickup.lat]}>
                                <View style={s.marker}><Typography style={{ fontSize: 28 }}>📍</Typography></View>
                            </Mapbox.PointAnnotation>
                            <Mapbox.PointAnnotation id="dropoff" coordinate={[incomingOffer.dropoff.lng, incomingOffer.dropoff.lat]}>
                                <View style={s.marker}><Typography style={{ fontSize: 28 }}>🏁</Typography></View>
                            </Mapbox.PointAnnotation>
                        </>
                    )}
                    {/* 🔥 Heatmap Overlay */}
                    {showHeatmap && heatmapGeoJSON?.features?.length > 0 && (
                        <Mapbox.ShapeSource id="heatmapSource" shape={heatmapGeoJSON as any}>
                            <Mapbox.CircleLayer
                                id="heatmapLayer"
                                style={{
                                    circleRadius: [
                                        "interpolate",
                                        ["linear"],
                                        ["get", "heat"],
                                        0, 10,
                                        100, 40
                                    ],
                                    circleColor: [
                                        "interpolate",
                                        ["linear"],
                                        ["get", "heat"],
                                        0, "#00FF00",
                                        50, "#FFFF00",
                                        80, "#FF8800",
                                        100, "#FF0000"
                                    ],
                                    circleOpacity: 0.7,
                                    circleBlur: 0.8
                                }}
                            />
                        </Mapbox.ShapeSource>
                    )}
                </Mapbox.MapView>
            ) : (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, alignItems: 'center', paddingTop: '40%' }]}>
                    <MapIcon size={48} color={colors.border} />
                    <Typography variant="bodyBold" color={colors.textSecondary} style={{ marginTop: 12 }}>
                        Carte non disponible
                    </Typography>
                </View>
            )}

            <View style={[s.uiOverlay, { paddingTop: insets.top + 10, paddingBottom: 110 }]}>
                <BlurBox intensity={90} tint={isDark ? "dark" : "light"} style={[s.header, { borderColor: isDark ? colors.border : 'rgba(255,255,255,0.8)' }]}>
                    <View style={s.headerLeft}>
                        <Typography variant="h3" style={{ fontWeight: '800' }}>Bonjour, {user?.firstName || 'Partenaire'}</Typography>
                        <View style={s.statusRow}>
                            <View style={[s.statusDot, { backgroundColor: statusColor }]} />
                            <Typography variant="micro" style={{ color: statusColor, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>{statusLabel}</Typography>
                        </View>
                    </View>
                    <View style={s.toggleContainer}>
                        <TouchableOpacity
                            style={{ marginRight: 12 }}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                                navigation.navigate('Notifications')
                            }}
                        >
                            <Bell size={22} color={colors.primary} />
                            <View style={{ position: 'absolute', top: -2, right: -2, width: 8, height: 8, borderRadius: 4, backgroundColor: 'red' }} />
                        </TouchableOpacity>
                        <Switch
                            value={isOnline || isBusy}
                            onValueChange={handleToggle}
                            disabled={isBusy || toggling}
                            trackColor={{ false: isDark ? '#334155' : '#CBD5E1', true: colors.primary + '40' }}
                            thumbColor={(isOnline || isBusy) ? colors.primary : isDark ? '#475569' : '#F8FAFC'}
                            ios_backgroundColor={isDark ? '#334155' : '#CBD5E1'}
                        />
                    </View>
                </BlurBox>

                <View style={s.topWidgets}>
                    <EarningsWidget />
                    <View style={s.heatmapToggleWrap}>
                        <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '800', textTransform: 'uppercase', marginBottom: 6 }}>
                            Demande Live
                        </Typography>
                        <Switch
                            value={showHeatmap}
                            onValueChange={setShowHeatmap}
                            trackColor={{ false: isDark ? '#334155' : '#CBD5E1', true: colors.danger + '80' }}
                            thumbColor={showHeatmap ? colors.danger : (isDark ? '#475569' : '#F8FAFC')}
                        />
                    </View>
                </View>

                <View style={s.bottomPanel}>
                    {hasOffer && <OfferCard />}
                    {isOnActiveRide && <ActiveTripCard />}

                    {!hasOffer && !isOnActiveRide && (
                        <Card variant="elevated" style={s.idleCard}>
                            <Typography variant="h2" style={{ marginBottom: 8, fontWeight: '900' }}>
                                {isOnline ? 'Prêt à rouler ? 🚗' : 'Déconnecté'}
                            </Typography>
                            <Typography variant="body" color={colors.textSecondary} style={{ textAlign: 'center', marginBottom: 24, lineHeight: 22 }}>
                                {isOnline ? 'Restez sur cette page pour recevoir des courses.' : 'Passez en ligne pour commencer à gagner.'}
                            </Typography>
                            <Button
                                label="Voir les demandes passagers"
                                leftIcon={<Megaphone size={18} color="#fff" />}
                                variant="primary"
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                                    navigation.navigate('TripRequests')
                                }}
                                style={{ width: '100%', height: 56 }}
                            />
                        </Card>
                    )}
                </View>
            </View>
        </View>
    )
}

// ── Styles ──────────────────────────────────────────────────────────────────

const cd = StyleSheet.create({
    wrap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
    track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
    bar: { height: '100%', borderRadius: 3 },
})

const oc = StyleSheet.create({
    card: { borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1 },
    fareRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    surgeBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
    routeWrap: { marginBottom: 10 },
    routeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    routeLine: { width: 2, height: 12, marginLeft: 4, marginVertical: 2 },
    btnRow: { flexDirection: 'row', gap: 10 },
    declineBtn: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
    acceptBtn: { flex: 2, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
})

const at = StyleSheet.create({
    card: { borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    btn: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
})

const ew = StyleSheet.create({
    card: {
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        alignItems: 'center',
        minWidth: 180,
    },
})

const getStyles = (colors: any, isDark: boolean, insets: any) => StyleSheet.create({
    root: { flex: 1 },
    uiOverlay: { ...StyleSheet.absoluteFillObject, paddingHorizontal: 20, justifyContent: 'space-between' },
    header: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, paddingVertical: 14, borderRadius: 24, overflow: 'hidden',
        borderWidth: 1,
    },
    headerLeft: { flex: 1 },
    statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
    toggleContainer: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12 },
    topWidgets: { marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
    heatmapToggleWrap: { 
        backgroundColor: colors.card,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: isDark ? '#334155' : '#E2E8F0',
        alignItems: 'center'
    },
    bottomPanel: { marginBottom: 12 },
    idleCard: {
        padding: 32, borderRadius: 40,
        alignItems: 'center',
    },
    marker: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
})

export default DriverDashboardScreen;
