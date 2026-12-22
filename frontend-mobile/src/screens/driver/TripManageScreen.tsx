import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
    View,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
    StyleSheet,
    ActivityIndicator,
    Alert,
    Platform,
    Dimensions
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    ChevronLeft,
    Users,
    Calendar,
    MapPin,
    Clock,
    DollarSign,
    MoreVertical,
    MessageCircle,
    CheckCircle2,
    XCircle,
    ArrowRight,
    Map,
    ChevronRight,
    AlertTriangle,
    Navigation as NavIcon,
    QrCode,
    Play,
    Star
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Mapbox, { isMapboxAvailable } from '../../services/mapbox';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
import { tripsApi, bookingsApi } from '../../services/api';
import { socketOn, socketOff } from '../../hooks/useSocket';
import { useTripLocationBroadcast } from '../../hooks/useTripLocationBroadcast';
import http from '../../services/http';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { spacing, radius, typography, shadows, gradients, fontFamilies, fontWeights } from '../../constants/theme';
import { Card, Button, Typography, Input, Modal as DSModal, Badge, ListItem, Section, Avatar } from '../../components/index';
import { Container } from '../../components/common/Container';
import { LoadingState } from '../../components/common/States';
import { useTheme } from '../../context/ThemeContext';
import { Image } from 'expo-image';


const { width } = Dimensions.get('window');

