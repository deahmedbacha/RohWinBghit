import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    Alert,
    Platform,
    Animated,
    StatusBar,
} from 'react-native';
import { formatDateDDMonth } from '../../utils/date';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import {
    ChevronRight,
    MessageCircle,
    ArrowLeftRight,
    ChevronDown,
    ChevronUp,
    Navigation as NavIcon,
    Bus,
    ArrowLeft,
    Users,
    MapPin,
    Star,
    ArrowRight,
    Minus,
    Plus,
    X,
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { LinearGradient } from 'expo-linear-gradient';
import { colors as AppColors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useTheme } from '../../context/ThemeContext';


import { Card, Modal, Button, Avatar, Badge, Section, ListItem } from '../../components/index';
import { LoadingState, ErrorState } from '../../components/common/States';
import { tripsApi, reviewsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox';
import MapView, { Marker as MapsMarker, Polyline as MapsPolyline } from 'react-native-maps';
import http from '../../services/http';
import { WILAYAS } from '../../constants/wilayas';

const { width, height } = Dimensions.get('window');



const TripDetailsScreen = () => {
    const { colors, isDark } = useTheme();


    const route = useRoute();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const isAuthenticated = useAuthStore(state => state.isAuthenticated);
    const { identityStatus, showVerificationModal } = useUserStore();
    const { tripId, searchFromCity } = (route.params as { tripId: string, searchFromCity?: string }) || {};

    const [seats, setSeats] = useState(1);
    const scrollY = useRef(new Animated.Value(0)).current;
    const cameraRef = useRef<MapboxCameraRef>(null);
    const [routeGeometry, setRouteGeometry] = useState<any>(null);

    const { data: trip, isLoading, isError, refetch } = useQuery({
        queryKey: ['trip-details', tripId],
        queryFn: async () => {
            const response = await tripsApi.getById(tripId);
            return response.data.data;
        },
        enabled: !!tripId,
    });

    const boardingWaypointId = useMemo(() => {
        if (!trip || !searchFromCity) return null;
        const match = trip.waypoints?.find((wp: any) =>
            wp.cityName?.toLowerCase().trim() === searchFromCity.toLowerCase().trim()
        );
        return match ? match.id : null;
    }, [trip, searchFromCity]);

    const [seatsModalVisible, setSeatsModalVisible] = useState(false);

    const { data: reviews } = useQuery({
        queryKey: ['reviews', trip?.driverId],
        enabled: !!trip?.driverId,
        queryFn: async () => {
            const response = await reviewsApi.getByUser(trip.driverId);
            const data = response.data?.data || response.data;
            return Array.isArray(data) ? data : [];
        },
    });

    // The API returns the 20 latest reviews
    const driverRating = useMemo(() => {
        const ratings = (reviews ?? []).map((r: { ratings?: { overall?: number } }) => Number(r.ratings?.overall)).filter((n: number) => n > 0);
        if (!ratings.length) return reviews ? "Pas encore d'avis" : undefined;
        const average = ratings.reduce((sum: number, n: number) => sum + n, 0) / ratings.length;
        return `${average.toFixed(1)}/5 (${ratings.length >= 20 ? '20 derniers' : ratings.length} avis)`;
    }, [reviews]);

    // --- Safe Coordinates Parser ---
    const sfLng = parseFloat(trip?.from?.longitude);
    const sfLat = parseFloat(trip?.from?.latitude);
    const stLng = parseFloat(trip?.to?.longitude);
    const stLat = parseFloat(trip?.to?.latitude);
    const hasFrom = !isNaN(sfLng) && !isNaN(sfLat);
    const hasTo = !isNaN(stLng) && !isNaN(stLat);

    // --- Geolocation & Route Handling ---
    useEffect(() => {
        if (!trip || !isMapboxAvailable()) return;

        const fromCoords = hasFrom ? [sfLng, sfLat] : null;
        const toCoords = hasTo ? [stLng, stLat] : null;

        if (fromCoords && toCoords) {
            // 1. Fit Camera
            setTimeout(() => {
                cameraRef.current?.fitBounds(
                    [Math.max(fromCoords[0], toCoords[0]), Math.max(fromCoords[1], toCoords[1])],
                    [Math.min(fromCoords[0], toCoords[0]), Math.min(fromCoords[1], toCoords[1])],
                    [insets.top + 20, 30, 60, 30],
                    1000
                );
            }, 500);

            // 2. Fetch Route Geometry
            const fetchRoute = async () => {
                try {
                    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${fromCoords.join(',')};${toCoords.join(',')}?geometries=geojson&access_token=${process.env.EXPO_PUBLIC_MAPBOX_TOKEN}`;
                    const res = await fetch(url);
                    const data = await res.json();
                    if (data.routes && data.routes[0]) {
                        setRouteGeometry(data.routes[0].geometry);
                    }
                } catch (e) {
                    console.warn("[TripDetails] Route fetch failed", e);
                }
            };
            fetchRoute();
        }
    }, [trip, hasFrom, hasTo, sfLng, sfLat, stLng, stLat]);

    const getAvailableSeats = (t: any) => {
        if (!t) return 0;
        return t.availableSeats ?? t.seats?.available ?? 0;
    };

    const formatDuration = (minutes: number) => {
        if (!minutes) return "–";
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
    };

    const currentUser = useAuthStore(state => state.user);

    const handleBooking = () => {
        console.log("[TripDetails] handleBooking triggered", { isAuthenticated, identityStatus, tripId, boardingWaypointId });
        
        if (!isAuthenticated) {
            console.log("[TripDetails] User not authenticated");
            Alert.alert(
                'Connexion requise',
                'Veuillez vous connecter pour réserver votre trajet.',
                [{ text: 'Plus tard', style: 'cancel' }, { text: 'Se connecter', onPress: () => navigation.navigate('Login') }]
            );
            return;
        }

        if (currentUser && trip && String(trip.driverId) === String(currentUser.id)) {
            Alert.alert('Action impossible', 'Vous ne pouvez pas réserver votre propre trajet.');
            return;
        }

        console.log("[TripDetails] Navigating to Booking screen", { tripId, seats, boardingWaypointId });
        navigation.navigate('Booking', { tripId, seats, trip, boardingWaypointId });
    };

    const displayWaypoints = trip?.waypoints?.sort((a: any, b: any) => a.stopOrder - b.stopOrder) || [];

    if (isLoading) return <LoadingState message="Chargement du trajet..." />;
    if (isError || !trip) return <ErrorState message="Oups! Trajet introuvable." onRetry={refetch} />;

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />


            {/* --- MAP HEADER AREA --- */}
            <View style={styles.mapContainer}>
                {isMapboxAvailable() ? (
                    <Mapbox.MapView
                        style={StyleSheet.absoluteFill}
                        styleURL={isDark ? "mapbox://styles/mapbox/dark-v11" : "mapbox://styles/mapbox/light-v11"}
                        logoEnabled={false}

                        attributionEnabled={false}
                    >
                        <Mapbox.Camera ref={cameraRef} />

                        {/* Route Line */}
                        {routeGeometry && (
                            <Mapbox.ShapeSource id="routeSource" shape={routeGeometry}>
                                <Mapbox.LineLayer
                                    id="routeShadow"
                                    style={{
                                        lineColor: colors.primary,
                                        lineWidth: 10,
                                        lineCap: 'round',
                                        lineJoin: 'round',
                                        lineOpacity: 0.15,
                                        lineBlur: 6,
                                    }}
                                />
                                <Mapbox.LineLayer
                                    id="routeFill"
                                    style={{
                                        lineColor: colors.primary,
                                        lineWidth: 5,
                                        lineCap: 'round',
                                        lineJoin: 'round',
                                        lineOpacity: 1,
                                    }}
                                />
                            </Mapbox.ShapeSource>
                        )}

                        {/* From Marker */}
                        {hasFrom && (
                            <Mapbox.PointAnnotation id="departure" coordinate={[sfLng, sfLat]}>
                                <View style={styles.mapMarkerContainer}>
                                    <View style={[styles.markerLabel, { backgroundColor: colors.surface }]}>
                                        <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: '800' }}>{trip.from?.city}</Typography>
                                    </View>
                                    <View style={[styles.markerDot, { borderColor: colors.primary, backgroundColor: colors.primary + '30' }]} />
                                </View>
                            </Mapbox.PointAnnotation>
                        )}


                        {/* Destination Marker */}
                        {hasTo && (
                            <Mapbox.PointAnnotation id="arrival" coordinate={[stLng, stLat]}>
                                <View style={styles.mapMarkerContainer}>
                                    <View style={[styles.markerLabelDest, { backgroundColor: colors.primary }]}>
                                        <Typography variant="micro" style={{ fontWeight: '800', color: 'white' }}>{trip.to?.city}</Typography>
                                    </View>
                                    <View style={[styles.destTip, { borderTopColor: colors.primary }]} />
                                </View>
                            </Mapbox.PointAnnotation>
                        )}


                        {/* Waypoint Markers */}
                        {displayWaypoints.map((wp: any) => {
                            const wpLng = parseFloat(wp.longitude);
                            const wpLat = parseFloat(wp.latitude);
                            return !isNaN(wpLng) && !isNaN(wpLat) ? (
                                <Mapbox.PointAnnotation key={`wp-${wp.id}`} id={`wp-${wp.id}`} coordinate={[wpLng, wpLat]}>
                                    <View style={styles.mapMarkerContainer}>
                                        <View style={[styles.markerLabel, { borderColor: colors.warning, borderWidth: 1 }]} >
                                            <Typography variant="micro" style={{ fontWeight: '800', color: colors.warning }}>{wp.cityName}</Typography>
                                        </View>
                                        <View style={[styles.markerDot, { borderColor: colors.warning }]} />
                                    </View>
                                </Mapbox.PointAnnotation>
                            ) : null;
                        })}
                    </Mapbox.MapView>
                ) : (
                    <MapView
                        style={StyleSheet.absoluteFill}
                        initialRegion={
                            hasFrom && hasTo
                                ? {
                                      latitude: (sfLat + stLat) / 2 - ((Math.abs(sfLat - stLat) * 0.5)), // shift center down to appear higher
                                      longitude: (sfLng + stLng) / 2,
                                      latitudeDelta: Math.max(Math.abs(sfLat - stLat) * 2.5, 0.1),
                                      longitudeDelta: Math.max(Math.abs(sfLng - stLng) * 2.5, 0.1),
                                  }
                                : undefined
                        }
                    >
                        {hasFrom && (
                            <MapsMarker coordinate={{ latitude: sfLat, longitude: sfLng }}>
                                <View style={styles.mapMarkerContainer}>
                                    <View style={[styles.markerLabel, { backgroundColor: colors.surface }]}>
                                        <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: '800' }}>{trip.from?.city}</Typography>
                                    </View>
                                    <View style={[styles.markerDot, { borderColor: isDark ? colors.border : colors.textPrimary, backgroundColor: colors.surface }]} />
                                </View>
                            </MapsMarker>
                        )}

                        {hasTo && (
                            <MapsMarker coordinate={{ latitude: stLat, longitude: stLng }}>
                                <View style={styles.mapMarkerContainer}>
                                    <View style={[styles.markerLabelDest, { backgroundColor: colors.textPrimary }]}>
                                        <Typography variant="micro" style={{ fontWeight: '800', color: 'white' }}>{trip.to?.city}</Typography>
                                    </View>
                                    <View style={[styles.destTip, { borderTopColor: colors.textPrimary }]} />
                                </View>
                            </MapsMarker>
                        )}

                        {hasFrom && hasTo && (
                            <MapsPolyline 
                                coordinates={[
                                    { latitude: sfLat, longitude: sfLng },
                                    { latitude: stLat, longitude: stLng }
                                ]} 
                                strokeColor={colors.primary} 
                                strokeWidth={4} 
                            />
                        )}
                    </MapView>
                )}

                {/* Gradient fade at bottom of map */}
                <LinearGradient
                    colors={['transparent', isDark ? 'rgba(39,39,42,0.9)' : 'rgba(255,255,255,0.9)', colors.surface]}
                    style={styles.mapGradient}
                    pointerEvents="none"
                />
            </View>

            {/* --- SLIDING CONTENT --- */}
            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
            >
                <View style={[styles.contentCard, { backgroundColor: colors.surface, shadowColor: isDark ? '#000' : colors.textPrimary }]}>
                    <View style={[styles.dragHandle, isDark && { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
                    {/* Price Header */}
                    <View style={styles.priceHeader}>
                        <View style={styles.badgeRow}>
                            {trip.status === 'cancelled' ? (
                                <View style={[styles.cheapestBadge, { backgroundColor: '#FEE2E2', borderColor: '#FECACA' }]}>
                                    <Typography variant="micro" style={{ color: '#EF4444', fontWeight: '800' }}>ANNULÉ</Typography>
                                </View>
                            ) : (getAvailableSeats(trip) <= 0 || trip.status === 'completed' || trip.status === 'full') ? (
                                <View style={[styles.cheapestBadge, { backgroundColor: '#FEE2E2', borderColor: '#FECACA' }]}>
                                    <Typography variant="micro" style={{ color: '#EF4444', fontWeight: '800' }}>COMPLET</Typography>
                                </View>
                            ) : (
                                <View style={[styles.cheapestBadge, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30' }]}>
                                    <Typography variant="micro" style={{ color: colors.primary, fontWeight: '800' }}>PRIX LE PLUS BAS</Typography>
                                </View>
                            )}
                        </View>
                        <Typography variant="hero" style={{ color: colors.textPrimary, fontWeight: '900' }}>
                            {trip.pricing?.perSeat} <Typography variant="bodyMedium" color={colors.textSecondary}>DA</Typography>
                        </Typography>
                    </View>


                    {/* Quick Journey Details */}
                    <View style={styles.journeySummary}>
                        <View style={styles.timeBlock}>
                            <View style={[styles.dateBadge, { backgroundColor: colors.primary + '15' }]}>
                                <Typography variant="micro" style={[styles.dateBadgeText, { color: colors.primary }]}>
                                    {formatDateDDMonth(trip.departure?.time || trip.departure_time)}
                                </Typography>
                            </View>

                            <Typography variant="h2" style={{ color: colors.textPrimary, fontWeight: '900' }}>
                                {trip.departure?.time ? format(new Date(trip.departure.time), 'HH:mm') : '13:40'}
                            </Typography>
                            {(() => {
                                const wilaya = WILAYAS.find(w => parseInt(w.code) === trip.from?.wilayaId);
                                const wilayaName = wilaya ? wilaya.name : (trip.from?.city === 'Ma position actuelle' ? 'Position' : trip.from?.city);
                                const rawCity = trip.from?.city;
                                const preciseName = rawCity === 'Ma position actuelle' ? null : rawCity;
                                const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                                
                                return (
                                    <View style={{ flex: 1 }}>
                                        <Typography variant="bodyBold" style={{ fontWeight: '800', color: colors.textPrimary }}>{wilayaName}</Typography>
                                        {showsPrecise && (
                                            <Typography variant="micro" color={colors.textSecondary} style={{ marginTop: -4 }}>
                                                ({preciseName})
                                            </Typography>
                                        )}
                                    </View>
                                );
                            })()}
                        </View>

                        <View style={styles.durationLineWrap}>
                            <View style={[styles.durationBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '700' }}>
                                    {formatDuration(trip.distance?.durationMinutes)}
                                </Typography>
                            </View>
                            <View style={[styles.dashLine, { backgroundColor: colors.border }]} />
                        </View>


                        <View style={[styles.timeBlock, { alignItems: 'flex-end', flex: 1 }]}>
                            <Typography variant="micro" color={colors.textSecondary} style={{ marginBottom: 4 }}>Arrivée estimée</Typography>
                            <Typography variant="h2" style={{ color: colors.textPrimary, fontWeight: '900' }}>
                                {trip.arrival?.time ? format(new Date(trip.arrival.time), 'HH:mm') : '20:40'}
                            </Typography>
                            {(() => {
                                const wilaya = WILAYAS.find(w => parseInt(w.code) === trip.to?.wilayaId);
                                const wilayaName = wilaya ? wilaya.name : (trip.to?.city === 'Ma position actuelle' ? 'Position' : trip.to?.city);
                                const rawCity = trip.to?.city;
                                const preciseName = rawCity === 'Ma position actuelle' ? null : rawCity;
                                const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                                
                                return (
                                    <View style={{ alignItems: 'flex-end', flex: 1 }}>
                                        <Typography variant="bodyBold" style={{ fontWeight: '800', color: colors.textPrimary }} align="right">{wilayaName}</Typography>
                                        {showsPrecise && (
                                            <Typography variant="micro" color={colors.textSecondary} style={{ marginTop: -4 }} align="right">
                                                ({preciseName})
                                            </Typography>
                                        )}
                                    </View>
                                );

                            })()}
                        </View>
                    </View>

                    {/* Action Chips */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        <TouchableOpacity style={[styles.actionChip, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={() => setSeatsModalVisible(true)}>
                            <Users size={16} color={colors.textSecondary} />
                            <Typography variant="captionBold" style={{ color: colors.textPrimary }}>{seats} passager{seats > 1 ? 's' : ''}</Typography>
                            <ChevronDown size={14} color={colors.textSecondary} />
                        </TouchableOpacity>

                        <View style={[styles.actionChip, { backgroundColor: colors.background, borderColor: colors.border }]}>
                            <Typography variant="captionBold" style={{ color: colors.textPrimary }}>Détails</Typography>
                            <ChevronUp size={14} color={colors.textSecondary} />
                        </View>

                    </ScrollView>

                    {/* Itinerary Timeline */}
                    <View style={styles.timelineSection}>
                        {/* Start */}
                        <View style={styles.timelineItem}>
                            <View style={[styles.itineryLine, { backgroundColor: colors.primary + '30' }]} />
                            <View style={[styles.timelineIcon, { backgroundColor: colors.primary }]}>
                                <Bus size={20} color="#FFFFFF" />
                            </View>

                            <View style={styles.itineraryText}>
                                {(() => {
                                    const wilaya = WILAYAS.find(w => parseInt(w.code) === trip.from?.wilayaId);
                                    const wilayaName = wilaya ? wilaya.name : trip.from?.city;
                                    const preciseName = trip.from?.city;
                                    const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                                    
                                    return (
                                        <View>
                                            <Typography variant="bodyBold" style={{ color: colors.textPrimary }}>
                                                {wilayaName}{showsPrecise ? ` (${preciseName})` : ''}
                                            </Typography>
                                            <Typography variant="micro" color={colors.textSecondary}>
                                                Départ • {trip.departure?.time ? format(new Date(trip.departure.time), 'HH:mm') : '13:40'}
                                            </Typography>
                                        </View>
                                    );

                                })()}
                            </View>
                        </View>

                        {/* Waypoints Middle */}
                        {displayWaypoints.map((wp: any, index: number) => (
                            <View key={`wp-${wp.id}`} style={styles.timelineItem}>
                                <View style={[styles.itineryLine, { backgroundColor: colors.primary + '30' }]} />
                                <View style={[styles.timelineIcon, { backgroundColor: colors.surface, borderColor: colors.warning, borderWidth: 2 }]}>
                                    <ArrowLeftRight size={20} color={colors.warning} />
                                </View>
                                <Card variant="outlined" style={{ flex: 1, padding: spacing.md, borderRadius: radius.lg }}>
                                    <Typography variant="bodyBold" style={{ color: colors.textPrimary }}>{wp.cityName}</Typography>
                                    <Typography variant="micro" color={colors.textSecondary}>Arrêt régulier</Typography>
                                </Card>
                            </View>

                        ))}

                        {/* End */}
                        <View style={styles.timelineItem}>
                            <View style={[styles.timelineIcon, { backgroundColor: colors.primary + '15', borderColor: colors.primary, borderWidth: 2 }]}>
                                <MapPin size={20} color={colors.primary} />
                            </View>

                            <View style={styles.itineraryText}>
                                {(() => {
                                    const wilaya = WILAYAS.find(w => parseInt(w.code) === trip.to?.wilayaId);
                                    const wilayaName = wilaya ? wilaya.name : trip.to?.city;
                                    const preciseName = trip.to?.city;
                                    const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                                    
                                    return (
                                        <View>
                                            <Typography variant="bodyBold" style={{ color: colors.textPrimary }}>
                                                {wilayaName}{showsPrecise ? ` (${preciseName})` : ''}
                                            </Typography>
                                            <Typography variant="micro" color={colors.textSecondary}>Votre destination</Typography>
                                        </View>
                                    );

                                })()}
                            </View>
                        </View>
                    </View>

                    {/* Driver Section */}
                    <Section title="Le conducteur" style={{ paddingTop: 24, paddingHorizontal: 0 }}>
                        <ListItem
                            left={<Avatar uri={trip.driver?.avatarUrl} name={trip.driver?.fullName} size="lg" showRing />}
                            title={trip.driver?.fullName || "Conducteur inconnu"}
                            subtitle={driverRating}
                            showChevron
                            borderBottom={false}
                            onPress={() => Alert.alert('À venir', "Le profil public du conducteur sera bientôt disponible.")}
                            style={{ paddingHorizontal: 0 }}
                        />
                        <Button
                            label="Contacter le conducteur"
                            variant="secondary"
                            leftIcon={<MessageCircle size={18} color={colors.primary} />}
                            onPress={() => navigation.navigate('ChatDetail', {
                                tripId: trip.id,
                                receiverId: trip.driverId || trip.driver?.id,
                                otherUserName: trip.driver?.firstName || trip.driver?.fullName || 'Conducteur',
                                otherUser: trip.driver
                            })}
                            style={{ marginTop: 12 }}
                        />
                    </Section>
                </View>
            </Animated.ScrollView>

            {/* SEATS MODAL */}
            <Modal visible={seatsModalVisible} variant="dialog" title="Modifier les places" onClose={() => setSeatsModalVisible(false)}>
                <View style={styles.seatsCounter}>
                    <TouchableOpacity
                        style={[styles.counterBtn, { backgroundColor: colors.background, borderColor: colors.border }, seats <= 1 && styles.counterBtnDisabled]}
                        onPress={() => setSeats(Math.max(1, seats - 1))}
                        disabled={seats <= 1}
                    >
                        <Minus size={24} color={seats <= 1 ? colors.border : colors.primary} />
                    </TouchableOpacity>
                    <View style={styles.seatsDisplay}>
                        <Typography variant="hero" style={{ fontSize: 48, fontWeight: '900', color: colors.primary }}>{seats}</Typography>
                        <Typography variant="caption" style={{ fontWeight: '700', color: colors.textSecondary }}>passager(s)</Typography>
                    </View>
                    <TouchableOpacity
                        style={[styles.counterBtn, { backgroundColor: colors.background, borderColor: colors.border }, seats >= getAvailableSeats(trip) && styles.counterBtnDisabled]}
                        onPress={() => setSeats(Math.min(getAvailableSeats(trip), seats + 1))}
                        disabled={seats >= getAvailableSeats(trip)}
                    >
                        <Plus size={24} color={seats >= getAvailableSeats(trip) ? colors.border : colors.primary} />
                    </TouchableOpacity>
                </View>
                <Button label="Valider" onPress={() => setSeatsModalVisible(false)} variant="primary" style={{ marginTop: 24, height: 56 }} size="lg" />
            </Modal>

            {/* Overlays - back button at highest z */}
            <View style={[styles.headerOverlays, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
                <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.iconBtn, { backgroundColor: colors.surface }]}>
                    <ArrowLeft size={22} color={colors.textPrimary} />
                </TouchableOpacity>
            </View>

            {/* Bottom CTA */}
            <View style={[styles.fixedBottom, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 20) }]}>
                <View style={styles.priceInfoFixed}>
                    <Typography variant="caption" color={colors.textSecondary}>Total pour {seats} place(s)</Typography>
                    <Typography variant="h2" style={{ color: colors.textPrimary, fontWeight: '900' }}>
                        {(trip.pricing?.perSeat * seats) || 0} DA
                    </Typography>
                </View>
                <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={getAvailableSeats(trip) <= 0 || trip.status === 'completed' || trip.status === 'full' || trip.status === 'cancelled'}
                    onPress={handleBooking}
                    style={[
                        styles.reserveBtnNew,
                        { backgroundColor: colors.primary, shadowColor: colors.primary },
                        (getAvailableSeats(trip) <= 0 || trip.status === 'completed' || trip.status === 'full' || trip.status === 'cancelled') && { opacity: 0.5 }
                    ]}
                >
                    <Typography variant="bodyBold" style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>Réserver</Typography>
                    <ArrowRight size={18} color="#FFFFFF" />
                </TouchableOpacity>
            </View>

        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    mapContainer: { height: height * 0.42, position: 'relative', zIndex: 0 },
    mapGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 80, zIndex: 2 },
    mapBg: { flex: 1, backgroundColor: '#e5e7eb', overflow: 'hidden' },
    gridLineV: { position: 'absolute', left: '50%', width: 1, height: '100%', backgroundColor: 'rgba(0,0,0,0.05)' },
    gridLineH: { position: 'absolute', top: '50%', width: '100%', height: 1, backgroundColor: 'rgba(0,0,0,0.05)' },
    marker: { position: 'absolute', alignItems: 'center' },
    markerDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: 'white', borderWidth: 3, marginTop: 4 },
    markerLabel: { backgroundColor: 'white', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, ...shadows.md },
    markerLabelDest: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, ...shadows.md },
    destTip: { width: 0, height: 0, borderLeftWidth: 6, borderLeftColor: 'transparent', borderRightWidth: 6, borderRightColor: 'transparent', borderTopWidth: 6, alignSelf: 'center' },
    mapMarkerContainer: { alignItems: 'center', justifyContent: 'center' },

    headerOverlays: { position: 'absolute', top: 0, left: 0, right: 0, padding: 24, zIndex: 20 },
    iconBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', ...shadows.md },
    locationBtn: { position: 'absolute', right: 24, bottom: 60, width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', ...shadows.lg },

    scrollView: { flex: 1, marginTop: -30, zIndex: 1 },
    contentCard: {
        borderTopLeftRadius: 40,
        borderTopRightRadius: 40,
        padding: 24,
        paddingBottom: 40,
        minHeight: height * 0.7,
        ...shadows.xl
    },
    dragHandle: {
        width: 40,
        height: 5,
        borderRadius: 3,
        backgroundColor: 'rgba(0,0,0,0.1)',
        alignSelf: 'center',
        marginBottom: 20,
        marginTop: -10,
    },
    priceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, paddingTop: 10 },
    cheapestBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },

    journeySummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
    timeBlock: { flex: 1 },
    durationLineWrap: { flex: 0.8, alignItems: 'center', paddingHorizontal: 10 },
    durationBadge: { borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, zIndex: 1, marginBottom: -4 },
    dashLine: { width: '100%', height: 1 },

    chipRow: { gap: 10, marginBottom: 30 },
    actionChip: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        borderWidth: 1,
        paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16
    },

    timelineSection: { gap: 0, marginBottom: 40 },
    timelineItem: { flexDirection: 'row', gap: 16, minHeight: 80, position: 'relative' },
    itineryLine: { position: 'absolute', left: 23, top: 40, bottom: 0, width: 2 },
    timelineIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', zIndex: 2 },
    itineraryText: { flex: 1, paddingTop: 6 },
    midCard: { flex: 1, padding: 16, borderRadius: 20, borderWidth: 1 },


    reserveBtn: {
        height: 64,
        borderRadius: 20,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.35,
        shadowRadius: 15,
        elevation: 8,
    },
    scrollContent: {
        paddingBottom: 200,
    },
    badgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    seatsModal: {
        borderTopLeftRadius: 32, borderTopRightRadius: 32,
        padding: 30, paddingBottom: 50,
        ...shadows.xl
    },
    seatsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
    seatsCounter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
    counterBtn: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    counterBtnDisabled: { opacity: 0.5 },
    seatsDisplay: { alignItems: 'center' },
    dateBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        marginBottom: 6,
        alignSelf: 'flex-start',
    },
    dateBadgeText: {
        fontWeight: '700',
        fontSize: 10,
        textTransform: 'capitalize',
    },
    fixedBottom: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 16,
        borderTopWidth: 1,
        zIndex: 5,
        ...shadows.xl,
    },
    reserveBtnNew: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 28,
        paddingVertical: 16,
        borderRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    },
    priceInfoFixed: {
        flex: 1,
    },
    reserveBtnFixed: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 16,
        ...shadows.md,
    },
});


export default TripDetailsScreen;
