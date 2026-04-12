import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Animated, Easing, Platform, Dimensions, Linking, Alert } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import Mapbox, { MapboxCameraRef } from '../../services/mapbox';
import { ArrowLeft, Car, Phone, ShieldAlert, HeartPulse } from 'lucide-react-native';
import { Typography } from '../../components/common/Typography';
import { useTheme } from '../../context/ThemeContext';
import { useSocket, socketOn, socketOff } from '../../hooks/useSocket';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../../store/authStore';

const { width } = Dimensions.get('window');

const LiveTrackingScreen = () => {
    const { colors, isDark } = useTheme();
    const route = useRoute();
    const navigation = useNavigation<any>();
    const { bookingId, tripId, driverId, driverPhone } = route.params as any || {};

    const [driverLocation, setDriverLocation] = useState<{lat: number, lng: number, heading: number} | null>(null);
    const [eta, setEta] = useState<number>(0);
    const cameraRef = useRef<MapboxCameraRef>(null);
    const { user } = useAuthStore();

    // Smoother animation for the marker
    const markerCoordinate = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

    useEffect(() => {
        if (!user) return;

        const handleDriverLocation = (payload: any) => {
            console.log('[LiveTracking] Received driver location:', payload);
            
            setEta(payload.etaSec);
            setDriverLocation({
                lat: payload.lat,
                lng: payload.lng,
                heading: payload.heading || 0
            });

            // If it's the very first location we receive, center the map instantly
            if (!driverLocation) {
                setTimeout(() => {
                   cameraRef.current?.setCamera({
                       centerCoordinate: [payload.lng, payload.lat],
                       zoomLevel: 15,
                       animationDuration: 1000
                   });
                }, 500);
            }
        };

        socketOn('ride:driver_location', handleDriverLocation);

        return () => {
            socketOff('ride:driver_location', handleDriverLocation);
        };
    }, [user, driverLocation]);

    // Format ETA
    const formatEta = (sec: number) => {
        if (sec <= 0) return "En attente...";
        const m = Math.ceil(sec / 60);
        return m > 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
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

                {driverLocation && (
                    <SmoothCarMarker 
                        targetLat={driverLocation.lat}
                        targetLng={driverLocation.lng}
                        targetHeading={driverLocation.heading}
                        colors={colors}
                    />
                )}
            </Mapbox.MapView>

            {/* Back Button Overlay */}
            <View style={styles.header}>
                <TouchableOpacity 
                    onPress={() => navigation.goBack()} 
                    style={[styles.backButton, { backgroundColor: colors.surface }]}
                >
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
            </View>

            {/* Bottom Status Panel */}
            <View style={[styles.bottomPanel, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                <View style={[styles.etaBadge, { backgroundColor: colors.primary + '15' }]}>
                    <HeartPulse size={16} color={colors.primary} />
                    <Typography variant="bodyBold" color={colors.primary} style={{ marginLeft: 8 }}>
                        Live Tracking
                    </Typography>
                </View>

                <Typography variant="h2" style={{ fontWeight: '900', marginTop: 10 }}>
                    {driverLocation ? "Le chauffeur est en route" : "Acquisition du signal GPS..."}
                </Typography>
                <Typography variant="bodyMedium" color={colors.textSecondary} style={{ marginTop: 4 }}>
                    Temps estimé : <Typography variant="bodyBold" color={colors.textPrimary}>{formatEta(eta)}</Typography>
                </Typography>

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
                        <Typography variant="captionBold" style={{ marginLeft: 8 }}>Appeler</Typography>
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
                        <Typography variant="captionBold" color={colors.danger} style={{ marginLeft: 8 }}>SOS</Typography>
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
        zIndex: 10,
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
    actionsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 24,
        gap: 16,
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
