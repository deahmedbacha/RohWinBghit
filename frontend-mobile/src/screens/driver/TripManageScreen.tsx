import React, { useState, useCallback, useMemo } from 'react';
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
    ChevronRight
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { tripsApi, bookingsApi } from '../../services/api';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Button } from '../../components/common/Button';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { Image } from 'expo-image';

const { width } = Dimensions.get('window');

export default function TripManageScreen({ route, navigation }: any) {
    const { tripId } = route.params || {};
    const [refreshing, setRefreshing] = useState(false);
    const queryClient = useQueryClient();

    if (!tripId) {
        return (
            <View style={[styles.container, styles.center]}>
                <XCircle size={48} color={colors.danger} />
                <Typography variant="bodyMedium" style={{ marginTop: 16 }}>ID du trajet manquant</Typography>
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
        await Promise.all([refetchTrip(), refetchBookings()]);
        setRefreshing(false);
    }, [refetchTrip, refetchBookings]);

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
    const confirmedBookings = useMemo(() => bookings?.filter((b: any) => b.status === 'confirmed') || [], [bookings]);

    if (tripLoading) {
        return (
            <View style={[styles.container, styles.center]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    const statusInfo = {
        active: { label: 'Actif', color: colors.success },
        scheduled: { label: 'Programmé', color: colors.info },
        in_progress: { label: 'En cours', color: colors.warning },
        completed: { label: 'Terminé', color: colors.textMuted },
        cancelled: { label: 'Annulé', color: colors.danger },
    }[trip?.status as string] || { label: trip?.status, color: colors.textMuted };

    return (
        <View style={styles.container}>
            <View style={styles.headerWrapper}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle">Gestion du trajet</Typography>
                    <TouchableOpacity style={styles.iconBtn}>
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
                    <View style={styles.cardHeader}>
                        <View style={[styles.statusBadge, { backgroundColor: statusInfo.color + '15' }]}>
                            <View style={[styles.statusDot, { backgroundColor: statusInfo.color }]} />
                            <Typography variant="micro" color={statusInfo.color} style={{ fontWeight: '800' }}>
                                {statusInfo.label?.toUpperCase()}
                            </Typography>
                        </View>
                        <Typography variant="captionBold" color={colors.primary}>
                            {trip?.price_per_seat} DZD / place
                        </Typography>
                    </View>

                    <View style={styles.routeSection}>
                        <View style={styles.routeItem}>
                            <View style={[styles.routeDot, { backgroundColor: colors.success }]} />
                            <View style={styles.routeText}>
                                <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>{trip?.from_wilaya_name}</Typography>
                                <Typography variant="micro" color={colors.textSecondary}>{trip?.departure_date ? new Date(trip.departure_date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'}</Typography>
                            </View>
                        </View>
                        <View style={styles.routeLine} />
                        <View style={styles.routeItem}>
                            <View style={[styles.routeDot, { backgroundColor: colors.warning }]} />
                            <View style={styles.routeText}>
                                <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>{trip?.to_wilaya_name}</Typography>
                                <Typography variant="micro" color={colors.textSecondary}>Destination</Typography>
                            </View>
                        </View>
                    </View>

                    <View style={styles.tripFooter}>
                        <View style={styles.footerStat}>
                            <Calendar size={16} color={colors.textMuted} />
                            <Typography variant="micro" color={colors.textSecondary} style={{ marginLeft: 6 }}>
                                {trip?.departure_date ? new Date(trip.departure_date).toLocaleDateString('fr-FR') : '—'}
                            </Typography>
                        </View>
                        <View style={styles.footerStat}>
                            <Users size={16} color={colors.textMuted} />
                            <Typography variant="micro" color={colors.textSecondary} style={{ marginLeft: 6 }}>
                                {trip?.available_seats} / {trip?.total_seats} places libres
                            </Typography>
                        </View>
                    </View>
                </View>

                {/* 2. Map Quick Link */}
                <TouchableOpacity style={styles.mapBanner}>
                    <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.mapGradient}>
                        <Map size={20} color={colors.textWhite} />
                        <Typography variant="captionBold" color={colors.textWhite} style={{ marginLeft: 10 }}>Voir l'itinéraire sur la carte</Typography>
                        <ChevronRight size={18} color={colors.textWhite} style={{ marginLeft: 'auto' }} />
                    </LinearGradient>
                </TouchableOpacity>

                {/* 3. Pending Requests */}
                {pendingBookings.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>Demandes en attente</Typography>
                            <View style={styles.countBadge}><Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '800' }}>{pendingBookings.length}</Typography></View>
                        </View>
                        {pendingBookings.map((booking: any) => (
                            <View key={booking.id} style={styles.bookingCard}>
                                <View style={styles.passengerRow}>
                                    <Image
                                        source={{ uri: booking.user?.avatarUrl || `https://ui-avatars.com/api/?name=${booking.user?.first_name}` }}
                                        style={styles.passengerAvatar}
                                    />
                                    <View style={styles.passengerMeta}>
                                        <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>{booking.user?.first_name} {booking.user?.last_name?.[0]}.</Typography>
                                        <Typography variant="micro" color={colors.textMuted}>{booking.seats_booked} place(s) · {booking.total_price} DZD</Typography>
                                    </View>
                                    <TouchableOpacity style={styles.chatIcon} onPress={() => navigation.navigate('ChatDetail', { otherUser: booking.user })}>
                                        <MessageCircle size={20} color={colors.primary} />
                                    </TouchableOpacity>
                                </View>
                                <View style={styles.actionRow}>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, styles.confirmBtn]}
                                        onPress={() => handleAction(booking.id, 'confirmed', booking.user?.first_name)}
                                    >
                                        <CheckCircle2 size={16} color={colors.textWhite} />
                                        <Typography variant="captionBold" color={colors.textWhite} style={{ marginLeft: 8 }}>Accepter</Typography>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, styles.rejectBtn]}
                                        onPress={() => handleAction(booking.id, 'cancelled', booking.user?.first_name)}
                                    >
                                        <XCircle size={16} color={colors.danger} />
                                        <Typography variant="captionBold" color={colors.danger} style={{ marginLeft: 8 }}>Refuser</Typography>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}
                    </View>
                )}

                {/* 4. Confirmed Passengers */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>Passagers confirmés</Typography>
                        <Typography variant="micro" color={colors.textMuted}>{confirmedBookings.length} total</Typography>
                    </View>
                    {confirmedBookings.length > 0 ? (
                        confirmedBookings.map((booking: any) => (
                            <TouchableOpacity key={booking.id} style={styles.confirmedItem} activeOpacity={0.7}>
                                <View style={styles.passengerRow}>
                                    <View style={styles.avatarContainer}>
                                        <Image
                                            source={{ uri: booking.user?.avatarUrl || `https://ui-avatars.com/api/?name=${booking.user?.first_name}` }}
                                            style={[styles.passengerAvatar, { width: 44, height: 44 }]}
                                        />
                                        <View style={styles.confirmedBadge}><CheckCircle2 size={10} color={colors.textWhite} /></View>
                                    </View>
                                    <View style={styles.passengerMeta}>
                                        <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>{booking.user?.first_name} {booking.user?.last_name?.[0]}.</Typography>
                                        <Typography variant="micro" color={colors.textMuted}>{booking.seats_booked} place(s) réservées</Typography>
                                    </View>
                                    <View style={styles.passengerActions}>
                                        <TouchableOpacity style={[styles.circleBtn, { backgroundColor: colors.primary + '15' }]} onPress={() => navigation.navigate('ChatDetail', { otherUser: booking.user })}>
                                            <MessageCircle size={18} color={colors.primary} />
                                        </TouchableOpacity>
                                        <TouchableOpacity style={[styles.circleBtn, { backgroundColor: colors.border + '30' }]}>
                                            <ChevronRight size={18} color={colors.textMuted} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        ))
                    ) : (
                        <View style={styles.emptyCard}>
                            <Users size={32} color={colors.border} />
                            <Typography variant="caption" color={colors.textMuted} style={{ marginTop: 12 }}>Aucun passager pour le moment</Typography>
                        </View>
                    )}
                </View>

                {/* 5. Danger Zone */}
                {trip?.status === 'active' && (
                    <View style={[styles.section, { marginTop: spacing.xl }]}>
                        <TouchableOpacity style={styles.cancelTripBtn} onPress={confirmCancelTrip}>
                            <Typography variant="bodyMedium" color={colors.danger} style={{ fontWeight: '700' }}>Annuler ce trajet</Typography>
                        </TouchableOpacity>
                        <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 12 }}>
                            Les passagers seront notifiés et remboursés automatiquement.
                        </Typography>
                    </View>
                )}

                <View style={{ height: 120 }} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.backgroundLight,
    },
    center: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        backgroundColor: colors.backgroundCard,
        ...shadows.sm,
        zIndex: 10,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.backgroundLight,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
    },
    iconBtn: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrollContent: {
        paddingTop: spacing.xl,
    },
    tripCard: {
        backgroundColor: colors.backgroundCard,
        marginHorizontal: spacing.xl,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.md,
        borderWidth: 1,
        borderColor: colors.border,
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
        paddingVertical: 5,
        borderRadius: radius.sm,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginRight: 8,
    },
    routeSection: {
        paddingVertical: spacing.md,
    },
    routeItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    routeDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: colors.textWhite,
        zIndex: 2,
    },
    routeText: {
        marginLeft: spacing.lg,
    },
    routeLine: {
        width: 2,
        height: 24,
        backgroundColor: colors.border,
        marginLeft: 4,
        marginVertical: -2,
    },
    tripFooter: {
        flexDirection: 'row',
        marginTop: spacing.xl,
        paddingTop: spacing.xl,
        borderTopWidth: 1,
        borderTopColor: colors.border + '60',
        gap: spacing.xl,
    },
    footerStat: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    mapBanner: {
        marginHorizontal: spacing.xl,
        marginTop: spacing.xl,
        borderRadius: radius.xl,
        overflow: 'hidden',
        ...shadows.sm,
    },
    mapGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
    },
    section: {
        marginTop: spacing.xxl,
        paddingHorizontal: spacing.xl,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    countBadge: {
        backgroundColor: colors.primary,
        width: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    bookingCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.md,
        borderWidth: 1,
        borderColor: colors.border,
    },
    passengerRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    passengerAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: colors.backgroundLight,
    },
    passengerMeta: {
        flex: 1,
        marginLeft: spacing.md,
    },
    chatIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.primary + '10',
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
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: radius.md,
    },
    confirmBtn: {
        backgroundColor: colors.primary,
    },
    rejectBtn: {
        backgroundColor: colors.danger + '10',
        borderWidth: 1,
        borderColor: colors.danger + '20',
    },
    confirmedItem: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.sm,
        borderWidth: 1,
        borderColor: colors.border + '60',
    },
    avatarContainer: {
        position: 'relative',
    },
    confirmedBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: colors.success,
        width: 16,
        height: 16,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    passengerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    circleBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyCard: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.xxl,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.border,
    },
    cancelTripBtn: {
        backgroundColor: colors.danger + '08',
        padding: spacing.lg,
        borderRadius: radius.xl,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.danger + '30',
        borderStyle: 'dashed',
    },
});
