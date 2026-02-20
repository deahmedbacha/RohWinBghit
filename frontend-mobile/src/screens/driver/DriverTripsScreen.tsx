import React, { useState, useCallback } from 'react'
import {
    View, Text, TouchableOpacity, RefreshControl,
    StyleSheet, ActivityIndicator, Platform, FlatList, ScrollView
} from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { tripsApi, bookingsApi } from '../../services/api'

type TripFilter = 'active' | 'completed' | 'cancelled'

export default function DriverTripsScreen({ navigation }: any) {
    const [filter, setFilter] = useState<TripFilter>('active')
    const [refreshing, setRefreshing] = useState(false)

    const { data: tripsData, isLoading, refetch } = useQuery({
        queryKey: ['driver-trips', filter],
        queryFn: async () => {
            const res = await tripsApi.getMyTrips({ status: filter })
            // The backend returns an array directly in data: { data: [...] }
            return Array.isArray(res.data.data) ? res.data.data : []
        },
    })

    const trips = tripsData || []

    const onRefresh = useCallback(async () => {
        setRefreshing(true)
        await refetch()
        setRefreshing(false)
    }, [])

    const filters: { id: TripFilter; label: string; icon: string }[] = [
        { id: 'active', label: 'Actifs', icon: 'radio-button-on' },
        { id: 'completed', label: 'Terminés', icon: 'checkmark-circle-outline' },
        { id: 'cancelled', label: 'Annulés', icon: 'close-circle-outline' },
    ]

    const statusColors: Record<string, string> = {
        active: '#10b981',
        scheduled: '#3b82f6',
        in_progress: '#f59e0b',
        completed: '#6b7280',
        cancelled: '#ef4444',
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.title}>Mes Trajets</Text>
                <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => navigation.navigate('PublishTrip')}
                >
                    <Ionicons name="add" size={24} color="#fff" />
                </TouchableOpacity>
            </View>

            {/* Filters */}
            <View style={styles.filterRow}>
                {filters.map(f => (
                    <TouchableOpacity
                        key={f.id}
                        style={[styles.filterBtn, filter === f.id && styles.filterActive]}
                        onPress={() => setFilter(f.id)}
                    >
                        <Ionicons
                            name={f.icon as any}
                            size={16}
                            color={filter === f.id ? '#fff' : '#64748b'}
                        />
                        <Text style={[styles.filterText, filter === f.id && styles.filterTextActive]}>
                            {f.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Trip List */}
            {isLoading ? (
                <ActivityIndicator style={{ marginTop: 60 }} color="#10b981" />
            ) : trips.length > 0 ? (
                <FlatList
                    data={trips}
                    keyExtractor={(trip: any) => trip.id.toString()}
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" />}
                    initialNumToRender={10}
                    windowSize={5}
                    removeClippedSubviews={true}
                    renderItem={({ item: trip }) => (
                        <TouchableOpacity
                            style={styles.tripCard}
                            onPress={() => navigation.navigate('TripManage', { tripId: trip.id })}
                        >
                            <View style={styles.tripHeader}>
                                <View style={[styles.statusBadge, { backgroundColor: (statusColors[trip.status] || '#6b7280') + '15' }]}>
                                    <View style={[styles.statusDot, { backgroundColor: statusColors[trip.status] || '#6b7280' }]} />
                                    <Text style={[styles.statusText, { color: statusColors[trip.status] || '#6b7280' }]}>
                                        {trip.status === 'active' ? 'Actif' : trip.status === 'completed' ? 'Terminé' : trip.status === 'cancelled' ? 'Annulé' : trip.status}
                                    </Text>
                                </View>
                                <Text style={styles.tripDate}>
                                    {(trip.departure_date || trip.departure?.date) ? new Date(trip.departure_date || trip.departure?.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—'}
                                </Text>
                            </View>

                            <View style={styles.tripRoute}>
                                <View style={styles.routeDots}>
                                    <View style={[styles.dot, { backgroundColor: '#10b981' }]} />
                                    <View style={styles.dotLine} />
                                    <View style={[styles.dot, { backgroundColor: '#f59e0b' }]} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.cityText}>{trip.from_wilaya_name || trip.fromCity || trip.from?.city || trip.from_city || '—'}</Text>
                                    <Text style={styles.cityText}>{trip.to_wilaya_name || trip.toCity || trip.to?.city || trip.to_city || '—'}</Text>
                                </View>
                            </View>

                            <View style={styles.tripFooter}>
                                <View style={styles.footerItem}>
                                    <Ionicons name="people-outline" size={16} color="#64748b" />
                                    <Text style={styles.footerText}>
                                        {trip.available_seats ?? trip.seats?.available ?? 0}/{trip.total_seats ?? trip.seats?.total ?? 0} places
                                    </Text>
                                </View>
                                <Text style={styles.priceText}>{trip.price_per_seat || trip.pricing?.perSeat || trip.price} DZD</Text>
                            </View>
                        </TouchableOpacity>
                    )}
                    ListFooterComponent={<View style={{ height: 100 }} />}
                />
            ) : (
                <View style={styles.emptyState}>
                    <Ionicons name="map-outline" size={48} color="#cbd5e1" />
                    <Text style={styles.emptyTitle}>Aucun trajet {filter === 'active' ? 'actif' : filter === 'completed' ? 'terminé' : 'annulé'}</Text>
                    {filter === 'active' && (
                        <TouchableOpacity
                            style={styles.emptyBtn}
                            onPress={() => navigation.navigate('PublishTrip')}
                        >
                            <Text style={styles.emptyBtnText}>Publier un trajet</Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 12 },
    title: { fontSize: 28, fontWeight: '800', color: '#0f172a', letterSpacing: -0.5 },
    addBtn: {
        width: 44, height: 44, borderRadius: 16, backgroundColor: '#10b981', alignItems: 'center', justifyContent: 'center',
        ...Platform.select({
            web: { boxShadow: '0px 4px 8px rgba(16, 185, 129, 0.3)' },
            default: { shadowColor: '#10b981', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 }
        })
    },
    filterRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 16 },
    filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0' },
    filterActive: { backgroundColor: '#10b981', borderColor: '#10b981' },
    filterText: { fontSize: 13, fontWeight: '700', color: '#64748b' },
    filterTextActive: { color: '#fff' },
    tripCard: {
        marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 10,
        ...Platform.select({
            web: { boxShadow: '0px 0px 8px rgba(0, 0, 0, 0.03)' },
            default: { shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 1 }
        })
    },
    tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
    tripDate: { fontSize: 13, fontWeight: '600', color: '#64748b' },
    tripRoute: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    routeDots: { alignItems: 'center', gap: 4, height: 40, justifyContent: 'space-between' },
    dot: { width: 8, height: 8, borderRadius: 4 },
    dotLine: { width: 2, flex: 1, backgroundColor: '#e2e8f0' },
    cityText: { fontSize: 15, fontWeight: '700', color: '#334155', marginVertical: 2 },
    tripFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
    footerItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    footerText: { fontSize: 13, fontWeight: '600', color: '#64748b' },
    priceText: { fontSize: 16, fontWeight: '800', color: '#10b981' },
    emptyState: { alignItems: 'center', paddingVertical: 60, marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 24, marginTop: 20 },
    emptyTitle: { fontSize: 15, fontWeight: '700', color: '#94a3b8', marginTop: 12 },
    emptyBtn: { marginTop: 16, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: '#10b981', borderRadius: 14 },
    emptyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
})
