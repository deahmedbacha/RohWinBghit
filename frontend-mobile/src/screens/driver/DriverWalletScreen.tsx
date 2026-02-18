import React, { useState, useCallback } from 'react'
import {
    View, Text, ScrollView, TouchableOpacity, RefreshControl,
    StyleSheet, ActivityIndicator
} from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { driverApi, paymentsApi } from '../../services/api'

export default function DriverWalletScreen() {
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

    const { data: transactions, refetch: refetchTxn } = useQuery({
        queryKey: ['driver-transactions'],
        queryFn: async () => {
            try {
                const res = await driverApi.getTransactions()
                return res.data.data || []
            } catch { return [] }
        },
    })

    const onRefresh = useCallback(async () => {
        setRefreshing(true)
        await Promise.all([refetchStats(), refetchTxn()])
        setRefreshing(false)
    }, [])

    const balance = stats?.totalRevenue || 0
    const txnList = transactions || []

    return (
        <View style={styles.container}>
            <ScrollView
                style={{ flex: 1 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" />}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.title}>Mon Portefeuille</Text>
                </View>

                {/* Balance Card */}
                <View style={styles.balanceCard}>
                    <Text style={styles.balanceLabel}>Solde Total</Text>
                    <Text style={styles.balanceValue}>{balance.toLocaleString()} <Text style={styles.currency}>DZD</Text></Text>
                    <View style={styles.balanceActions}>
                        <TouchableOpacity style={styles.actionBtn}>
                            <Ionicons name="download-outline" size={18} color="#fff" />
                            <Text style={styles.actionText}>Retirer</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.actionBtn, styles.actionBtnSecondary]}>
                            <Ionicons name="stats-chart-outline" size={18} color="#10b981" />
                            <Text style={[styles.actionText, { color: '#10b981' }]}>Détails</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Quick Stats */}
                <View style={styles.statsRow}>
                    <View style={styles.miniStat}>
                        <Ionicons name="trending-up" size={20} color="#10b981" />
                        <Text style={styles.miniStatValue}>{stats?.completedTrips || 0}</Text>
                        <Text style={styles.miniStatLabel}>Terminés</Text>
                    </View>
                    <View style={styles.miniStat}>
                        <Ionicons name="star" size={20} color="#f59e0b" />
                        <Text style={styles.miniStatValue}>{stats?.avgRating ? stats.avgRating.toFixed(1) : '—'}</Text>
                        <Text style={styles.miniStatLabel}>Note moy.</Text>
                    </View>
                    <View style={styles.miniStat}>
                        <Ionicons name="people" size={20} color="#3b82f6" />
                        <Text style={styles.miniStatValue}>{stats?.totalPassengers || 0}</Text>
                        <Text style={styles.miniStatLabel}>Passagers</Text>
                    </View>
                </View>

                {/* Transactions */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Historique</Text>
                </View>

                {txnList.length > 0 ? (
                    txnList.map((txn: any, i: number) => (
                        <View key={txn.id || i} style={styles.txnCard}>
                            <View style={[styles.txnIcon, { backgroundColor: txn.type === 'credit' ? '#10b98115' : '#ef444415' }]}>
                                <Ionicons
                                    name={txn.type === 'credit' ? 'arrow-down' : 'arrow-up'}
                                    size={18}
                                    color={txn.type === 'credit' ? '#10b981' : '#ef4444'}
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.txnTitle}>{txn.description || 'Transaction'}</Text>
                                <Text style={styles.txnDate}>
                                    {txn.created_at ? new Date(txn.created_at).toLocaleDateString('fr-FR') : ''}
                                </Text>
                            </View>
                            <Text style={[styles.txnAmount, { color: txn.type === 'credit' ? '#10b981' : '#ef4444' }]}>
                                {txn.type === 'credit' ? '+' : '-'}{txn.amount} DZD
                            </Text>
                        </View>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="receipt-outline" size={48} color="#cbd5e1" />
                        <Text style={styles.emptyText}>Aucune transaction</Text>
                        <Text style={styles.emptySubtext}>Les revenus de vos trajets apparaîtront ici</Text>
                    </View>
                )}

                <View style={{ height: 100 }} />
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 12 },
    title: { fontSize: 28, fontWeight: '800', color: '#0f172a', letterSpacing: -0.5 },
    balanceCard: { marginHorizontal: 20, backgroundColor: '#0f172a', borderRadius: 24, padding: 28, marginTop: 12 },
    balanceLabel: { fontSize: 11, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 },
    balanceValue: { fontSize: 36, fontWeight: '800', color: '#fff', marginTop: 8, letterSpacing: -1 },
    currency: { fontSize: 16, fontWeight: '700', color: '#64748b' },
    balanceActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
    actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#10b981', borderRadius: 14 },
    actionBtnSecondary: { backgroundColor: '#10b98115' },
    actionText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    statsRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 10, marginTop: 20 },
    miniStat: { flex: 1, backgroundColor: '#fff', borderRadius: 18, padding: 16, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, elevation: 1 },
    miniStatValue: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginTop: 8 },
    miniStatLabel: { fontSize: 10, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
    sectionHeader: { paddingHorizontal: 20, marginTop: 28, marginBottom: 12 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
    txnCard: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 8, gap: 12, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 6, elevation: 1 },
    txnIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    txnTitle: { fontSize: 14, fontWeight: '700', color: '#334155' },
    txnDate: { fontSize: 11, color: '#94a3b8', fontWeight: '600', marginTop: 2 },
    txnAmount: { fontSize: 15, fontWeight: '800' },
    emptyState: { alignItems: 'center', paddingVertical: 40, marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 24, marginTop: 10 },
    emptyText: { fontSize: 15, fontWeight: '700', color: '#94a3b8', marginTop: 12 },
    emptySubtext: { fontSize: 12, color: '#cbd5e1', fontWeight: '600', marginTop: 4, textAlign: 'center' },
})
