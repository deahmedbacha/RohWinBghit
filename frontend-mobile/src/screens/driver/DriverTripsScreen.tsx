import React, { useState } from 'react';
import {
    View, TouchableOpacity, RefreshControl,
    StyleSheet, ActivityIndicator, Platform, FlatList
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Plus, MapPin, Calendar, Clock, Users, ChevronRight, Filter, Car } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, shadows, typography } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { EmptyState } from '../../components/common/States';
import { tripsApi } from '../../services/api';

type TripFilter = 'active' | 'completed' | 'cancelled';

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

    const trips = tripsData || [];

    const onRefresh = React.useCallback(async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    }, []);

    const handleFilterChange = (newFilter: TripFilter) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setFilter(newFilter);
    };

    const filters: { id: TripFilter; label: string; icon: string }[] = [
        { id: 'active', label: 'Actifs', icon: 'radio-button-on' },
        { id: 'completed', label: 'Terminés', icon: 'checkmark-circle-outline' },
        { id: 'cancelled', label: 'Annulés', icon: 'close-circle-outline' },
    ];

    const statusColors: Record<string, string> = {
        active: '#10b981',
        scheduled: '#3b82f6',
        in_progress: '#f59e0b',
        completed: '#6b7280',
        cancelled: '#ef4444',
    };

    const renderHeader = () => (
        <View style={styles.headerWrapper}>
            <BlurView intensity={Platform.OS === 'ios' ? 80 : 100} tint="light" style={StyleSheet.absoluteFill} />
            <View style={styles.header}>
                <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Mes Trajets</Typography>
                <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        navigation.navigate('PublishTrip');
                    }}
                >
                    <Plus size={24} color="#fff" />
                </TouchableOpacity>
            </View>

            <View style={styles.filterBar}>
                {filters.map(f => (
                    <TouchableOpacity
                        key={f.id}
                        style={[styles.filterTab, filter === f.id && styles.activeFilterTab]}
                        onPress={() => handleFilterChange(f.id)}
                    >
                        <Typography
                            variant="micro"
                            color={filter === f.id ? colors.textWhite : colors.textSecondary}
                            style={{ fontWeight: '800' }}
                        >
                            {f.label.toUpperCase()}
                        </Typography>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            {renderHeader()}

            {isLoading ? (
                <View style={styles.loadingBox}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : (
                <FlatList
                    data={trips}
                    keyExtractor={(trip: any) => trip.id.toString()}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            tintColor={colors.primary}
                        />
                    }
                    renderItem={({ item: trip }) => (
                        <TouchableOpacity
                            style={styles.tripCard}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                navigation.navigate('TripManage', { tripId: trip.id });
                            }}
                        >
                            <View style={styles.tripCardHeader}>
                                <View style={[styles.statusBadge, { backgroundColor: (statusColors[trip.status] || '#6b7280') + '15' }]}>
                                    <View style={[styles.statusDot, { backgroundColor: statusColors[trip.status] || '#6b7280' }]} />
                                    <Typography
                                        variant="micro"
                                        color={statusColors[trip.status] || '#6b7280'}
                                        style={{ fontWeight: '900' }}
                                    >
                                        {trip.status === 'active' ? 'ACTIF' : trip.status === 'completed' ? 'TERMINÉ' : trip.status === 'cancelled' ? 'ANNULÉ' : trip.status.toUpperCase()}
                                    </Typography>
                                </View>
                                <Typography variant="captionBold" color={colors.textMuted}>
                                    {trip.departure?.date ? format(new Date(trip.departure.date), 'dd MMM', { locale: fr }) : '—'}
                                </Typography>
                            </View>

                            <View style={styles.routeContainer}>
                                <View style={styles.timelineColumn}>
                                    <View style={[styles.timelineDot, { backgroundColor: colors.primary }]} />
                                    <View style={styles.timelineDashedLine} />
                                    <View style={[styles.timelineDot, { backgroundColor: colors.secondary }]} />
                                </View>
                                <View style={styles.citiesColumn}>
                                    <View style={styles.cityRow}>
                                        <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>{trip.from?.city || trip.from_city || '—'}</Typography>
                                        <Typography variant="micro" color={colors.textMuted}>{trip.departure?.time || '--:--'}</Typography>
                                    </View>
                                    <View style={styles.cityRow}>
                                        <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>{trip.to?.city || trip.to_city || '—'}</Typography>
                                        <Typography variant="micro" color={colors.textMuted}>Arrivée</Typography>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.tripCardFooter}>
                                <View style={styles.footerInfo}>
                                    <Users size={16} color={colors.textMuted} />
                                    <Typography variant="caption" color={colors.textMuted} style={{ marginLeft: 6 }}>
                                        {trip.seats?.available ?? 0}/{trip.seats?.total ?? 0} places
                                    </Typography>
                                </View>
                                <Typography variant="cardTitle" color={colors.primary} style={{ fontWeight: '900' }}>
                                    {trip.pricing?.perSeat || trip.price} DZD
                                </Typography>
                            </View>
                        </TouchableOpacity>
                    )}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <EmptyState
                                title={`Aucun trajet ${filter === 'active' ? 'actif' : filter === 'completed' ? 'terminé' : 'annulé'}`}
                                subtitle="Besoin de voyager ? Publiez un nouveau trajet pour commencer."
                            />
                        </View>
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.backgroundLight
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: colors.border + '20',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
    },
    addBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.bordeaux,
    },
    filterBar: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
        gap: spacing.md,
    },
    filterTab: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        backgroundColor: colors.backgroundLight,
        borderWidth: 1,
        borderColor: colors.border,
    },
    activeFilterTab: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        ...shadows.bordeaux,
    },
    loadingBox: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        paddingTop: spacing.lg,
        paddingBottom: 100,
    },
    tripCard: {
        marginHorizontal: spacing.xl,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        marginBottom: spacing.md,
        borderWidth: 1,
        borderColor: colors.border + '50',
        ...shadows.sm,
    },
    tripCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: radius.full,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    routeContainer: {
        flexDirection: 'row',
        gap: spacing.lg,
        marginBottom: spacing.xl,
    },
    timelineColumn: {
        width: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 4,
    },
    timelineDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: colors.backgroundCard,
        zIndex: 1,
    },
    timelineDashedLine: {
        position: 'absolute',
        top: 15,
        bottom: 15,
        width: 1.5,
        backgroundColor: colors.border,
        opacity: 0.5,
    },
    citiesColumn: {
        flex: 1,
        gap: spacing.xxl,
    },
    cityRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    tripCardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: spacing.md,
        paddingTop: spacing.lg,
        borderTopWidth: 1,
        borderTopColor: colors.border + '40',
    },
    footerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    emptyContainer: {
        paddingTop: 100,
    },
});