export default function TripManageScreen({ route, navigation }: any) {
    const { colors, isDark } = useTheme();
    const { tripId } = route.params || {};
    const [refreshing, setRefreshing] = useState(false);
    const [routeGeometry, setRouteGeometry] = useState<any>(null);
    const [invitingIds, setInvitingIds] = useState<string[]>([]);
    const queryClient = useQueryClient();

    if (!tripId) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: colors.background }}>
                <XCircle size={48} color={colors.danger} />
                <Typography variant="bodyMedium" style={{ marginTop: 16 }} color={colors.textPrimary}>ID du trajet manquant</Typography>
                <Button label="Retour" onPress={() => navigation.goBack()} style={{ marginTop: 24 }} />
            </View>
        );
    }

    const { data: trip, isLoading: tripLoading, refetch: refetchTrip } = useQuery({
        queryKey: ['trip-detail', tripId],
        queryFn: async () => {
            const res = await tripsApi.getById(tripId);
            return res.data.data;
        },
    });

    const { data: bookings, isLoading: bookingsLoading, refetch: refetchBookings } = useQuery({
        queryKey: ['trip-bookings', tripId],
        queryFn: async () => {
            const res = await bookingsApi.getByTrip(tripId);
            return res.data.data || [];
        },
    });

    // Passenger trip requests matching this trip's route + date
    const { data: passengerRequests = [], refetch: refetchRequests } = useQuery({
        queryKey: ['trip-requests', trip?.from?.code, trip?.to?.code, trip?.departure?.date],
        enabled: !!trip?.from?.code && !!trip?.to?.code,
        queryFn: async () => {
            const date = trip?.departure?.date
                ? new Date(trip.departure.date).toISOString().split('T')[0]
                : undefined;
            const res = await http.get('/trips/requests', {
                params: {
                    fromWilayaCode: trip?.from?.code,
                    toWilayaCode: trip?.to?.code,
                    date,
                },
            });
            return res.data.data || [];
        },
    });

    // Fetch route for Mapbox preview
    useEffect(() => {
        if (trip?.from?.latitude && trip?.from?.longitude && trip?.to?.latitude && trip?.to?.longitude) {
            http.get('/rides/estimate', {
                params: {
                    pickupLat: trip.from.latitude,
                    pickupLng: trip.from.longitude,
                    dropoffLat: trip.to.latitude,
                    dropoffLng: trip.to.longitude,
                }
            }).then(r => setRouteGeometry(r.data?.geometry || r.data?.data?.geometry))
                .catch(() => { });
        }
    }, [trip]);

    const handleInvite = (reqId: string, name: string) => {
        setInvitingIds(prev => [...prev, reqId]);
        setTimeout(() => {
            setInvitingIds(prev => prev.filter(id => id !== reqId));
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert('Invitation envoyée !', `Nous avons informé ${name} que vous proposez ce trajet.`);
        }, 1200);
    };

    const updateBookingMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: string }) =>
            bookingsApi.updateStatus(id, status),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['trip-bookings', tripId] });
            queryClient.invalidateQueries({ queryKey: ['trip-detail', tripId] });
        },
        onError: (error: any) => {
            Alert.alert('Erreur', error?.response?.data?.message || 'Mise à jour impossible');
        }
    });

    const cancelTripMutation = useMutation({
        mutationFn: (reason: string) => tripsApi.cancel(tripId, reason),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] });
            navigation.goBack();
        },
    });

    // Boarding: a check-in completes → refresh the passenger badges
    useEffect(() => {
        const onCheckinComplete = () => {
            queryClient.invalidateQueries({ queryKey: ['trip-bookings', tripId] });
        };
        socketOn('checkin:complete', onCheckinComplete);
        return () => socketOff('checkin:complete', onCheckinComplete);
    }, [tripId, queryClient]);

    const startTripMutation = useMutation({
        mutationFn: () => tripsApi.start(tripId),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['trip-detail', tripId] });
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] });
            Alert.alert('Trajet démarré', 'Bonne route ! Les passagers ont été notifiés.');
        },
        onError: (error: any) => {
            const code = error?.response?.data?.errors?.code;
            Alert.alert(
                'Impossible de démarrer',
                code === 'NO_CHECKED_IN_PASSENGERS'
                    ? 'Aucun passager embarqué — scannez au moins un billet avant de démarrer.'
                    : error?.response?.data?.message || 'Réessayez.'
            );
        },
    });

    // Stream GPS to passengers + the public share-link page while driving
    useTripLocationBroadcast(trip?.status === 'in_progress');

    const completeTripMutation = useMutation({
        mutationFn: () => tripsApi.complete(tripId),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['trip-detail', tripId] });
            queryClient.invalidateQueries({ queryKey: ['trip-bookings', tripId] });
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] });
            Alert.alert('Trajet terminé', 'Vous pouvez maintenant noter vos passagers.');
        },
        onError: (error: any) => {
            Alert.alert('Erreur', error?.response?.data?.message || 'Impossible de terminer le trajet.');
        },
    });

    const handleStartTrip = (confirmedBookings: any[]) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const notCheckedIn = confirmedBookings.filter((b: any) => !b.checkedInAt && !b.checked_in_at);
        if (notCheckedIn.length > 0) {
            const names = notCheckedIn
                .map((b: any) => b.passenger?.firstName || b.passenger?.first_name || 'Passager')
                .join(', ');
            Alert.alert(
                'Passagers non embarqués',
                `${names} n'ont pas encore été vérifiés. Ils seront considérés comme absents (no-show). Démarrer quand même ?`,
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Démarrer', style: 'destructive', onPress: () => startTripMutation.mutate() },
                ]
            );
        } else {
            startTripMutation.mutate();
        }
    };

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await Promise.all([refetchTrip(), refetchBookings(), refetchRequests()]);
        setRefreshing(false);
    }, [refetchTrip, refetchBookings, refetchRequests]);

    const handleAction = (bookingId: string, action: 'confirmed' | 'cancelled', name: string) => {
        const isConfirm = action === 'confirmed';
        Alert.alert(
            isConfirm ? 'Confirmer le passager' : 'Refuser le passager',
            `Voulez-vous ${isConfirm ? 'accepter' : 'refuser'} ${name} pour ce trajet ?`,
            [
                { text: 'Annuler', style: 'cancel' },
                {
                    text: isConfirm ? 'Confirmer' : 'Refuser',
                    style: isConfirm ? 'default' : 'destructive',
                    onPress: () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        updateBookingMutation.mutate({ id: bookingId, status: action });
                    }
                },
            ]
        );
    };

    const confirmCancelTrip = () => {
        Alert.alert(
            'Annuler ce trajet ?',
            'Cette action est irréversible et tous les passagers seront remboursés.',
            [
                { text: 'Retour', style: 'cancel' },
                {
                    text: 'Oui, annuler',
                    style: 'destructive',
                    onPress: () => cancelTripMutation.mutate('Annulation par le conducteur')
                },
            ]
        );
    };

    const pendingBookings = useMemo(() => bookings?.filter((b: any) => b.status === 'pending') || [], [bookings]);

    // Group confirmed bookings by boarding point
    const confirmedBookingsGroups = useMemo(() => {
        // 'completed' bookings are riders after the trip ended — keep them
        // visible so the driver can rate them
        const confirmed = bookings?.filter((b: any) => ['confirmed', 'completed'].includes(b.status)) || [];

        const groups: Record<string, { title: string, bookings: any[] }> = {};

        // Default origin group
        const originId = 'origin';
        groups[originId] = {
            title: `Départ (${trip?.from?.city || 'Origine'})`,
            bookings: []
        };

        // Add waypoints as groups if they exist
        if (trip?.waypoints && trip.waypoints.length > 0) {
            trip.waypoints.forEach((wp: any) => {
                groups[wp.id] = {
                    title: `Montent à ${wp.cityName}`,
                    bookings: []
                };
            });
        }

        // Assign bookings to groups
        confirmed.forEach((booking: any) => {
            const wpId = booking.boarding_waypoint_id;
            if (wpId && groups[wpId]) {
                groups[wpId].bookings.push(booking);
            } else {
                groups[originId].bookings.push(booking);
            }
        });

        // Only return groups that actually have bookings (or the origin if empty but we want to show it's empty)
        return Object.values(groups).filter(g => g.bookings.length > 0);
    }, [bookings, trip]);

    // Total confirmed count for the header
    const totalConfirmed = useMemo(() =>
        bookings?.filter((b: any) => b.status === 'confirmed').length || 0,
        [bookings]);

    const confirmedBookings = useMemo(() =>
        bookings?.filter((b: any) => b.status === 'confirmed') || [],
        [bookings]);
    const checkedInCount = useMemo(() =>
        confirmedBookings.filter((b: any) => b.checkedInAt || b.checked_in_at).length,
        [confirmedBookings]);

    // QR scan opens 30 min before departure (mirrors the server window)
    const boardingOpen = useMemo(() => {
        const dep = trip?.departure?.time || trip?.departure_time;
        if (!dep) return false;
        const t = new Date(dep).getTime();
        return !isNaN(t) && Date.now() >= t - 30 * 60 * 1000;
    }, [trip]);

    // A fully-booked trip is stored as status 'completed' (full ≠ finished) —
    // before departure + 2h it must still show the boarding section
    const canBoard = useMemo(() => {
        if (trip?.status === 'active') return true;
        if (trip?.status !== 'completed') return false;
        const dep = trip?.departure?.time || trip?.departure_time;
        if (!dep) return false;
        const t = new Date(dep).getTime();
        return !isNaN(t) && Date.now() < t + 2 * 60 * 60 * 1000;
    }, [trip]);

    const estimatedArrivalTime = useMemo(() => {
        const dateStr = trip?.departure?.time || trip?.departure?.date;
        if (!dateStr) return '--:--';

        try {
            const startDate = new Date(dateStr);
            // Fallback duration to 0 if not provided
            const duration = trip?.durationMinutes || trip?.distance?.durationMinutes || trip?.duration_minutes || 0;

            if (!isNaN(startDate.getTime())) {
                if (duration === 0 && !trip?.estimatedArrival) return '--:--';

                // If backend provided estimatedArrival, we could use it, otherwise we calculate
                const arrivalDate = trip?.estimatedArrival ? new Date(trip.estimatedArrival) : new Date(startDate.getTime() + duration * 60000);
                return `${String(arrivalDate.getHours()).padStart(2, '0')}:${String(arrivalDate.getMinutes()).padStart(2, '0')}`;
            } else if (typeof dateStr === 'string' && dateStr.includes(':')) {
                // Handle "14:30" string format fallback
                const [hours, mins] = dateStr.split(':').map(Number);
                if (duration === 0) return '--:--';
                const totalMins = hours * 60 + mins + duration;
                const newHours = Math.floor(totalMins / 60) % 24;
                const newMins = totalMins % 60;
                return `${String(newHours).padStart(2, '0')}:${String(newMins).padStart(2, '0')}`;
            }
        } catch { }

        return '--:--';
    }, [trip]);

    const formattedDepartureTime = useMemo(() => {
        const dateStr = trip?.departure?.time || trip?.departure?.date;
        if (!dateStr) return '--:--';

        try {
            const dateObj = new Date(dateStr);
            if (!isNaN(dateObj.getTime())) {
                return `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
            } else if (typeof dateStr === 'string' && dateStr.includes(':')) {
                return dateStr.slice(0, 5); // Fallback for "14:30" string format
            }
        } catch { }

        return '--:--';
    }, [trip]);

    if (tripLoading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    const statusInfo = {
        active: { label: 'Actif', color: colors.success },
        scheduled: { label: 'Programmé', color: colors.primary },
        in_progress: { label: 'En cours', color: colors.warning },
        completed: { label: 'Terminé', color: colors.textSecondary },
        cancelled: { label: 'Annulé', color: colors.danger },
    }[trip?.status as string] || { label: trip?.status, color: colors.textSecondary };

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {/* Header with Glassmorphism */}
            <View style={{ 
                paddingTop: Platform.OS === 'ios' ? 50 : 30,
                zIndex: 10,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                backgroundColor: 'transparent'
            }}>
                <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
                <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: spacing.xl,
                    paddingBottom: spacing.lg,
                }}>
                    <TouchableOpacity 
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: radius.md,
                            backgroundColor: colors.surfaceElevated,
                            justifyContent: 'center',
                            alignItems: 'center',
                            ...shadows.sm,
                        }} 
                        onPress={() => navigation.goBack()}
                    >
                        <ChevronLeft size={24} color={colors.primary} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: fontWeights.extraBold }}>Gestion du trajet</Typography>
                    <TouchableOpacity 
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: radius.md,
                            justifyContent: 'center',
                            alignItems: 'center',
                            backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                        }} 
                        onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                    >
                        <MoreVertical size={22} color={colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingTop: spacing.xl }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
            >
                {/* 1. Trip Card Ribbon */}
                <Card variant="elevated" style={{ marginHorizontal: spacing.xl, padding: spacing.xl, overflow: 'hidden' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl }}>
                        <Badge 
                            label={statusInfo.label?.toUpperCase() || ''} 
                            variant={trip?.status === 'active' ? 'success' : 'info'} 
                        />
                        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
                            <Typography variant="hero" color={colors.primary} style={{ fontWeight: fontWeights.extraBold }}>
                                {trip?.pricing?.perSeat || trip?.price_per_seat || '-'}
                            </Typography>
                            <Typography variant="micro" color={colors.primary} style={{ fontWeight: fontWeights.bold, marginLeft: 2, marginBottom: 4 }}>
                                DA
                            </Typography>
                        </View>
                    </View>

                    <View style={{ paddingVertical: spacing.md }}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                            <View style={{ width: 50, paddingTop: 2 }}>
                                <Typography variant="captionBold" color={colors.textPrimary}>{formattedDepartureTime}</Typography>
                            </View>
                            <View style={{ width: 14, alignItems: 'center', marginHorizontal: 12, paddingTop: 6 }}>
                                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface, zIndex: 2 }} />
                                <View style={{ width: 1.5, height: 40, backgroundColor: colors.border, opacity: 0.5, position: 'absolute', top: 15 }} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Typography variant="bodyBold">{trip?.from?.city || trip?.from_wilaya_name}</Typography>
                                <Typography variant="micro" color={colors.textSecondary}>{trip?.from?.address || 'Point de départ'}</Typography>
                            </View>
                        </View>

                        {/* Waypoints Render */}
                        {(trip?.waypoints || []).sort((a: any, b: any) => a.stopOrder - b.stopOrder).map((wp: any, idx: number) => (
                            <View key={`wp-${idx}`} style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 10 }}>
                                <View style={{ width: 50, paddingTop: 2 }}>
                                    <Typography variant="captionBold" color={colors.textSecondary}>—</Typography>
                                </View>
                                <View style={{ width: 14, alignItems: 'center', marginHorizontal: 12, paddingTop: 6 }}>
                                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.warning, borderWidth: 1, borderColor: colors.surface, zIndex: 2 }} />
                                    <View style={{ width: 1.5, height: 40, backgroundColor: colors.border, opacity: 0.5, position: 'absolute', top: 15 }} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Typography variant="bodyBold" color={colors.textPrimary}>{wp.cityName}</Typography>
                                    <Typography variant="micro" color={colors.textSecondary}>Arrêt</Typography>
                                </View>
                            </View>
                        ))}

                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 10 }}>
                            <View style={{ width: 50, paddingTop: 2 }}>
                                <Typography variant="captionBold" color={colors.textPrimary}>{estimatedArrivalTime}</Typography>
                            </View>
                            <View style={{ width: 14, alignItems: 'center', marginHorizontal: 12, paddingTop: 6 }}>
                                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.surface, zIndex: 2 }} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Typography variant="bodyBold">{trip?.to?.city || trip?.to_wilaya_name}</Typography>
                                <Typography variant="micro" color={colors.textSecondary}>{trip?.to?.address || 'Arrivée prévue'}</Typography>
                            </View>
                        </View>
                    </View>

                    <View style={{ flexDirection: 'row', marginTop: spacing.xl, paddingTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xl }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary + '10', justifyContent: 'center', alignItems: 'center' }}>
                                <Calendar size={14} color={colors.primary} />
                            </View>
                            <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: fontWeights.bold, marginLeft: 8 }}>
                                {trip?.departure?.date ? new Date(trip.departure.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '—'}
                            </Typography>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary + '10', justifyContent: 'center', alignItems: 'center' }}>
                                <Users size={14} color={colors.primary} />
                            </View>
                            <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: fontWeights.bold, marginLeft: 8 }}>
                                {trip?.seats?.available || trip?.available_seats || 0} / {trip?.seats?.total || trip?.total_seats || 0} places libres
                            </Typography>
                        </View>
                    </View>
                </Card>

                {/* 2. Map Visual Preview */}
                <Card variant="outlined" style={{ marginHorizontal: spacing.xl, marginTop: spacing.xl, borderRadius: radius.xxl, overflow: 'hidden', height: 160, padding: 0 }}>
                    {isMapboxAvailable() ? (
                        <Mapbox.MapView
                            style={StyleSheet.absoluteFill}
                            styleURL="mapbox://styles/mapbox/streets-v12"
                            logoEnabled={false}
                            attributionEnabled={false}
                            scrollEnabled={false}
                            pitchEnabled={false}
                            rotateEnabled={false}
                        >
                            <Mapbox.Camera
                                centerCoordinate={[trip?.from?.longitude || 3.05, trip?.from?.latitude || 36.75]}
                                zoomLevel={5}
                            />

                            {routeGeometry && (
                                <Mapbox.ShapeSource id="tripRoute" shape={routeGeometry}>
                                    <Mapbox.LineLayer
                                        id="tripRouteLayer"
                                        style={{
                                            lineColor: colors.primary,
                                            lineWidth: 4,
                                            lineJoin: 'round',
                                            lineCap: 'round',
                                        }}
                                    />
                                </Mapbox.ShapeSource>
                            )}

                            {trip?.from?.longitude && trip?.from?.latitude && (
                                <Mapbox.PointAnnotation id="from" coordinate={[trip.from.longitude, trip.from.latitude]}>
                                    <View style={{ width: 32, height: 32, backgroundColor: colors.surface, borderRadius: 16, justifyContent: 'center', alignItems: 'center', ...shadows.sm, borderWidth: 2, borderColor: colors.primary }}>
                                        <MapPin size={20} color={colors.primary} />
                                    </View>
                                </Mapbox.PointAnnotation>
                            )}

                            {/* Waypoint Markers */}
                            {(trip?.waypoints || []).map((wp: any) => (
                                wp.longitude && wp.latitude ? (
                                    <Mapbox.PointAnnotation key={`wp-marker-${wp.id}`} id={`wp-marker-${wp.id}`} coordinate={[wp.longitude, wp.latitude]}>
                                        <View style={{ width: 28, height: 28, backgroundColor: colors.surface, borderRadius: 14, justifyContent: 'center', alignItems: 'center', ...shadows.sm, borderWidth: 2, borderColor: colors.warning }}>
                                            <MapPin size={16} color={colors.warning} />
                                        </View>
                                    </Mapbox.PointAnnotation>
                                ) : null
                            ))}

                            {trip?.to?.longitude && trip?.to?.latitude && (
                                <Mapbox.PointAnnotation id="to" coordinate={[trip.to.longitude, trip.to.latitude]}>
                                    <View style={{ width: 32, height: 32, backgroundColor: colors.surface, borderRadius: 16, justifyContent: 'center', alignItems: 'center', ...shadows.sm, borderWidth: 2, borderColor: colors.danger }}>
                                        <MapPin size={20} color={colors.danger} />
                                    </View>
                                </Mapbox.PointAnnotation>
                            )}
                        </Mapbox.MapView>
                    ) : (
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surfaceElevated }]} />
                    )}
                    <View style={{ position: 'absolute', top: 15, left: 15, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.lg, backgroundColor: 'rgba(0,0,0,0.6)' }}>
                        <Typography variant="micro" color="#FFF" style={{ fontWeight: '800' }}>ITINÉRAIRE DU VOYAGE</Typography>
                    </View>
                </Card>

                {/* 3. Passenger Requests matching this route */}
                {passengerRequests.length > 0 && (
                    <View style={{ marginTop: spacing.xxl }}>
                        <Section title="PASSAGERS QUI CHERCHENT">
                            <Typography variant="micro" color={colors.textSecondary} style={{ marginBottom: spacing.md, paddingHorizontal: spacing.sp1 }}>
                                {passengerRequests.length} demandes correspondantes
                            </Typography>
                            {passengerRequests.map((req: any) => (
                                <Card key={req.id} variant="outlined" style={{ marginBottom: spacing.sm, padding: spacing.sm }}>
                                    <ListItem
                                        title={`${req.passenger?.firstName} ${req.passenger?.lastName?.[0]}.`}
                                        subtitle={`${req.seats} place${req.seats > 1 ? 's' : ''} ${req.passenger?.rating ? ` • Note ${req.passenger.rating.toFixed(1)}/5` : ''}`}
                                        left={<Avatar uri={req.passenger?.avatarUrl} name={req.passenger?.firstName} size="lg" />}
                                        right={
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                                <Button 
                                                    label={invitingIds.includes(req.id) ? "" : "INVITER"} 
                                                    variant="ghost" 
                                                    size="sm"
                                                    loading={invitingIds.includes(req.id)}
                                                    onPress={() => handleInvite(req.id, req.passenger?.firstName)}
                                                />
                                                <TouchableOpacity 
                                                    style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary + '10', justifyContent: 'center', alignItems: 'center' }}
                                                    onPress={() => navigation.navigate('ChatDetail', { 
                                                        otherUser: req.passenger, 
                                                        tripId,
                                                        receiverId: req.passenger?.id || req.passenger?._id || req.passenger?.userId
                                                    })}
                                                >
                                                    <MessageCircle size={18} color={colors.primary} />
                                                </TouchableOpacity>
                                            </View>
                                        }
                                    />
                                    <Typography variant="micro" color={colors.textSecondary} style={{ marginLeft: 66, marginTop: -8 }}>
                                        Demande publiée {new Date(req.createdAt).toLocaleDateString('fr-DZ', { day: 'numeric', month: 'short' })}
                                    </Typography>
                                </Card>
                            ))}
                        </Section>
                    </View>
                )}

                {/* 4. Pending Requests (bookings) */}
                {pendingBookings.length > 0 && (
                    <View style={{ marginTop: spacing.xxl }}>
                        <Section 
                            title="DEMANDES EN ATTENTE" 
                            actionLabel={pendingBookings.length.toString()}
                            onActionPress={() => {}}
                        >
                            {pendingBookings.map((booking: any) => {
                                const passenger = booking.passenger || booking.user;
                                const firstName = passenger?.firstName || passenger?.first_name || 'Passager';
                                const lastName = passenger?.lastName || passenger?.last_name || '';
                                const seats = booking.seats || booking.seatsBooked || booking.seats_booked || 1;
                                const price = booking.totalPrice || booking.total_price || 0;
                                return (
                                    <Card key={booking.id} variant="elevated" style={{ marginBottom: spacing.md }}>
                                        <ListItem
                                            title={`${firstName} ${lastName ? lastName[0] + '.' : ''}`}
                                            subtitle={`${seats} place(s) · ${price} DA`}
                                            left={<Avatar uri={passenger?.avatarUrl} name={firstName} size="lg" />}
                                            right={
                                                <TouchableOpacity onPress={() => navigation.navigate('ChatDetail', { 
                                                    otherUser: passenger, 
                                                    tripId,
                                                    receiverId: passenger?.id || passenger?._id || passenger?.userId
                                                })}>
                                                    <MessageCircle size={22} color={colors.primary} />
                                                </TouchableOpacity>
                                            }
                                            borderBottom={false}
                                        />
                                        <View style={{ flexDirection: 'row', padding: spacing.md, gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }}>
                                            <Button 
                                                label="Confirmer" 
                                                variant="primary" 
                                                style={{ flex: 1 }}
                                                onPress={() => handleAction(booking.id, 'confirmed', firstName)}
                                            />
                                            <Button 
                                                label="Refuser" 
                                                variant="outline" 
                                                style={{ flex: 1, borderColor: colors.danger }}
                                                onPress={() => handleAction(booking.id, 'cancelled', firstName)}
                                            />
                                        </View>
                                    </Card>
                                )
                            })}
                        </Section>
                    </View>
                )}

                {/* 4. Confirmed Passengers */}
                <Section 
                    title="PASSAGERS CONFIRMÉS" 
                    actionLabel={`(${totalConfirmed})`}
                    onActionPress={() => {}}
                    style={{ marginTop: spacing.xxl }}
                >
                    {confirmedBookingsGroups.length > 0 ? (
                        confirmedBookingsGroups.map((group, groupIdx) => (
                            <View key={groupIdx} style={{ marginBottom: spacing.md }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, paddingHorizontal: spacing.sp1 }}>
                                    <MapPin size={12} color={colors.primary} />
                                    <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: fontWeights.bold, marginLeft: 6 }}>
                                        {group.title.toUpperCase()}
                                    </Typography>
                                </View>

                                {group.bookings.map((booking: any) => {
                                    const passenger = booking.passenger || booking.user;
                                    const firstName = passenger?.firstName || passenger?.first_name || 'Passager';
                                    const lastName = passenger?.lastName || passenger?.last_name || '';
                                    const seats = booking.seats || booking.seatsBooked || booking.seats_booked || 1;
                                    const isCheckedIn = !!(booking.checkedInAt || booking.checked_in_at);
                                    const canRate = trip?.status === 'completed' && booking.status === 'completed';
                                    return (
                                        <Card key={booking.id} variant="outlined" style={{ marginBottom: spacing.xs, padding: 0 }}>
                                            <ListItem
                                                title={`${firstName} ${lastName ? lastName[0] + '.' : ''}`}
                                                subtitle={isCheckedIn ? `${seats} place(s) • Embarqué` : `${seats} place(s) réservées`}
                                                left={<Avatar uri={passenger?.avatarUrl} name={firstName} size="md" />}
                                                right={
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                                        {canRate && (
                                                            <TouchableOpacity
                                                                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#F59E0B20', justifyContent: 'center', alignItems: 'center' }}
                                                                onPress={() => navigation.navigate('RateUser', {
                                                                    bookingId: booking.id,
                                                                    reviewee: {
                                                                        id: passenger?.id,
                                                                        name: `${firstName} ${lastName}`.trim(),
                                                                        photo: passenger?.avatarUrl || null,
                                                                        role: 'passenger',
                                                                    },
                                                                })}
                                                            >
                                                                <Star size={18} color="#F59E0B" />
                                                            </TouchableOpacity>
                                                        )}
                                                        {isCheckedIn && !canRate && (
                                                            <CheckCircle2 size={20} color={colors.success || '#22c55e'} />
                                                        )}
                                                        <TouchableOpacity
                                                            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary + '10', justifyContent: 'center', alignItems: 'center' }}
                                                            onPress={() => navigation.navigate('ChatDetail', { 
                                                                otherUser: passenger, 
                                                                tripId,
                                                                receiverId: passenger?.id || passenger?._id || passenger?.userId
                                                            })}
                                                        >
                                                            <MessageCircle size={18} color={colors.primary} />
                                                        </TouchableOpacity>
                                                        <ChevronRight size={18} color={colors.border} />
                                                    </View>
                                                }
                                                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                                            />
                                        </Card>
                                    )
                                })}
                            </View>
                        ))
                    ) : (
                        <Card variant="outlined" style={{ alignItems: 'center', justifyContent: 'center', padding: 40, borderStyle: 'dashed' }}>
                            <Users size={32} color={colors.border} />
                            <Typography variant="caption" color={colors.textSecondary} style={{ marginTop: 12 }}>Aucun passager pour le moment</Typography>
                        </Card>
                    )}
                </Section>

                {/* 5. Boarding & start — QR check-in opens 30 min before departure */}
                {canBoard && totalConfirmed > 0 && (
                    <Section title="EMBARQUEMENT" style={{ marginTop: spacing.xxl }}>
                        <Card variant="outlined" style={{ padding: spacing.lg }}>
                            <Typography variant="caption" color={colors.textSecondary} style={{ marginBottom: spacing.md }}>
                                {boardingOpen
                                    ? `${checkedInCount}/${totalConfirmed} passager(s) embarqué(s) — scannez le billet de chaque passager, puis vérifiez vos visages mutuellement.`
                                    : "Le scan des billets s'ouvre 30 minutes avant le départ."}
                            </Typography>
                            <Button
                                label="Scanner un billet"
                                size="lg"
                                fullWidth
                                disabled={!boardingOpen}
                                leftIcon={<QrCode size={20} color="#FFF" />}
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                    navigation.navigate('TicketScan', { tripId });
                                }}
                            />
                            <Button
                                label={startTripMutation.isPending ? 'Démarrage...' : 'Démarrer le trajet'}
                                size="lg"
                                fullWidth
                                variant={checkedInCount > 0 ? 'primary' : 'outline'}
                                loading={startTripMutation.isPending}
                                leftIcon={<Play size={20} color={checkedInCount > 0 ? '#FFF' : colors.primary} />}
                                onPress={() => handleStartTrip(confirmedBookings)}
                                style={{ marginTop: spacing.md }}
                            />
                        </Card>
                    </Section>
                )}

                {trip?.status === 'in_progress' && (
                    <Card variant="outlined" style={{ marginTop: spacing.xxl, padding: spacing.lg, alignItems: 'center' }}>
                        <NavIcon size={28} color={colors.primary} />
                        <Typography variant="bodyBold" style={{ marginTop: 8 }}>Trajet en cours</Typography>
                        <Typography variant="micro" color={colors.textSecondary}>
                            {checkedInCount}/{totalConfirmed} passager(s) embarqué(s)
                        </Typography>
                        <Button
                            label={completeTripMutation.isPending ? 'Finalisation...' : 'Terminer le trajet'}
                            size="lg"
                            fullWidth
                            loading={completeTripMutation.isPending}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                Alert.alert(
                                    'Terminer le trajet ?',
                                    'Les passagers pourront ensuite vous noter, et vous pourrez les noter.',
                                    [
                                        { text: 'Annuler', style: 'cancel' },
                                        { text: 'Terminer', onPress: () => completeTripMutation.mutate() },
                                    ]
                                );
                            }}
                            style={{ marginTop: spacing.lg }}
                        />
                    </Card>
                )}

                {/* 6. Danger Zone */}
                {trip?.status === 'active' && (
                    <View style={{ marginTop: spacing.xxl, paddingHorizontal: spacing.xl }}>
                        <Button
                            label="Annuler ce trajet"
                            variant="outline"
                            size="lg"
                            onPress={confirmCancelTrip}
                            style={{ borderColor: colors.danger }}
                        />
                        <Typography variant="micro" color={colors.textSecondary} align="center" style={{ marginTop: 12, paddingHorizontal: 40 }}>
                            Les passagers seront notifiés et remboursés automatiquement selon nos CGU.
                        </Typography>
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({});
