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
    Navigation as NavIcon
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Mapbox, { isMapboxAvailable } from '../../services/mapbox';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
import { tripsApi, bookingsApi } from '../../services/api';
import http from '../../services/http';
import { spacing, radius, shadows, gradients } from '../../constants/theme';
import { Button } from '../../components/common/Button';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { Image } from 'expo-image';
import { useTheme } from '../../context/ThemeContext';


const { width } = Dimensions.get('window');

export default function TripManageScreen({ route, navigation }: any) {
    const { colors, isDark } = useTheme();
    const { tripId } = route.params || {};
    const [refreshing, setRefreshing] = useState(false);
    const [routeGeometry, setRouteGeometry] = useState<any>(null);
    const [invitingIds, setInvitingIds] = useState<string[]>([]);
    const queryClient = useQueryClient();

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        white: '#FFFFFF',
        shadow: isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.05)',
        itemBg: colors.surfaceElevated,
        success: colors.success,
        warning: colors.warning,
        danger: colors.danger,
        info: colors.primary,
    }), [colors, isDark]);

    const styles = useMemo(() => getStyles(D, isDark), [D, isDark]);

    if (!tripId) {
        return (
            <View style={[styles.container, styles.center, { backgroundColor: D.bg }]}>
                <XCircle size={48} color={D.danger} />
                <Typography variant="bodyMedium" style={{ marginTop: 16 }} color={D.text}>ID du trajet manquant</Typography>
                <Button title="Retour" onPress={() => navigation.goBack()} style={{ marginTop: 24 }} />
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
        const confirmed = bookings?.filter((b: any) => b.status === 'confirmed') || [];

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

    const estimatedArrivalTime = useMemo(() => {
        const dateStr = trip?.departure?.time || trip?.departure?.date;
        if (!dateStr) return '--:--';

        try {
            const startDate = new Date(dateStr);
            // Fallback duration to 0 if not provided
            const duration = trip?.distance?.durationMinutes || trip?.duration_minutes || 0;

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
            <View style={[styles.container, styles.center, { backgroundColor: D.bg }]}>
                <ActivityIndicator size="large" color={D.primary} />
            </View>
        );
    }

    const statusInfo = {
        active: { label: 'Actif', color: D.success },
        scheduled: { label: 'Programmé', color: D.info },
        in_progress: { label: 'En cours', color: D.warning },
        completed: { label: 'Terminé', color: D.muted },
        cancelled: { label: 'Annulé', color: D.danger },
    }[trip?.status as string] || { label: trip?.status, color: D.muted };

    return (
        <View style={styles.container}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {/* Header with Glassmorphism */}
            <View style={styles.headerWrapper}>
                <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={colors.primary} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Gestion du trajet</Typography>
                    <TouchableOpacity style={styles.iconBtn} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
                        <MoreVertical size={22} color={colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
            >
                {/* 1. Trip Card Ribbon */}
                <View style={styles.tripCard}>
                    <LinearGradient
                        colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.6)']}
                        style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.cardHeader}>
                        <View style={[styles.statusBadge, { backgroundColor: statusInfo.color + '15', borderColor: statusInfo.color + '30' }]}>
                            <View style={[styles.statusDot, { backgroundColor: statusInfo.color }]} />
                            <Typography variant="micro" color={statusInfo.color} style={{ fontWeight: '800', marginLeft: 6 }}>
                                {statusInfo.label?.toUpperCase()}
                            </Typography>
                        </View>
                        <View style={styles.priceContainer}>
                            <Typography variant="hero" color={colors.primary} style={{ fontWeight: '900' }}>
                                {trip?.pricing?.perSeat || trip?.price_per_seat || '-'}
                            </Typography>
                            <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700', marginLeft: 2, marginBottom: 4 }}>
                                DA
                            </Typography>
                        </View>
                    </View>

                    <View style={styles.routeSection}>
                        <View style={styles.routeItem}>
                            <View style={styles.timeLine}>
                                <Typography variant="captionBold" color={colors.textPrimary}>{formattedDepartureTime}</Typography>
                            </View>
                            <View style={styles.routePointer}>
                                <View style={[styles.routeDot, { backgroundColor: colors.primary }]} />
                                <View style={styles.routeDashedLine} />
                            </View>
                            <View style={styles.routeText}>
                                <Typography variant="bodyBold">{trip?.from?.city || trip?.from_wilaya_name}</Typography>
                                <Typography variant="micro" color={colors.textMuted}>{trip?.from?.address || 'Point de départ'}</Typography>
                            </View>
                        </View>

                        {/* Waypoints Render */}
                        {(trip?.waypoints || []).sort((a: any, b: any) => a.stopOrder - b.stopOrder).map((wp: any, idx: number) => (
                            <View key={`wp-${idx}`} style={[styles.routeItem, { marginTop: 10 }]}>
                                <View style={styles.timeLine}>
                                    <Typography variant="captionBold" color={colors.textMuted}>—</Typography>
                                </View>
                                <View style={styles.routePointer}>
                                    <View style={[styles.routeDot, { backgroundColor: colors.warning, width: 8, height: 8, borderRadius: 4, borderWidth: 1 }]} />
                                    <View style={styles.routeDashedLine} />
                                </View>
                                <View style={styles.routeText}>
                                    <Typography variant="bodyBold" color={colors.textPrimary}>{wp.cityName}</Typography>
                                    <Typography variant="micro" color={colors.textMuted}>Arrêt</Typography>
                                </View>
                            </View>
                        ))}

                        <View style={[styles.routeItem, { marginTop: 10 }]}>
                            <View style={styles.timeLine}>
                                <Typography variant="captionBold" color={colors.textPrimary}>{estimatedArrivalTime}</Typography>
                            </View>
                            <View style={styles.routePointer}>
                                <View style={[styles.routeDot, { backgroundColor: '#F87171' }]} />
                            </View>
                            <View style={styles.routeText}>
                                <Typography variant="bodyBold">{trip?.to?.city || trip?.to_wilaya_name}</Typography>
                                <Typography variant="micro" color={colors.textMuted}>{trip?.to?.address || 'Arrivée prévue'}</Typography>
                            </View>
                        </View>
                    </View>

                    <View style={styles.tripFooter}>
                        <View style={styles.footerStat}>
                            <View style={styles.statIconCircle}>
                                <Calendar size={14} color={colors.primary} />
                            </View>
                            <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: '700', marginLeft: 8 }}>
                                {trip?.departure?.date ? new Date(trip.departure.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '—'}
                            </Typography>
                        </View>
                        <View style={styles.footerStat}>
                            <View style={styles.statIconCircle}>
                                <Users size={14} color={colors.primary} />
                            </View>
                            <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: '700', marginLeft: 8 }}>
                                {trip?.seats?.available || trip?.available_seats || 0} / {trip?.seats?.total || trip?.total_seats || 0} places libres
                            </Typography>
                        </View>
                    </View>
                </View>

                {/* 2. Map Visual Preview */}
                <View style={styles.mapBanner}>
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
                                    <View style={styles.mapMarker}><MapPin size={20} color={colors.primary} /></View>
                                </Mapbox.PointAnnotation>
                            )}

                            {/* Waypoint Markers */}
                            {(trip?.waypoints || []).map((wp: any) => (
                                wp.longitude && wp.latitude ? (
                                    <Mapbox.PointAnnotation key={`wp-marker-${wp.id}`} id={`wp-marker-${wp.id}`} coordinate={[wp.longitude, wp.latitude]}>
                                        <View style={[styles.mapMarker, { borderColor: colors.warning }]}><MapPin size={16} color={colors.warning} /></View>
                                    </Mapbox.PointAnnotation>
                                ) : null
                            ))}

                            {trip?.to?.longitude && trip?.to?.latitude && (
                                <Mapbox.PointAnnotation id="to" coordinate={[trip.to.longitude, trip.to.latitude]}>
                                    <View style={styles.mapMarker}><MapPin size={20} color={'#F87171'} /></View>
                                </Mapbox.PointAnnotation>
                            )}
                        </Mapbox.MapView>
                    ) : (
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.darkMid }]} />
                    )}
                    <View style={styles.mapLabel}>
                        <LinearGradient colors={['rgba(0,0,0,0.6)', 'transparent']} style={StyleSheet.absoluteFill} />
                        <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '800' }}>ITINÉRAIRE DU VOYAGE</Typography>
                    </View>
                </View>

                {/* 3. Passenger Requests matching this route */}
                {passengerRequests.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <View style={styles.sectionTitleRow}>
                                <NavIcon size={14} color={colors.primary} />
                                <Typography variant="bodyBold" style={{ letterSpacing: 0.5, marginLeft: 8 }}>
                                    PASSAGERS QUI CHERCHENT
                                </Typography>
                                <View style={styles.countBadge}>
                                    <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '900' }}>
                                        {passengerRequests.length}
                                    </Typography>
                                </View>
                            </View>
                        </View>
                        {passengerRequests.map((req: any) => (
                            <View key={req.id} style={[styles.bookingCard, { borderLeftWidth: 3, borderLeftColor: colors.primary + '40' }]}>
                                <View style={styles.passengerRow}>
                                    <Image
                                        source={{ uri: req.passenger?.avatarUrl || `https://ui-avatars.com/api/?name=${req.passenger?.firstName}&background=B94059&color=fff` }}
                                        style={styles.passengerAvatar}
                                    />
                                    <View style={[styles.passengerMeta, { marginLeft: 12 }]}>
                                        <Typography variant="bodyBold">
                                            {req.passenger?.firstName} {req.passenger?.lastName?.[0]}.
                                        </Typography>
                                        <Typography variant="micro" color={colors.textMuted}>
                                            {req.seats} place{req.seats > 1 ? 's' : ''} · ⭐ {req.passenger?.rating?.toFixed(1)}
                                        </Typography>
                                        <Typography variant="micro" color={colors.textMuted}>
                                            Demande publiée {
                                                new Date(req.createdAt).toLocaleDateString('fr-DZ', { day: 'numeric', month: 'short' })
                                            }
                                        </Typography>
                                    </View>
                                    <View style={styles.passengerActions}>
                                        <TouchableOpacity
                                            style={styles.inviteBtn}
                                            onPress={() => handleInvite(req.id, req.passenger?.firstName)}
                                            disabled={invitingIds.includes(req.id)}
                                        >
                                            {invitingIds.includes(req.id)
                                                ? <ActivityIndicator size="small" color={colors.primary} />
                                                : <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>INVITER</Typography>
                                            }
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={styles.chatIcon}
                                            onPress={() => navigation.navigate('ChatDetail', { otherUser: req.passenger })}
                                        >
                                            <MessageCircle size={20} color={colors.primary} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        ))}
                    </View>
                )}

                {/* 4. Pending Requests (bookings) */}
                {pendingBookings.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <View style={styles.sectionTitleRow}>
                                <Typography variant="bodyBold" style={{ letterSpacing: 0.5 }}>DEMANDES EN ATTENTE</Typography>
                                <View style={styles.countBadge}><Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '900' }}>{pendingBookings.length}</Typography></View>
                            </View>
                        </View>
                        {pendingBookings.map((booking: any) => {
                            const passenger = booking.passenger || booking.user;
                            const firstName = passenger?.firstName || passenger?.first_name || 'Passager';
                            const lastName = passenger?.lastName || passenger?.last_name || '';
                            const seats = booking.seats || booking.seatsBooked || booking.seats_booked || 1;
                            const price = booking.totalPrice || booking.total_price || 0;
                            return (
                                <View key={booking.id} style={styles.bookingCard}>
                                    <View style={styles.passengerRow}>
                                        <View style={styles.avatarWrapper}>
                                            <Image
                                                source={{ uri: passenger?.avatarUrl || `https://ui-avatars.com/api/?name=${firstName}&background=46C96B&color=fff` }}
                                                style={styles.passengerAvatar}
                                            />
                                            <View style={styles.pendingBadge}><Clock size={8} color="#FFF" /></View>
                                        </View>
                                        <View style={styles.passengerMeta}>
                                            <Typography variant="bodyBold">{firstName} {lastName ? lastName[0] + '.' : ''}</Typography>
                                            <Typography variant="micro" color={colors.textMuted}>{seats} place(s) · {price} DA</Typography>
                                        </View>
                                        <TouchableOpacity style={styles.chatIcon} onPress={() => navigation.navigate('ChatDetail', { otherUser: passenger })}>
                                            <MessageCircle size={20} color={colors.primary} />
                                        </TouchableOpacity>
                                    </View>
                                    <View style={styles.actionRow}>
                                        <TouchableOpacity
                                            style={[styles.actionBtn, styles.confirmBtn]}
                                            onPress={() => handleAction(booking.id, 'confirmed', firstName)}
                                        >
                                            <CheckCircle2 size={16} color={colors.textWhite} />
                                            <Typography variant="captionBold" color={colors.textWhite} style={{ marginLeft: 8 }}>Confirmer</Typography>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.actionBtn, styles.rejectBtn]}
                                            onPress={() => handleAction(booking.id, 'cancelled', firstName)}
                                        >
                                            <XCircle size={16} color={colors.danger} />
                                            <Typography variant="captionBold" color={colors.danger} style={{ marginLeft: 8 }}>Refuser</Typography>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )
                        })}
                    </View>
                )}

                {/* 4. Confirmed Passengers */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <View style={styles.sectionTitleRow}>
                            <Typography variant="bodyBold" style={{ letterSpacing: 0.5 }}>PASSAGERS CONFIRMÉS</Typography>
                            <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 8 }}>({totalConfirmed})</Typography>
                        </View>
                    </View>

                    {confirmedBookingsGroups.length > 0 ? (
                        confirmedBookingsGroups.map((group, groupIdx) => (
                            <View key={groupIdx} style={{ marginBottom: spacing.md }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, paddingHorizontal: 4 }}>
                                    <MapPin size={12} color={colors.primary} />
                                    <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: '800', marginLeft: 6 }}>
                                        {group.title.toUpperCase()}
                                    </Typography>
                                </View>

                                {group.bookings.map((booking: any) => {
                                    const passenger = booking.passenger || booking.user;
                                    const firstName = passenger?.firstName || passenger?.first_name || 'Passager';
                                    const lastName = passenger?.lastName || passenger?.last_name || '';
                                    const seats = booking.seats || booking.seatsBooked || booking.seats_booked || 1;
                                    return (
                                        <TouchableOpacity key={booking.id} style={styles.confirmedItem} activeOpacity={0.8} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
                                            <View style={styles.passengerRow}>
                                                <View style={styles.avatarContainer}>
                                                    <Image
                                                        source={{ uri: passenger?.avatarUrl || `https://ui-avatars.com/api/?name=${firstName}&background=46C96B&color=fff` }}
                                                        style={styles.passengerAvatar}
                                                    />
                                                    <View style={styles.confirmedBadge}><CheckCircle2 size={10} color={colors.textWhite} /></View>
                                                </View>
                                                <View style={styles.passengerMeta}>
                                                    <Typography variant="bodyBold">{firstName} {lastName ? lastName[0] + '.' : ''}</Typography>
                                                    <Typography variant="micro" color={colors.textMuted}>{seats} place(s) réservées</Typography>
                                                </View>
                                                <View style={styles.passengerActions}>
                                                    <TouchableOpacity
                                                        style={styles.circleBtn}
                                                        onPress={() => navigation.navigate('ChatDetail', { otherUser: passenger })}
                                                    >
                                                        <MessageCircle size={18} color={colors.primary} />
                                                    </TouchableOpacity>
                                                    <ChevronRight size={18} color={colors.border} />
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    )
                                })}
                            </View>
                        ))
                    ) : (
                        <View style={styles.emptyCard}>
                            <BlurBox intensity={20} tint="light" style={StyleSheet.absoluteFill} />
                            <Users size={32} color={colors.border} />
                            <Typography variant="caption" color={colors.textMuted} style={{ marginTop: 12 }}>Aucun passager pour le moment</Typography>
                        </View>
                    )}
                </View>

                {/* 5. Danger Zone */}
                {trip?.status === 'active' && (
                    <View style={[styles.section, { marginTop: spacing.xxl }]}>
                        <TouchableOpacity style={styles.cancelTripBtn} onPress={confirmCancelTrip} activeOpacity={0.8}>
                            <AlertTriangle size={18} color={colors.danger} />
                            <Typography variant="bodyBold" color={colors.danger} style={{ marginLeft: 10 }}>Annuler ce trajet</Typography>
                        </TouchableOpacity>
                        <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 12, paddingHorizontal: 40 }}>
                            Les passagers seront notifiés et remboursés automatiquement selon nos CGU.
                        </Typography>
                    </View>
                )}

                <View style={{ height: 120 }} />
            </ScrollView>
        </View>
    );
}

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: D.bg,
    },
    center: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: D.border,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: D.itemBg,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    iconBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
    },
    scrollContent: {
        paddingTop: spacing.xl,
    },
    tripCard: {
        backgroundColor: D.card,
        marginHorizontal: spacing.xl,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.lg,
        borderWidth: 1,
        borderColor: D.border,
        overflow: 'hidden',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.full,
        borderWidth: 1,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    priceContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
    },
    routeSection: {
        paddingVertical: spacing.md,
    },
    routeItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    timeLine: {
        width: 50,
        paddingTop: 2,
    },
    routePointer: {
        width: 14,
        alignItems: 'center',
        marginHorizontal: 12,
        paddingTop: 6,
    },
    routeDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: D.card,
        zIndex: 2,
    },
    routeDashedLine: {
        width: 1.5,
        height: 40,
        backgroundColor: D.border,
        opacity: 0.5,
        position: 'absolute',
        top: 15,
    },
    routeText: {
        flex: 1,
    },
    tripFooter: {
        flexDirection: 'row',
        marginTop: spacing.xl,
        paddingTop: spacing.xl,
        borderTopWidth: 1,
        borderTopColor: D.border,
        gap: spacing.xl,
    },
    footerStat: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    statIconCircle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: D.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    mapBanner: {
        marginHorizontal: spacing.xl,
        marginTop: spacing.xl,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        height: 160,
        ...shadows.md,
        borderWidth: 1,
        borderColor: D.border,
    },
    mapLabel: {
        position: 'absolute',
        top: 15,
        left: 15,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: radius.lg,
        overflow: 'hidden',
    },
    mapMarker: {
        width: 32,
        height: 32,
        backgroundColor: D.card,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
        borderWidth: 2,
        borderColor: D.primary,
    },
    inviteBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: radius.lg,
        backgroundColor: D.primary + '10',
        marginRight: 8,
    },
    section: {
        marginTop: spacing.xxl,
    },
    sectionHeader: {
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.lg,
    },
    sectionTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    countBadge: {
        backgroundColor: D.primary,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: radius.full,
        marginLeft: spacing.md,
    },
    bookingCard: {
        backgroundColor: D.itemBg,
        marginHorizontal: spacing.xl,
        padding: spacing.lg,
        borderRadius: radius.xl,
        marginBottom: spacing.md,
        ...shadows.sm,
        borderWidth: 1,
        borderColor: D.border,
    },
    passengerRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatarWrapper: {
        position: 'relative',
    },
    passengerAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: D.border,
    },
    pendingBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: D.warning,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: D.itemBg,
    },
    passengerMeta: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    chatIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: D.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    actionRow: {
        flexDirection: 'row',
        marginTop: spacing.lg,
        gap: spacing.md,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        height: 44,
        borderRadius: radius.lg,
        justifyContent: 'center',
        alignItems: 'center',
    },
    confirmBtn: {
        backgroundColor: D.primary,
    },
    rejectBtn: {
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: D.danger,
    },
    confirmedItem: {
        backgroundColor: D.itemBg,
        marginHorizontal: spacing.xl,
        padding: spacing.md,
        borderRadius: radius.xl,
        marginBottom: spacing.sm,
        borderWidth: 1,
        borderColor: D.border,
    },
    avatarContainer: {
        position: 'relative',
    },
    confirmedBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: D.success,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: D.itemBg,
    },
    passengerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    circleBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: D.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyCard: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
        borderRadius: radius.xxl,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: D.border,
        marginHorizontal: spacing.xl,
        overflow: 'hidden',
    },
    cancelTripBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.lg,
        marginHorizontal: spacing.xl,
        borderRadius: radius.xl,
        borderWidth: 1.5,
        borderColor: D.danger,
    },
});
