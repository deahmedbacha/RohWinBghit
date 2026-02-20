import React, { useState, useCallback } from 'react'
import {
    View, Text, ScrollView, TouchableOpacity, RefreshControl,
    StyleSheet, ActivityIndicator, Alert
} from 'react-native'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { tripsApi, bookingsApi } from '../../services/api'
import { colors, spacing, radius } from '../../constants/theme'
import { Button } from '../../components/common/Button'

export default function TripManageScreen({ route, navigation }: any) {
    const { tripId } = route.params || {}

    if (!tripId) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <Text style={styles.errorText}>ID du trajet manquant</Text>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Text style={{ color: colors.primary }}>Retour</Text>
                </TouchableOpacity>
            </View>
        )
    }

    const [refreshing, setRefreshing] = useState(false)
    const queryClient = useQueryClient()

    const { data: trip, isLoading: tripLoading, refetch: refetchTrip } = useQuery({
        queryKey: ['trip-detail', tripId],
        queryFn: async () => {
            const res = await tripsApi.getById(tripId)
            return res.data.data
        },
    })

    const { data: bookings, isLoading: bookingsLoading, refetch: refetchBookings } = useQuery({
        queryKey: ['trip-bookings', tripId],
        queryFn: async () => {
            const res = await bookingsApi.getByTrip(tripId)
            return res.data.data || []
        },
    })

    const updateBookingMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: string }) =>
            bookingsApi.updateStatus(id, status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['trip-bookings', tripId] })
            queryClient.invalidateQueries({ queryKey: ['trip-detail', tripId] })
        },
        onError: (error: any) => {
            Alert.alert(
                'Erreur',
                error?.response?.data?.message || 'Une erreur est survenue lors de la mise à jour'
            );
        }
    })

    const cancelTripMutation = useMutation({
        mutationFn: (reason: string) => tripsApi.cancel(tripId, reason),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] })
            navigation.goBack()
        },
    })

    const onRefresh = useCallback(async () => {
        setRefreshing(true)
        await Promise.all([refetchTrip(), refetchBookings()])
        setRefreshing(false)
    }, [])

    const handleBookingAction = (bookingId: string, action: 'confirmed' | 'cancelled', name: string) => {
        const label = action === 'confirmed' ? 'Confirmer' : 'Refuser'
        Alert.alert(
            `${label} la réservation`,
            `Voulez-vous ${label.toLowerCase()} la réservation de ${name} ?`,
            [
                { text: 'Annuler', style: 'cancel' },
                {
                    text: label,
                    style: action === 'cancelled' ? 'destructive' : 'default',
                    onPress: () => updateBookingMutation.mutate({ id: bookingId, status: action })
                },
            ]
        )
    }

    const handleCancelTrip = () => {
        Alert.alert(
            'Annuler le trajet',
            'Voulez-vous vraiment annuler ce trajet ? Tous les passagers seront notifiés.',
            [
                { text: 'Non', style: 'cancel' },
                {
                    text: 'Oui, annuler',
                    style: 'destructive',
                    onPress: () => cancelTripMutation.mutate('Annulé par le conducteur')
                },
            ]
        )
    }

    if (tripLoading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        )
    }

    const bookingsList = bookings || []
    const pendingBookings = bookingsList.filter((b: any) => b.status === 'pending')
    const confirmedBookings = bookingsList.filter((b: any) => b.status === 'confirmed')

    const statusColors: Record<string, string> = {
        active: '#10b981', scheduled: '#3b82f6', in_progress: '#f59e0b',
        completed: '#6b7280', cancelled: '#ef4444',
    }

    return (
        <View style={styles.container}>
            <ScrollView
                style={{ flex: 1 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={styles.headerRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <Ionicons name="arrow-back" size={22} color="#334155" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Gestion du trajet</Text>
                    <View style={{ width: 44 }} />
                </View>

                {/* Trip Info Card */}
                <View style={styles.tripCard}>
                    <View style={styles.tripStatus}>
                        <View style={[styles.statusBadge, { backgroundColor: (statusColors[trip?.status] || '#6b7280') + '15' }]}>
                            <View style={[styles.statusDot, { backgroundColor: statusColors[trip?.status] || '#6b7280' }]} />
                            <Text style={[styles.statusLabel, { color: statusColors[trip?.status] || '#6b7280' }]}>
                                {trip?.status === 'active' ? 'Actif' : trip?.status === 'completed' ? 'Terminé' : trip?.status}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.tripRoute}>
                        <View style={styles.routeDots}>
                            <View style={[styles.dot, { backgroundColor: '#10b981' }]} />
                            <View style={styles.dotLine} />
                            <View style={[styles.dot, { backgroundColor: '#f59e0b' }]} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.cityText}>{trip?.from_wilaya_name || '—'}</Text>
                            <Text style={styles.cityText}>{trip?.to_wilaya_name || '—'}</Text>
                        </View>
                    </View>

                    <View style={styles.tripMeta}>
                        <View style={styles.metaItem}>
                            <Ionicons name="calendar-outline" size={16} color="#64748b" />
                            <Text style={styles.metaText}>
                                {trip?.departure_date ? new Date(trip.departure_date).toLocaleDateString('fr-FR') : '—'}
                            </Text>
                        </View>
                        <View style={styles.metaItem}>
                            <Ionicons name="people-outline" size={16} color="#64748b" />
                            <Text style={styles.metaText}>{trip?.available_seats}/{trip?.total_seats} places</Text>
                        </View>
                        <View style={styles.metaItem}>
                            <Ionicons name="pricetag-outline" size={16} color="#64748b" />
                            <Text style={styles.metaText}>{trip?.price_per_seat} DZD</Text>
                        </View>
                    </View>
                </View>

                {/* Pending Bookings */}
                {pendingBookings.length > 0 && (
                    <>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Demandes en attente</Text>
                            <View style={styles.countBadge}>
                                <Text style={styles.countText}>{pendingBookings.length}</Text>
                            </View>
                        </View>

                        {pendingBookings.map((booking: any) => (
                            <View key={booking.id} style={styles.bookingCard}>
                                <View style={styles.bookingInfo}>
                                    <View style={styles.avatarPlaceholder}>
                                        <Ionicons name="person" size={20} color="#fff" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.passengerName}>
                                            {booking.user?.first_name || 'Passager'} {booking.user?.last_name?.charAt(0) || ''}.
                                        </Text>
                                        <Text style={styles.bookingMeta}>
                                            {booking.seats_booked || 1} place(s) · {booking.total_price || '—'} DZD
                                        </Text>
                                    </View>
                                </View>
                                <View style={styles.bookingActions}>
                                    <TouchableOpacity
                                        style={styles.confirmBtn}
                                        onPress={() => handleBookingAction(booking.id, 'confirmed', booking.user?.first_name || 'Passager')}
                                    >
                                        <Ionicons name="checkmark" size={18} color="#fff" />
                                        <Text style={styles.confirmText}>Accepter</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.rejectBtn}
                                        onPress={() => handleBookingAction(booking.id, 'cancelled', booking.user?.first_name || 'Passager')}
                                    >
                                        <Ionicons name="close" size={18} color="#ef4444" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}
                    </>
                )}

                {/* Confirmed Bookings */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Passagers confirmés</Text>
                    <View style={[styles.countBadge, { backgroundColor: '#10b98115' }]}>
                        <Text style={[styles.countText, { color: '#10b981' }]}>{confirmedBookings.length}</Text>
                    </View>
                </View>

                {confirmedBookings.length > 0 ? (
                    confirmedBookings.map((booking: any) => (
                        <View key={booking.id} style={styles.confirmedCard}>
                            <View style={styles.bookingInfo}>
                                <View style={[styles.avatarPlaceholder, { backgroundColor: '#10b981' }]}>
                                    <Ionicons name="checkmark" size={20} color="#fff" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.passengerName}>
                                        {booking.user?.first_name || 'Passager'} {booking.user?.last_name?.charAt(0) || ''}.
                                    </Text>
                                    <Text style={styles.bookingMeta}>
                                        {booking.seats_booked || 1} place(s) · {booking.total_price || '—'} DZD
                                    </Text>
                                </View>
                                <TouchableOpacity style={styles.contactBtn}>
                                    <Ionicons name="chatbubble-outline" size={16} color="#3b82f6" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))
                ) : (
                    <View style={styles.emptyBookings}>
                        <Text style={styles.emptyBookingsText}>Aucun passager confirmé</Text>
                    </View>
                )}

                {/* Cancel Trip */}
                {trip?.status === 'active' && (
                    <TouchableOpacity style={styles.cancelTripBtn} onPress={handleCancelTrip}>
                        <Ionicons name="close-circle-outline" size={20} color="#ef4444" />
                        <Text style={styles.cancelTripText}>Annuler ce trajet</Text>
                    </TouchableOpacity>
                )}

                <View style={{ height: 100 }} />
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundLight },
    errorText: { fontSize: 16, color: '#ef4444', marginBottom: 16 },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 12 },
    backBtn: { width: 44, height: 44, borderRadius: radius.lg, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
    headerTitle: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
    tripCard: { marginHorizontal: spacing.xl, backgroundColor: '#fff', borderRadius: radius.xxl, padding: spacing.xxl, marginTop: spacing.md, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, elevation: 2 },
    tripStatus: { marginBottom: 16 },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 10, alignSelf: 'flex-start' },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
    tripRoute: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    routeDots: { alignItems: 'center', gap: 4, height: 44, justifyContent: 'space-between' },
    dot: { width: 10, height: 10, borderRadius: 5 },
    dotLine: { width: 2, flex: 1, backgroundColor: '#e2e8f0' },
    cityText: { fontSize: 17, fontWeight: '800', color: colors.textPrimary, marginVertical: 3 },
    tripMeta: { flexDirection: 'row', gap: 16, marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    metaText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, marginTop: 28, marginBottom: 12 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
    countBadge: { backgroundColor: '#f59e0b15', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
    countText: { fontSize: 12, fontWeight: '800', color: '#f59e0b' },
    bookingCard: { marginHorizontal: spacing.xl, backgroundColor: '#fff', borderRadius: radius.xl, padding: spacing.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: '#f59e0b30' },
    bookingInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatarPlaceholder: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: '#f59e0b', alignItems: 'center', justifyContent: 'center' },
    passengerName: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
    bookingMeta: { fontSize: 12, fontWeight: '600', color: colors.textMuted, marginTop: 2 },
    bookingActions: { flexDirection: 'row', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
    confirmBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, backgroundColor: colors.success || '#10b981', borderRadius: radius.md },
    confirmText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    rejectBtn: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: '#ef444410', alignItems: 'center', justifyContent: 'center' },
    confirmedCard: { marginHorizontal: spacing.xl, backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: '#10b98120' },
    contactBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#3b82f610', alignItems: 'center', justifyContent: 'center' },
    emptyBookings: { marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center' },
    emptyBookingsText: { fontSize: 13, fontWeight: '600', color: '#94a3b8' },
    cancelTripBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: spacing.xl, marginTop: spacing.xxl, paddingVertical: 14, backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: '#ef444430' },
    cancelTripText: { fontSize: 14, fontWeight: '700', color: '#ef4444' },
})
