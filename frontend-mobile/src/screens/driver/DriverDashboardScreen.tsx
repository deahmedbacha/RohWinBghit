/**
 * DriverDashboardScreen.tsx
 * Premium driver dashboard with full-screen map, glassmorphism header,
 * animated earnings bottom sheet, quick action pills, and heatmap overlay.
 *
 * UI/UX Pro Max: Liquid Glass style, Reanimated animations, Lucide icons
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import {
    View, StyleSheet, TouchableOpacity,
    Switch, ActivityIndicator, StatusBar,
    Platform, Alert,
} from 'react-native'
import {
    Map as MapIcon, Bell, Flame, Navigation,
    Send, Clock, TrendingUp, ChevronUp, ChevronDown,
    DollarSign, Zap, Lock
} from 'lucide-react-native'
import { useDriverEligibility } from '../../hooks/useDriverEligibility'
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox'
import * as Location from 'expo-location'
import * as Haptics from 'expo-haptics'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { spacing, radius, shadows, colors as DSColors, gradients } from '../../constants/theme'
import { useTheme } from '../../context/ThemeContext'
import { useDriverSession } from '../../hooks/useDriverSession'
import { useRideStore } from '../../store/rideStore'
import { useAuthStore } from '../../store/authStore'
import { Card, Button, Typography, Avatar, ListItem, Badge } from '../../components/index'
import BlurBox from '../../components/common/BlurBox'
import { VerificationBanner } from '../../components/shared/VerificationBanner'
import http from '../../services/http'
import { driverApi, earningsApi, heatmapApi } from '../../services/api'
import { socketSend, socketOn, socketOff } from '../../hooks/useSocket'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
    useSharedValue, useAnimatedStyle, withTiming,
    withRepeat, withSequence, Easing, interpolate,
    withSpring, runOnJS,
} from 'react-native-reanimated'

const ALGIERS: [number, number] = [3.0865, 36.7372]

const fmtDA = (da: number) => `${Math.round(da).toLocaleString('fr-DZ')} DA`
const fmtDist = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`

// ── Animated Status Dot ────────────────────────────────────────────────────────

function PulsingDot({ color, isActive }: { color: string; isActive: boolean }) {
    const pulse = useSharedValue(1)

    useEffect(() => {
        if (isActive) {
            pulse.value = withRepeat(
                withSequence(
                    withTiming(1.6, { duration: 800, easing: Easing.out(Easing.ease) }),
                    withTiming(1, { duration: 800, easing: Easing.in(Easing.ease) }),
                ),
                -1,
                false,
            )
        } else {
            pulse.value = withTiming(1)
        }
    }, [isActive])

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulse.value }],
        opacity: interpolate(pulse.value, [1, 1.6], [0.6, 0]),
    }))

    return (
        <View style={{ width: 12, height: 12, justifyContent: 'center', alignItems: 'center' }}>
            {isActive && (
                <Animated.View
                    style={[{
                        position: 'absolute', width: 12, height: 12,
                        borderRadius: 6, backgroundColor: color,
                    }, pulseStyle]}
                />
            )}
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
        </View>
    )
}

// ── Offer Countdown ────────────────────────────────────────────────────────────

function OfferCountdown({ expiresAt }: { expiresAt: number }) {
    const { colors } = useTheme()
    const [remaining, setRemaining] = useState(
        Math.max(0, Math.round((expiresAt - Date.now()) / 1000))
    )
    const progress = useSharedValue(remaining / 30)

    useEffect(() => {
        const id = setInterval(() => {
            const left = Math.max(0, Math.round((expiresAt - Date.now()) / 1000))
            setRemaining(left)
            progress.value = withTiming(left / 30, { duration: 900 })
            if (left === 0) clearInterval(id)
        }, 1000)
        return () => clearInterval(id)
    }, [expiresAt])

    const barStyle = useAnimatedStyle(() => ({
        width: `${progress.value * 100}%`,
    }))

    const color = remaining > 15 ? colors.success : remaining > 7 ? colors.warning : colors.danger

    return (
        <View style={cd.wrap}>
            <View style={[cd.track, { backgroundColor: colors.border }]}>
                <Animated.View style={[cd.bar, { backgroundColor: color }, barStyle]} />
            </View>
            <Typography variant="captionBold" style={{ color, minWidth: 30, textAlign: 'right' }}>{remaining}s</Typography>
        </View>
    )
}

// ── Offer Card ─────────────────────────────────────────────────────────────────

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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Zap size={20} color={colors.primary} />
                    <Typography variant="h3">Nouvelle course</Typography>
                </View>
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
                subtitle={`À ${fmtDist(distanceToPickupM)} · ${passenger.rating?.toFixed(1) ?? '5.0'}`}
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

// ── Active Trip Card ───────────────────────────────────────────────────────────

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
        enroute: { label: 'En route vers le passager', btn: "J'arrive", color: colors.info, variant: 'info', action: handleArrived },
        arrived: { label: 'Vous êtes arrivé(e) !', btn: 'Démarrer la course', color: colors.warning, variant: 'warning', action: handleStart },
        inprogress: { label: 'Course en cours...', btn: 'Terminer la course', color: colors.success, variant: 'success', action: handleComplete },
    }[step] as any

    return (
        <Card variant="elevated" style={[at.card, { borderColor: cfg.color }]}>
            <View style={at.header}>
                <Badge label={cfg.label} variant={cfg.variant} />
            </View>

            <ListItem
                left={<Avatar name={passenger?.firstName} size="sm" />}
                title={`${passenger?.firstName} ${passenger?.lastName}`}
                subtitle={`${passenger?.rating?.toFixed(1) ?? '5.0'}`}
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

// ── Earnings Bottom Card ───────────────────────────────────────────────────────

function EarningsCard() {
    const { colors, isDark } = useTheme()
    const [summaryData, setSummaryData] = useState<{ netDa: number; rideCount: number } | null>(null)
    const [weeklyData, setWeeklyData] = useState<{ date: string; netDa: number }[]>([])
    const [loading, setLoading] = useState(true)
    const [expanded, setExpanded] = useState(false)
    const [period, setPeriod] = useState<'today' | 'week'>('today')
    const expandAnim = useSharedValue(0)

    useEffect(() => {
        Promise.all([
            earningsApi.getSummary().then(r => {
                const d = r.data?.data ?? r.data
                setSummaryData({ netDa: d.netDa ?? 0, rideCount: d.rideCount ?? 0 })
            }).catch(() => {}),
            earningsApi.getWeekly().then(r => {
                const d = r.data?.data?.data ?? r.data?.data ?? []
                setWeeklyData(Array.isArray(d) ? d : [])
            }).catch(() => {}),
        ]).finally(() => setLoading(false))
    }, [])

    const toggleExpand = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        const next = !expanded
        setExpanded(next)
        expandAnim.value = withSpring(next ? 1 : 0, { damping: 18, stiffness: 120 })
    }

    const chartStyle = useAnimatedStyle(() => ({
        height: interpolate(expandAnim.value, [0, 1], [0, 180]),
        opacity: expandAnim.value,
        overflow: 'hidden' as const,
    }))

    const maxWeekly = Math.max(...weeklyData.map(d => d.netDa), 1)
    const DAY_LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

    return (
        <BlurBox
            intensity={85}
            tint={isDark ? "dark" : "light"}
            style={[ew.card, { borderColor: isDark ? colors.border : 'rgba(255,255,255,0.6)' }]}
        >
            <TouchableOpacity
                activeOpacity={0.8}
                onPress={toggleExpand}
                style={ew.cardHeader}
            >
                <View>
                    <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase' }}>
                        GAINS AUJOURD'HUI
                    </Typography>
                    {loading ? (
                        <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 8 }} />
                    ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
                            <Typography variant="h1" color={colors.primary} style={{ fontWeight: '900', fontSize: 28 }}>
                                {fmtDA(summaryData?.netDa ?? 0)}
                            </Typography>
                            <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '600' }}>
                                {summaryData?.rideCount ?? 0} courses
                            </Typography>
                        </View>
                    )}
                </View>
                <View style={[ew.expandBtn, { backgroundColor: colors.primaryDim }]}>
                    {expanded
                        ? <ChevronDown size={18} color={colors.primary} />
                        : <ChevronUp size={18} color={colors.primary} />
                    }
                </View>
            </TouchableOpacity>

            {/* Weekly chart (animated expand) */}
            <Animated.View style={chartStyle}>
                <View style={ew.periodRow}>
                    {(['today', 'week'] as const).map(p => (
                        <TouchableOpacity
                            key={p}
                            onPress={() => setPeriod(p)}
                            style={[
                                ew.periodBtn,
                                { backgroundColor: period === p ? colors.primary : 'transparent' }
                            ]}
                        >
                            <Typography
                                variant="micro"
                                color={period === p ? '#FFF' : colors.textSecondary}
                                style={{ fontWeight: '700' }}
                            >
                                {p === 'today' ? "Aujourd'hui" : 'Cette semaine'}
                            </Typography>
                        </TouchableOpacity>
                    ))}
                </View>
                {period === 'week' && weeklyData.length > 0 ? (
                    <View style={ew.chartContainer}>
                        {weeklyData.slice(-7).map((d, i) => {
                            const h = (d.netDa / maxWeekly) * 100
                            const dayIdx = new Date(d.date).getDay()
                            return (
                                <View key={i} style={ew.barCol}>
                                    <View style={ew.barWrapper}>
                                        <LinearGradient
                                            colors={[colors.primary, colors.primaryDark]}
                                            style={[ew.barFill, { height: `${Math.max(h, 4)}%` }]}
                                        />
                                    </View>
                                    <Typography variant="micro" color={colors.textMuted} style={{ fontSize: 9, marginTop: 4 }}>
                                        {DAY_LABELS[dayIdx] || ''}
                                    </Typography>
                                </View>
                            )
                        })}
                    </View>
                ) : (
                    <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                        <TrendingUp size={32} color={colors.primaryLight} />
                        <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 8 }}>
                            {summaryData?.rideCount ? `${fmtDA(summaryData.netDa)} gagnés aujourd'hui` : 'Aucune course aujourd\'hui'}
                        </Typography>
                    </View>
                )}
            </Animated.View>
        </BlurBox>
    )
}

