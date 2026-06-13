import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, Platform, Dimensions, Linking, Alert, Share } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import Mapbox, { MapboxCameraRef } from '../../services/mapbox';
import { ArrowLeft, Car, Phone, ShieldAlert, HeartPulse, Share2, LifeBuoy, MapPin, Flag, CheckCircle2 } from 'lucide-react-native';
import { Typography } from '../../components/common/Typography';
import { useTheme } from '../../context/ThemeContext';
import { useSocket, socketOn, socketOff } from '../../hooks/useSocket';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../../store/authStore';
import { tripsApi } from '../../services/api';
import http from '../../services/http';

const { width } = Dimensions.get('window');

const LiveTrackingScreen = () => {
    const { colors, isDark } = useTheme();
    const route = useRoute();
    const navigation = useNavigation<any>();
    const { bookingId, tripId, driverId, driverPhone } = route.params as any || {};

    useSocket();
    const [driverLocation, setDriverLocation] = useState<{lat: number, lng: number, heading: number} | null>(null);
    const [eta, setEta] = useState<number>(0);
    const [progress, setProgress] = useState<number>(0);
    const [remainingM, setRemainingM] = useState<number | null>(null);
    const [arrived, setArrived] = useState(false);
    const cameraRef = useRef<MapboxCameraRef>(null);
    const firstFixRef = useRef(false);
    const { user } = useAuthStore();

    // ── Trip (origin/destination) + route geometry ──────────────────────
    const { data: trip } = useQuery({
        queryKey: ['trip-detail', tripId],
        queryFn: async () => {
            const res = await tripsApi.getById(tripId);
            return res.data.data;
        },
        enabled: !!tripId,
    });

    const fromCoord: [number, number] | null = useMemo(() => {
        const lat = Number(trip?.from?.latitude), lng = Number(trip?.from?.longitude);
        return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
    }, [trip]);
    const toCoord: [number, number] | null = useMemo(() => {
        const lat = Number(trip?.to?.latitude), lng = Number(trip?.to?.longitude);
        return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
    }, [trip]);

    const { data: routeGeometry } = useQuery({
        queryKey: ['trip-route', tripId],
        queryFn: async () => {
            const r = await http.get('/rides/estimate', {
                params: {
                    pickupLat: fromCoord![1], pickupLng: fromCoord![0],
                    dropoffLat: toCoord![1], dropoffLng: toCoord![0],
                },
            });
            return r.data?.geometry || r.data?.data?.geometry || null;
        },
        enabled: !!fromCoord && !!toCoord,
        staleTime: Infinity,
    });

    // Fit the whole route once we know it
    useEffect(() => {
        if (!fromCoord || !toCoord) return;
        const t = setTimeout(() => {
            cameraRef.current?.fitBounds(
                [Math.max(fromCoord[0], toCoord[0]), Math.max(fromCoord[1], toCoord[1])],
                [Math.min(fromCoord[0], toCoord[0]), Math.min(fromCoord[1], toCoord[1])],
                [60, 60, 280, 60], // bottom padding for the panel
                800,
            );
        }, 600);
        return () => clearTimeout(t);
    }, [fromCoord, toCoord]);

    useEffect(() => {
        if (!user) return;

        const applyLocation = (payload: any) => {
            setEta(payload.etaSec ?? 0);
            if (typeof payload.progress === 'number') setProgress(payload.progress);
            if (typeof payload.remainingM === 'number') setRemainingM(payload.remainingM);
            setDriverLocation({
                lat: payload.lat,
                lng: payload.lng,
                heading: payload.heading || 0,
            });
            if (!firstFixRef.current) {
                firstFixRef.current = true;
                setTimeout(() => {
                    cameraRef.current?.setCamera({
                        centerCoordinate: [payload.lng, payload.lat],
                        zoomLevel: 12,
                        animationDuration: 1000,
                    });
                }, 400);
            }
        };

        // on-demand rides keep their event; scheduled trips use trip:driver_location
        const handleRideLocation = (payload: any) => applyLocation(payload);
        const handleTripLocation = (payload: any) => {
            if (payload?.tripId && tripId && payload.tripId !== tripId) return;
            applyLocation(payload);
        };
        const handleCompleted = (payload: any) => {
            if (payload?.tripId && tripId && payload.tripId !== tripId) return;
            setArrived(true);
            setProgress(1);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        };

        socketOn('ride:driver_location', handleRideLocation);
        socketOn('trip:driver_location', handleTripLocation);
        socketOn('trip:completed', handleCompleted);

        return () => {
            socketOff('ride:driver_location', handleRideLocation);
            socketOff('trip:driver_location', handleTripLocation);
            socketOff('trip:completed', handleCompleted);
        };
    }, [user, tripId]);

    const handleShare = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const res = await tripsApi.getShareLink(tripId);
            const url = res.data?.data?.url;
            if (url) {
                await Share.share({ message: `🚗 Suivez mon trajet en direct sur RohWinBghit :\n${url}` });
            }
        } catch (e: any) {
            Alert.alert('Suivi indisponible', e?.response?.data?.message || 'Le lien sera disponible une fois le trajet démarré.');
        }
    };

    // Format ETA
    const formatEta = (sec: number) => {
        if (sec <= 0) return "En attente...";
        const m = Math.ceil(sec / 60);
        return m > 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
    };
    const formatKm = (m: number | null) => {
        if (m === null) return null;
        return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
    };

    // Smooth Car Marker Component optimized for Mapbox
    const SmoothCarMarker = ({ targetLat, targetLng, targetHeading, colors }: any) => {
        const [currentLoc, setCurrentLoc] = useState({ lat: targetLat, lng: targetLng, heading: targetHeading });
        const animRef = useRef<any>(null);

        useEffect(() => {
            let start = Date.now();
            const startLat = currentLoc.lat;
            const startLng = currentLoc.lng;
            let startHeading = currentLoc.heading;

            // Normalize heading for shortest rotation
            let diff = targetHeading - startHeading;
            if (diff > 180) startHeading += 360;
            if (diff < -180) startHeading -= 360;

            const duration = 2000; // 2 seconds to match backend interval

            const animate = () => {
                const now = Date.now();
                const progress = Math.min((now - start) / duration, 1);

                // easeOutQuad
                const easeProgress = progress * (2 - progress);

                const newLat = startLat + (targetLat - startLat) * easeProgress;
                const newLng = startLng + (targetLng - startLng) * easeProgress;
                const newHeading = startHeading + (targetHeading - startHeading) * easeProgress;

                setCurrentLoc({ lat: newLat, lng: newLng, heading: newHeading });

                if (progress < 1) {
                    animRef.current = requestAnimationFrame(animate);
                }
            };

            cancelAnimationFrame(animRef.current);
            animRef.current = requestAnimationFrame(animate);

            return () => cancelAnimationFrame(animRef.current);
        }, [targetLat, targetLng, targetHeading]);

        return (
            <Mapbox.PointAnnotation
                id="carTracker"
                coordinate={[currentLoc.lng, currentLoc.lat]}
            >
                <View style={styles.carMarkerContainer}>
                    <View style={[styles.carMarker, { backgroundColor: colors.textPrimary, transform: [{ rotate: `${currentLoc.heading}deg` }] }]}>
                        <Car color={colors.surface} size={22} style={{ transform: [{ rotate: `-${currentLoc.heading}deg` }] }}/>
                    </View>
                    <View style={styles.headlightLeft} />
                    <View style={styles.headlightRight} />
                </View>
            </Mapbox.PointAnnotation>
        );
    };

    const pct = Math.round((arrived ? 1 : progress) * 100);

    return (
        <View style={styles.container}>
            <Mapbox.MapView
                style={StyleSheet.absoluteFillObject}
                styleURL={isDark ? "mapbox://styles/mapbox/dark-v11" : "mapbox://styles/mapbox/light-v11"}
                logoEnabled={false}
                attributionEnabled={false}
            >
                <Mapbox.Camera
                    ref={cameraRef}
                    defaultSettings={{ centerCoordinate: [3.04197, 36.7525], zoomLevel: 10 }}
                />

                {/* Full route line origin → destination */}
                {routeGeometry && (
                    <Mapbox.ShapeSource id="liveTripRoute" shape={routeGeometry}>
                        <Mapbox.LineLayer
                            id="liveTripRouteCasing"
                            style={{ lineColor: colors.primary + '40', lineWidth: 9, lineJoin: 'round', lineCap: 'round' }}
                        />
                        <Mapbox.LineLayer
                            id="liveTripRouteLayer"
                            style={{ lineColor: colors.primary, lineWidth: 4.5, lineJoin: 'round', lineCap: 'round' }}
                        />
                    </Mapbox.ShapeSource>
                )}

                {/* Origin / destination markers */}
                {fromCoord && (
                    <Mapbox.PointAnnotation id="tripOrigin" coordinate={fromCoord}>
                        <View style={[styles.endpointDot, { backgroundColor: colors.primary, borderColor: '#FFF' }]} />
                    </Mapbox.PointAnnotation>
                )}
                {toCoord && (
                    <Mapbox.PointAnnotation id="tripDestination" coordinate={toCoord}>
                        <View style={[styles.flagMarker, { backgroundColor: '#FFF' }]}>
                            <Flag size={14} color="#DC2626" fill="#DC2626" />
                        </View>
                    </Mapbox.PointAnnotation>
                )}

                {driverLocation && !arrived && (
                    <SmoothCarMarker
                        targetLat={driverLocation.lat}
                        targetLng={driverLocation.lng}
                        targetHeading={driverLocation.heading}
                        colors={colors}
                    />
                )}
            </Mapbox.MapView>

            {/* Header overlay: back + share */}
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={[styles.backButton, { backgroundColor: colors.surface }]}
                >
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={handleShare}
                    style={[styles.backButton, { backgroundColor: colors.primary }]}
                >
                    <Share2 size={22} color="#FFF" />
                </TouchableOpacity>
            </View>

            {/* Bottom Status Panel */}
            <View style={[styles.bottomPanel, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                <View style={[styles.etaBadge, { backgroundColor: arrived ? '#22c55e20' : colors.primary + '15' }]}>
                    {arrived ? <CheckCircle2 size={16} color="#22c55e" /> : <HeartPulse size={16} color={colors.primary} />}
                    <Typography variant="bodyBold" color={arrived ? '#22c55e' : colors.primary} style={{ marginLeft: 8 }}>
                        {arrived ? 'Trajet terminé' : 'Live Tracking'}
                    </Typography>
                </View>

                <Typography variant="h2" style={{ fontWeight: '900', marginTop: 10 }}>
                    {arrived ? 'Bien arrivé ✓' : driverLocation ? 'Trajet en cours' : 'Acquisition du signal GPS...'}
                </Typography>

                {/* Route summary */}
                {trip && (
                    <View style={styles.routeRow}>
                        <MapPin size={13} color={colors.primary} />
                        <Typography variant="caption" color={colors.textSecondary} numberOfLines={1} style={{ flex: 1, marginLeft: 6 }}>
                            {trip?.from?.city || 'Départ'}  →  {trip?.to?.city || 'Arrivée'}
                        </Typography>
                    </View>
                )}

                {/* Progress bar */}
                <View style={styles.progressWrap}>
                    <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: arrived ? '#22c55e' : colors.primary }]} />
                        {!arrived && pct > 0 && pct < 100 && (
                            <View style={[styles.progressCar, { left: `${Math.min(pct, 96)}%` }]}>
                                <Car size={14} color={colors.primary} />
                            </View>
                        )}
                    </View>
                    <View style={styles.progressMeta}>
                        <Typography variant="micro" color={colors.textMuted}>{pct}%</Typography>
                        <Typography variant="micro" color={colors.textMuted}>
                            {arrived ? 'Destination atteinte' : remainingM !== null ? `${formatKm(remainingM)} restants • ${formatEta(eta)}` : `ETA : ${formatEta(eta)}`}
                        </Typography>
                    </View>
                </View>

                <View style={styles.actionsRow}>
                    <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            if (driverPhone) {
                                Linking.openURL(`tel:${driverPhone}`);
                            } else {
                                Alert.alert('Information', 'Numéro indisponible.');
                            }
                        }}
                    >
                        <Phone size={20} color={colors.textPrimary} />
                        <Typography variant="captionBold" style={{ marginLeft: 6 }}>Appeler</Typography>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.danger + '15', borderColor: 'transparent' }]}
                        onPress={() => {
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                            Alert.alert(
                                "SOS Urgences",
                                "Sélectionnez le service d'urgence à appeler :",
                                [
                                    { text: "Annuler", style: "cancel" },
                                    { text: "Police (1548)", onPress: () => Linking.openURL(`tel:1548`) },
                                    { text: "Protection Civile (14)", onPress: () => Linking.openURL(`tel:14`) }
                                ]
                            );
                        }}
                    >
                        <ShieldAlert size={20} color={colors.danger} />
                        <Typography variant="captionBold" color={colors.danger} style={{ marginLeft: 6 }}>SOS</Typography>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            navigation.navigate('ContactSupport');
                        }}
                    >
                        <LifeBuoy size={20} color={colors.textPrimary} />
                        <Typography variant="captionBold" style={{ marginLeft: 6 }}>Aide</Typography>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        position: 'absolute',
        top: Platform.OS === 'ios' ? 60 : 40,
        left: 20,
        right: 20,
        zIndex: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    backButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 5,
    },
    endpointDot: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 3,
    },
    flagMarker: {
        width: 30,
        height: 30,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    carMarkerContainer: {
        width: 44,
        height: 44,
        justifyContent: 'center',
        alignItems: 'center',
    },
    carMarker: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 8,
        zIndex: 2,
    },
    headlightLeft: {
        position: 'absolute',
        top: -10,
        left: 8,
        width: 15,
        height: 30,
        backgroundColor: 'rgba(255,255,0,0.3)',
        borderTopLeftRadius: 10,
        borderTopRightRadius: 10,
        transform: [{ perspective: 50 }, { rotateX: '45deg' }],
        zIndex: 1,
    },
    headlightRight: {
        position: 'absolute',
        top: -10,
        right: 8,
        width: 15,
        height: 30,
        backgroundColor: 'rgba(255,255,0,0.3)',
        borderTopLeftRadius: 10,
        borderTopRightRadius: 10,
        transform: [{ perspective: 50 }, { rotateX: '45deg' }],
        zIndex: 1,
    },
    bottomPanel: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 24,
        paddingBottom: Platform.OS === 'ios' ? 40 : 24,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        borderTopWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 20,
    },
    etaBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    routeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 6,
    },
    progressWrap: {
        marginTop: 16,
    },
    progressTrack: {
        height: 8,
        borderRadius: 4,
        overflow: 'visible',
        position: 'relative',
    },
    progressFill: {
        height: '100%',
        borderRadius: 4,
    },
    progressCar: {
        position: 'absolute',
        top: -16,
        marginLeft: -7,
    },
    progressMeta: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 6,
    },
    actionsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20,
        gap: 10,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        borderRadius: 16,
        borderWidth: 1,
    }
});

export default LiveTrackingScreen;
