import React, { useState, useCallback } from 'react'
import {
    View, Text, ScrollView, TouchableOpacity, RefreshControl,
    StyleSheet, ActivityIndicator, Alert, Platform
} from 'react-native'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { vehiclesApi } from '../../services/api'
import { useNavigation } from '@react-navigation/native'

export default function DriverVehiclesScreen() {
    const navigation = useNavigation<any>()
    const [refreshing, setRefreshing] = useState(false)
    const queryClient = useQueryClient()

    const { data: vehiclesData, isLoading, refetch } = useQuery({
        queryKey: ['driver-vehicles'],
        queryFn: async () => {
            const res = await vehiclesApi.getMyVehicles()
            return res.data.data || []
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => vehiclesApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] })
        },
    })

    const vehicles = vehiclesData || []

    const onRefresh = useCallback(async () => {
        setRefreshing(true)
        await refetch()
        setRefreshing(false)
    }, [])

    const handleDelete = (id: string, name: string) => {
        Alert.alert(
            'Supprimer le véhicule',
            `Voulez-vous vraiment supprimer ${name} ?`,
            [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Supprimer', style: 'destructive', onPress: () => deleteMutation.mutate(id) }
            ]
        )
    }

    const verificationColors: Record<string, { bg: string; text: string; label: string }> = {
        verified: { bg: '#10b98115', text: '#10b981', label: 'Vérifié' },
        pending: { bg: '#f59e0b15', text: '#f59e0b', label: 'En attente' },
        rejected: { bg: '#ef444415', text: '#ef4444', label: 'Rejeté' },
        unverified: { bg: '#64748b15', text: '#64748b', label: 'Non soumis' },
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.title}>Mes Véhicules</Text>
                <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddVehicle')}>
                    <Ionicons name="add" size={24} color="#fff" />
                </TouchableOpacity>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" />}
                showsVerticalScrollIndicator={false}
            >
                {isLoading ? (
                    <ActivityIndicator style={{ marginTop: 60 }} color="#10b981" />
                ) : vehicles.length > 0 ? (
                    vehicles.map((v: any) => {
                        const status = v.verification_status || (v.is_verified ? 'verified' : 'unverified')
                        const statusInfo = verificationColors[status] || verificationColors.unverified
                        return (
                            <View key={v.id} style={styles.vehicleCard}>
                                <View style={styles.vehicleHeader}>
                                    <View style={styles.vehicleIconWrap}>
                                        <Ionicons name="car-sport" size={24} color="#10b981" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.vehicleName}>{v.brand} {v.model}</Text>
                                        <Text style={styles.vehiclePlate}>{v.license_plate || v.plate || '—'}</Text>
                                    </View>
                                    <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
                                        <Text style={[styles.statusText, { color: statusInfo.text }]}>{statusInfo.label}</Text>
                                    </View>
                                </View>

                                <View style={styles.vehicleDetails}>
                                    <View style={styles.detailItem}>
                                        <Ionicons name="calendar-outline" size={16} color="#94a3b8" />
                                        <Text style={styles.detailText}>{v.year || '—'}</Text>
                                    </View>
                                    <View style={styles.detailItem}>
                                        <Ionicons name="color-palette-outline" size={16} color="#94a3b8" />
                                        <Text style={styles.detailText}>{v.color || '—'}</Text>
                                    </View>
                                    <View style={styles.detailItem}>
                                        <Ionicons name="people-outline" size={16} color="#94a3b8" />
                                        <Text style={styles.detailText}>{v.seats || v.capacity || '—'} places</Text>
                                    </View>
                                </View>

                                <View style={styles.vehicleActions}>
                                    <TouchableOpacity style={styles.editBtn}>
                                        <Ionicons name="create-outline" size={16} color="#3b82f6" />
                                        <Text style={styles.editText}>Modifier</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.deleteBtn}
                                        onPress={() => handleDelete(v.id, `${v.brand} ${v.model}`)}
                                    >
                                        <Ionicons name="trash-outline" size={16} color="#ef4444" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )
                    })
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="car-outline" size={56} color="#cbd5e1" />
                        <Text style={styles.emptyTitle}>Aucun véhicule</Text>
                        <Text style={styles.emptySubtext}>Ajoutez votre véhicule pour commencer à publier des trajets</Text>
                        <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('AddVehicle')}>
                            <Text style={styles.emptyBtnText}>Ajouter un véhicule</Text>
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
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 12 },
    title: { fontSize: 28, fontWeight: '800', color: '#0f172a', letterSpacing: -0.5 },
    addBtn: {
        width: 44, height: 44, borderRadius: 16, backgroundColor: '#10b981', alignItems: 'center', justifyContent: 'center',
        ...Platform.select({
            web: { boxShadow: '0px 4px 8px rgba(16, 185, 129, 0.3)' },
            default: { shadowColor: '#10b981', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 }
        })
    },
    vehicleCard: {
        marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 22, padding: 20, marginBottom: 12,
        ...Platform.select({
            web: { boxShadow: '0px 0px 8px rgba(0, 0, 0, 0.03)' },
            default: { shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 1 }
        })
    },
    vehicleHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    vehicleIconWrap: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#10b98115', alignItems: 'center', justifyContent: 'center' },
    vehicleName: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
    vehiclePlate: { fontSize: 12, fontWeight: '600', color: '#94a3b8', marginTop: 2 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
    statusText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
    vehicleDetails: { flexDirection: 'row', gap: 16, marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
    detailItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    detailText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
    vehicleActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
    editBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#3b82f615', borderRadius: 10 },
    editText: { fontSize: 12, fontWeight: '700', color: '#3b82f6' },
    deleteBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#ef444410', alignItems: 'center', justifyContent: 'center' },
    emptyState: { alignItems: 'center', paddingVertical: 60, marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 24, marginTop: 20 },
    emptyTitle: { fontSize: 17, fontWeight: '800', color: '#94a3b8', marginTop: 16 },
    emptySubtext: { fontSize: 13, color: '#cbd5e1', fontWeight: '600', marginTop: 4, textAlign: 'center', paddingHorizontal: 30 },
    emptyBtn: { marginTop: 20, paddingHorizontal: 28, paddingVertical: 14, backgroundColor: '#10b981', borderRadius: 14 },
    emptyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
})