// ── Quick Action Pills ─────────────────────────────────────────────────────────

function QuickActions() {
    const { colors, isDark } = useTheme()
    const navigation = useNavigation<any>()
    const eligibility = useDriverEligibility()

    // Publishing requires verified identity + admin-verified vehicle —
    // the pill stays visible but locked, explaining what's missing on tap
    const publishLocked = !eligibility.loading && !eligibility.canPublish

    const onPublishPress = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        if (!publishLocked) {
            navigation.navigate('PublishTrip')
            return
        }
        const missing: string[] = []
        if (!eligibility.identityVerified) missing.push('• Vérifier votre identité')
        if (!eligibility.hasVerifiedVehicle) missing.push(eligibility.hasVehicle
            ? '• Attendre la validation de votre véhicule par un administrateur'
            : '• Ajouter un véhicule avec photos')
        Alert.alert(
            'Publication verrouillée',
            `Pour publier un trajet, il vous reste :\n\n${missing.join('\n')}`,
            [
                { text: 'Plus tard', style: 'cancel' },
                !eligibility.identityVerified
                    ? { text: 'Vérifier mon identité', onPress: () => navigation.navigate('Verification', { screen: 'VerificationIntro' }) }
                    : { text: eligibility.hasVehicle ? 'Mes véhicules' : 'Ajouter un véhicule', onPress: () => navigation.navigate(eligibility.hasVehicle ? 'DriverVehicles' : 'AddVehicle') },
            ]
        )
    }

    const actions = [
        {
            label: 'Publier un trajet',
            icon: publishLocked ? Lock : Send,
            color: publishLocked ? colors.textSecondary : colors.success,
            bg: publishLocked ? (isDark ? colors.surfaceElevated : colors.lightGray) : colors.successLight,
            onPress: onPublishPress,
        },
        { label: 'Mes demandes', icon: Navigation, color: colors.info, bg: colors.infoLight, screen: 'TripRequests' },
        { label: 'Historique', icon: Clock, color: colors.textSecondary, bg: isDark ? colors.surfaceElevated : colors.lightGray, screen: 'TripManage' },
    ]

    return (
        <View style={qa.container}>
            {actions.map((a: any, i) => (
                <TouchableOpacity
                    key={i}
                    activeOpacity={0.7}
                    onPress={() => {
                        if (a.onPress) { a.onPress(); return }
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                        navigation.navigate(a.screen)
                    }}
                    style={[qa.pill, { backgroundColor: a.bg, borderColor: a.color + '30' }]}
                >
                    <a.icon size={14} color={a.color} />
                    <Typography variant="micro" color={a.color} style={{ fontWeight: '700', marginLeft: 6 }}>
                        {a.label}
                    </Typography>
                </TouchableOpacity>
            ))}
        </View>
    )
}

