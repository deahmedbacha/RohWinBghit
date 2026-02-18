import React, { useCallback, useState } from 'react'
import {
    View, Text, ScrollView, TouchableOpacity, RefreshControl,
    StyleSheet, Dimensions, ActivityIndicator
} from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { driverApi, tripsApi, bookingsApi } from '../../services/api'
import { useAuthStore } from '../../store/authStore'

const { width } = Dimensions.get('window')

export default function DriverDashboardScreen({ navigation }: any) {
    const user = useAuthStore(state => state.user)
    const [refreshing, setRefreshing] = useState(false)

    const { data: stats, refetch: refetchStats } = useQuery({
        queryKey: ['driver-stats'],
        queryFn: async () => {
            try {
                const res = await driverApi.getStats()
                return res.data.data
            } catch { return null }
        },
    })

    const { data: myTrips, refetch: refetchTrips } = useQuery({
        queryKey: ['driver-my-trips'],
        queryFn: async () => {
            const res = await tripsApi.getMyTrips({ status: 'active' })
            return res.data.data?.trips || []
        },
    })

    const onRefresh = useCallback(async () => {
        setRefreshing(true)
        await Promise.all([refetchStats(), refetchTrips()])
        setRefreshing(false)
    }, [])

    const upcomingTrips = myTrips || []

    const statCards = [
        { label: 'Trajets', value: stats?.totalTrips || 0, icon: 'car-outline', color: '#10b981' },
        { label: 'Revenus', value: `${(stats?.totalRevenue || 0).toLocaleString()}`, icon: 'wallet-outline', color: '#f59e0b' },
        { label: 'Note', value: stats?.avgRating ? stats.avgRating.toFixed(1) : '—', icon: 'star-outline', color: '#8b5cf6' },
        { label: 'Actifs', value: upcomingTrips.length, icon: 'time-outline', color: '#3b82f6' },
    ]

    return (
        <View style={styles.container}>
            <ScrollView
                style={styles.scrollView}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" />}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.greeting}>Bonjour, {user?.firstName || 'Conducteur'} 👋</Text>
                        <Text style={styles.subtitle}>Tableau de bord conducteur</Text>
                    </View>
                    <TouchableOpacity style={styles.notifBtn}>
                        <Ionicons name="notifications-outline" size={24} color="#334155" />
                    </TouchableOpacity>
                </View>

                {/* Quick Action */}
                <TouchableOpacity
                    style={styles.publishBanner}
                    onPress={() => navigation.navigate('PublishTrip')}
                >
                    <View style={styles.publishLeft}>
                        <Ionicons name="add-circle" size={28} color="#fff" />
                        <View style={{ marginLeft: 12 }}>
                            <Text style={styles.publishTitle}>Publier un trajet</Text>
                            <Text style={styles.publishSub}>Trouvez des passagers maintenant</Text>
                        </View>
                    </View>
                    <Ionicons name="arrow-forward" size={20} color="#fff" />
                </TouchableOpacity>

                {/* Stats Grid */}
                <View style={styles.statsGrid}>
                    {statCards.map((card, i) => (
                        <View key={i} style={styles.statCard}>
                            <View style={[styles.statIcon, { backgroundColor: card.color + '15' }]}>
                                <Ionicons name={card.icon as any} size={20} color={card.color} />
                            </View>
                            <Text style={styles.statValue}>{card.value}</Text>
                            <Text style={styles.statLabel}>{card.label}</Text>
                        </View>
                    ))}
                </View>

                {/* Upcoming Trips */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Trajets à venir</Text>
                    <TouchableOpacity onPress={() => navigation.navigate('DriverTrips')}>
                        <Text style={styles.seeAll}>Voir tout</Text>
                    </TouchableOpacity>
                </View>

                {upcomingTrips.length > 0 ? (
                    upcomingTrips.slice(0, 3).map((trip: any, i: number) => (
                        <TouchableOpacity
                            key={trip.id || i}
                            style={styles.tripCard}
                            onPress={() => navigation.navigate('TripManage', { tripId: trip.id })}
                        >
                            <View style={styles.tripRoute}>
                                <View style={styles.routeDots}>
                                    <View style={[styles.dot, { backgroundColor: '#10b981' }]} />
                                    <View style={styles.dotLine} />
                                    <View style={[styles.dot, { backgroundColor: '#f59e0b' }]} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.cityText}>{trip.from_wilaya_name || trip.fromCity || '—'}</Text>
                                    <Text style={styles.cityText}>{trip.to_wilaya_name || trip.toCity || '—'}</Text>
                                </View>
                            </View>
                            <View style={styles.tripMeta}>
                                <Text style={styles.tripPrice}>{trip.price_per_seat || trip.price} DZD</Text>
                                <Text style={styles.tripSeats}>
                                    {trip.available_seats || trip.availableSeats}/{trip.total_seats || trip.totalSeats} places
                                </Text>
                            </View>
                        </TouchableOpacity>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="car-outline" size={48} color="#cbd5e1" />
                        <Text style={styles.emptyText}>Aucun trajet actif</Text>
                        <TouchableOpacity
                            style={styles.emptyBtn}
                            onPress={() => navigation.navigate('PublishTrip')}
                        >
                            <Text style={styles.emptyBtnText}>Publier un trajet</Text>
                        </TouchableOpacity>
                    </View>
                )}

                <View style={{ height: 100 }} />
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    scrollView: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
    greeting: { fontSize: 24, fontWeight: '800', color: '#0f172a', letterSpacing: -0.5 },
    subtitle: { fontSize: 13, color: '#64748b', marginTop: 4, fontWeight: '600' },
    notifBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
    publishBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#10b981', marginHorizontal: 20, marginTop: 16, borderRadius: 20, padding: 20 },
    publishLeft: { flexDirection: 'row', alignItems: 'center' },
    publishTitle: { color: '#fff', fontWeight: '800', fontSize: 16 },
    publishSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600', marginTop: 2 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, marginTop: 20, gap: 8 },
    statCard: { width: (width - 48) / 2, backgroundColor: '#fff', borderRadius: 20, padding: 20, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, elevation: 1, marginBottom: 0 },
    statIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    statValue: { fontSize: 24, fontWeight: '800', color: '#0f172a', letterSpacing: -0.5 },
    statLabel: { fontSize: 11, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginTop: 4 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginTop: 28, marginBottom: 12 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
    seeAll: { fontSize: 13, fontWeight: '700', color: '#10b981' },
    tripCard: { marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 10, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, elevation: 1 },
    tripRoute: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    routeDots: { alignItems: 'center', gap: 4, height: 40, justifyContent: 'space-between' },
    dot: { width: 8, height: 8, borderRadius: 4 },
    dotLine: { width: 2, flex: 1, backgroundColor: '#e2e8f0' },
    cityText: { fontSize: 14, fontWeight: '700', color: '#334155', marginVertical: 2 },
    tripMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
    tripPrice: { fontSize: 16, fontWeight: '800', color: '#10b981' },
    tripSeats: { fontSize: 13, fontWeight: '600', color: '#64748b' },
    emptyState: { alignItems: 'center', paddingVertical: 40, marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 24, marginTop: 8 },
    emptyText: { fontSize: 15, fontWeight: '700', color: '#94a3b8', marginTop: 12 },
    emptyBtn: { marginTop: 16, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: '#10b981', borderRadius: 14 },
    emptyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
})