// ── Main Screen ────────────────────────────────────────────────────────────────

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
    const [heatmapData, setHeatmapData] = useState<any[]>([])
    const [showHeatmap, setShowHeatmap] = useState(false)
    const heatmapInterval = useRef<ReturnType<typeof setInterval> | null>(null)

    // HTTP polling for heatmap
    useEffect(() => {
        if (showHeatmap) {
            const fetchHeatmap = () => {
                heatmapApi.get()
                    .then(r => {
                        const data = r.data?.data ?? r.data ?? []
                        setHeatmapData(Array.isArray(data) ? data : [])
                    })
                    .catch(() => {})
            }
            fetchHeatmap()
            heatmapInterval.current = setInterval(fetchHeatmap, 30000)
        } else {
            setHeatmapData([])
            if (heatmapInterval.current) clearInterval(heatmapInterval.current)
        }
        return () => {
            if (heatmapInterval.current) clearInterval(heatmapInterval.current)
        }
    }, [showHeatmap])

    // Also listen to socket-based heatmap pushes
    useEffect(() => {
        const handler = (zones: any[]) => {
            if (showHeatmap) setHeatmapData(zones)
        }
        socketOn('heatmap:zones', handler)
        return () => socketOff('heatmap:zones', handler)
    }, [showHeatmap])

    // Actively render the visual boundary clusters
    const heatmapGeoJSON = useMemo(() => ({
        type: "FeatureCollection",
        features: heatmapData.map(zone => ({
            type: "Feature",
            properties: { heat: zone.intensity ?? zone.heat_score ?? 1 },
            geometry: {
                type: "Point",
                coordinates: [zone.longitude ?? zone.lng, zone.latitude ?? zone.lat]
            }
        }))
    }), [heatmapData])

    // Unread count for notification bell
    const [unreadCount, setUnreadCount] = useState(0)
    useEffect(() => {
        http.get('/users/notifications/unread-count')
            .then(r => setUnreadCount(r.data?.data?.count ?? 0))
            .catch(() => {})
    }, [])

    // Request location once
    useEffect(() => {
        ;(async () => {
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
            if (val) {
                // Check location permission first
                const { status } = await Location.requestForegroundPermissionsAsync()
                if (status !== 'granted') {
                    Alert.alert(
                        'Localisation requise',
                        "Vous devez autoriser l'accès à votre position pour passer en ligne.",
                        [{ text: 'OK' }]
                    )
                    setToggling(false)
                    return
                }
                // Get current GPS
                let loc
                try {
                    loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
                } catch {
                    Alert.alert('Erreur GPS', "Impossible d'obtenir votre position. Réessayez.")
                    setToggling(false)
                    return
                }
                // Call REST endpoint
                await driverApi.updateStatus({
                    online: true,
                    latitude: loc.coords.latitude,
                    longitude: loc.coords.longitude,
                }).catch(() => {})
                // Call WebSocket flow
                await goOnline(user?.vehicleId ?? '')
            } else {
                await driverApi.updateStatus({ online: false }).catch(() => {})
                goOffline()
            }
        } finally {
            setToggling(false)
        }
    }, [toggling, goOnline, goOffline, user])

    const statusLabel = isBusy ? 'En course' : isOnline ? 'Disponible' : 'Hors ligne'
    const statusColor = isBusy ? colors.warning : isOnline ? colors.success : colors.textSecondary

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
                                <View style={s.markerPickup}>
                                    <View style={s.markerDotGreen} />
                                </View>
                            </Mapbox.PointAnnotation>
                            <Mapbox.PointAnnotation id="dropoff" coordinate={[incomingOffer.dropoff.lng, incomingOffer.dropoff.lat]}>
                                <View style={s.markerDropoff}>
                                    <View style={s.markerDotRed} />
                                </View>
                            </Mapbox.PointAnnotation>
                        </>
                    )}
                    {/* Heatmap Overlay */}
                    {showHeatmap && heatmapGeoJSON?.features?.length > 0 && (
                        <Mapbox.ShapeSource id="heatmapSource" shape={heatmapGeoJSON as any}>
                            <Mapbox.CircleLayer
                                id="heatmapLayer"
                                style={{
                                    circleRadius: [
                                        "interpolate",
                                        ["linear"],
                                        ["get", "heat"],
                                        0, 12,
                                        5, 24,
                                        20, 40,
                                        100, 60
                                    ],
                                    circleColor: [
                                        "interpolate",
                                        ["linear"],
                                        ["get", "heat"],
                                        0, "#4ADE80",
                                        3, "#FACC15",
                                        8, "#F97316",
                                        15, "#EF4444"
                                    ],
                                    circleOpacity: 0.55,
                                    circleBlur: 0.9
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

            {/* UI Overlay */}
            <View style={[s.uiOverlay, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 90 }]}>
                {/* ── Top: Glassmorphism Header ── */}
                <BlurBox intensity={90} tint={isDark ? "dark" : "light"} style={[s.header, { borderColor: isDark ? colors.border : 'rgba(255,255,255,0.8)' }]}>
                    <View style={s.headerLeft}>
                        <Typography variant="h3" style={{ fontWeight: '800' }}>Bonjour, {user?.firstName || 'Partenaire'}</Typography>
                        <View style={s.statusRow}>
                            <PulsingDot color={statusColor} isActive={isOnline || isBusy} />
                            <Typography variant="micro" style={{ color: statusColor, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginLeft: 8 }}>{statusLabel}</Typography>
                        </View>
                    </View>
                    <View style={s.toggleContainer}>
                        {/* Heatmap toggle */}
                        <TouchableOpacity
                            style={[s.heatmapBtn, showHeatmap && { backgroundColor: colors.danger + '20', borderColor: colors.danger + '40' }]}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                                setShowHeatmap(!showHeatmap)
                            }}
                        >
                            <Flame size={16} color={showHeatmap ? colors.danger : colors.textMuted} />
                        </TouchableOpacity>
                        {/* Notification bell */}
                        <TouchableOpacity
                            style={s.bellBtn}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                                navigation.navigate('Notifications')
                            }}
                        >
                            <Bell size={20} color={colors.textPrimary} />
                            {unreadCount > 0 && (
                                <View style={s.bellBadge}>
                                    <Typography variant="micro" color="#FFF" style={{ fontSize: 8, fontWeight: '800' }}>
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </Typography>
                                </View>
                            )}
                        </TouchableOpacity>
                        {/* Online/Offline switch */}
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

                {/* ── Verification Banner ── */}
                <VerificationBanner />

                {/* ── Middle: Spacer to push content to edges ── */}
                <View style={{ flex: 1 }} />

                {/* ── Bottom: Offer/Trip/Idle + Quick Actions + Earnings ── */}
                <View style={s.bottomPanel}>
                    {hasOffer && <OfferCard />}
                    {isOnActiveRide && <ActiveTripCard />}

                    {!hasOffer && !isOnActiveRide && <QuickActions />}
                    <EarningsCard />
                </View>
            </View>
        </View>
    )
}

// ── Styles ──────────────────────────────────────────────────────────────────────

const cd = StyleSheet.create({
    wrap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
    track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
    bar: { height: '100%', borderRadius: 3 },
})

const oc = StyleSheet.create({
    card: { borderRadius: 20, padding: 20, marginBottom: 12, borderWidth: 1 },
    fareRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    routeWrap: { marginBottom: 10 },
    routeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    routeLine: { width: 2, height: 12, marginLeft: 4, marginVertical: 2 },
    btnRow: { flexDirection: 'row', gap: 10 },
})

const at = StyleSheet.create({
    card: { borderRadius: 20, padding: 20, marginBottom: 12, borderWidth: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
})

const ew = StyleSheet.create({
    card: {
        borderRadius: 24,
        padding: 20,
        borderWidth: 1,
        overflow: 'hidden',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    expandBtn: {
        width: 36, height: 36, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center',
    },
    periodRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 16,
        marginBottom: 12,
    },
    periodBtn: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
    },
    chartContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        height: 100,
        paddingTop: 8,
    },
    barCol: {
        flex: 1,
        alignItems: 'center',
    },
    barWrapper: {
        width: 18,
        height: 80,
        borderRadius: 9,
        backgroundColor: 'rgba(46,139,74,0.08)',
        justifyContent: 'flex-end',
        overflow: 'hidden',
    },
    barFill: {
        width: '100%',
        borderRadius: 9,
    },
})

const qa = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 12,
    },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 24,
        borderWidth: 1,
    },
})

const getStyles = (colors: any, isDark: boolean, insets: any) => StyleSheet.create({
    root: { flex: 1 },
    uiOverlay: { ...StyleSheet.absoluteFillObject, paddingHorizontal: 16, justifyContent: 'space-between' },
    header: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 18, paddingVertical: 14, borderRadius: 22, overflow: 'hidden',
        borderWidth: 1,
    },
    headerLeft: { flex: 1 },
    statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    toggleContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    heatmapBtn: {
        width: 36, height: 36, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center',
        backgroundColor: isDark ? colors.surfaceElevated : 'rgba(0,0,0,0.04)',
        borderWidth: 1, borderColor: colors.border + '40',
    },
    bellBtn: {
        width: 36, height: 36, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center',
        position: 'relative',
    },
    bellBadge: {
        position: 'absolute', top: 0, right: -2,
        minWidth: 16, height: 16, borderRadius: 8,
        backgroundColor: colors.danger,
        justifyContent: 'center', alignItems: 'center',
        paddingHorizontal: 3,
    },
    bottomPanel: { marginBottom: 4 },
    markerPickup: {
        width: 24, height: 24, borderRadius: 12,
        backgroundColor: colors.success + '30',
        justifyContent: 'center', alignItems: 'center',
    },
    markerDotGreen: {
        width: 12, height: 12, borderRadius: 6,
        backgroundColor: colors.success,
        borderWidth: 2, borderColor: '#FFF',
    },
    markerDropoff: {
        width: 24, height: 24, borderRadius: 12,
        backgroundColor: colors.danger + '30',
        justifyContent: 'center', alignItems: 'center',
    },
    markerDotRed: {
        width: 12, height: 12, borderRadius: 6,
        backgroundColor: colors.danger,
        borderWidth: 2, borderColor: '#FFF',
    },
})

export default DriverDashboardScreen;
