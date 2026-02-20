import React, { useState, useEffect, useRef } from 'react';
import {
    StyleSheet,
    View,
    ScrollView,
    TouchableOpacity,
    Animated,
    Dimensions,
    RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import {
    Plus,
    Wallet,
    TrendingUp,
    Star,
    Calendar,
    ChevronRight,
    Bell,
    MapPin,
    Clock,
    Users
} from 'lucide-react-native';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { useAuthStore } from '../../store/authStore';
import { driverApi, tripsApi } from '../../services/api';

const { width } = Dimensions.get('window');

const AnimatedCounter = ({ value, duration = 2000 }: { value: number; duration?: number }) => {
    const [displayValue, setDisplayValue] = useState(0);
    const counterAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(counterAnim, {
            toValue: value,
            duration: duration,
            useNativeDriver: false,
        }).start();

        const listener = counterAnim.addListener(({ value: val }) => {
            setDisplayValue(Math.floor(val));
        });

        return () => counterAnim.removeListener(listener);
    }, [value]);

    return <>{displayValue.toLocaleString()}</>;
};

const DriverDashboardScreen = () => {
    const navigation = useNavigation<any>();
    const { user } = useAuthStore();
    const [refreshing, setRefreshing] = useState(false);

    const { data: stats, refetch: refetchStats } = useQuery({
        queryKey: ['driver-stats'],
        queryFn: async () => {
            const res = await driverApi.getStats();
            return res.data.data;
        },
    });

    const { data: upcomingTrips, refetch: refetchTrips } = useQuery({
        queryKey: ['driver-upcoming'],
        queryFn: async () => {
            const res = await tripsApi.getMyTrips({ status: 'active' });
            // The backend returns an array directly in data: { data: [...] }
            return Array.isArray(res.data.data) ? res.data.data : [];
        },
    });

    const onRefresh = async () => {
        setRefreshing(true);
        await Promise.all([refetchStats(), refetchTrips()]);
        setRefreshing(false);
    };

    const nextTrip = upcomingTrips?.[0];

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View>
                    <Typography variant="bodyMedium" color={colors.textSecondary}>Bonjour,</Typography>
                    <Typography variant="sectionTitle">{user?.firstName} 👋</Typography>
                </View>
                <TouchableOpacity style={styles.notifBtn}>
                    <Bell size={24} color={colors.textPrimary} />
                    <View style={styles.badge} />
                </TouchableOpacity>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Earnings Card */}
                <LinearGradient
                    colors={['#0F172A', '#1E293B']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.earningsCard}
                >
                    <View style={styles.earningsHeader}>
                        <View>
                            <Typography variant="caption" color="rgba(255,255,255,0.6)">Gains du mois</Typography>
                            <Typography variant="hero" color={colors.textWhite} style={styles.earningsValue}>
                                <AnimatedCounter value={stats?.totalRevenue || 12500} /> DZD
                            </Typography>
                        </View>
                        <TouchableOpacity style={styles.withdrawBtn}>
                            <Typography variant="captionBold" color={colors.primary}>Retirer</Typography>
                        </TouchableOpacity>
                    </View>

                    {/* Monthly Goal Progress */}
                    <View style={styles.goalContainer}>
                        <View style={styles.goalHeader}>
                            <Typography variant="micro" color="rgba(255,255,255,0.7)">Objectif mensuel (50,000 DZD)</Typography>
                            <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: 'bold' }}>
                                {Math.min(100, Math.round(((stats?.totalRevenue || 12500) / 50000) * 100))}%
                            </Typography>
                        </View>
                        <View style={styles.goalBarBg}>
                            <View style={[styles.goalBarFill, { width: `${Math.min(100, ((stats?.totalRevenue || 12500) / 50000) * 100)}%` }]} />
                        </View>
                    </View>

                    <View style={styles.earningsFooter}>
                        <View style={styles.statMini}>
                            <TrendingUp size={16} color={colors.success} />
                            <Typography variant="caption" color={colors.success} style={{ marginLeft: 4 }}>+12% vs mois passé</Typography>
                        </View>
                        <TouchableOpacity onPress={() => navigation.navigate('DriverWallet')}>
                            <Typography variant="caption" color="rgba(255,255,255,0.6)">Détails portefeuilles</Typography>
                        </TouchableOpacity>
                    </View>
                </LinearGradient>

                {/* Stats Row */}
                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <Calendar size={20} color={colors.primary} />
                        <Typography variant="cardTitle" style={styles.statCardVal}>{upcomingTrips?.length || 0}</Typography>
                        <Typography variant="micro" color={colors.textSecondary}>Aujourd'hui</Typography>
                    </View>
                    <View style={styles.statCard}>
                        <Star size={20} color={colors.warning} />
                        <Typography variant="cardTitle" style={styles.statCardVal}>4.9</Typography>
                        <Typography variant="micro" color={colors.textSecondary}>Note moy.</Typography>
                    </View>
                    <View style={styles.statCard}>
                        <TrendingUp size={20} color={colors.success} />
                        <Typography variant="cardTitle" style={styles.statCardVal}>98%</Typography>
                        <Typography variant="micro" color={colors.textSecondary}>Complétion</Typography>
                    </View>
                </View>

                {/* Upcoming Trip Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Typography variant="bodyMedium">Prochain trajet</Typography>
                        <TouchableOpacity onPress={() => navigation.navigate('DriverTrips')}>
                            <Typography variant="captionBold" color={colors.primary}>Voir tout</Typography>
                        </TouchableOpacity>
                    </View>

                    {nextTrip ? (
                        <TouchableOpacity
                            style={styles.nextTripCard}
                            onPress={() => navigation.navigate('TripManage', { tripId: nextTrip.id })}
                        >
                            <View style={styles.tripBadge}>
                                <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '700' }}>DEMAIN</Typography>
                            </View>
                            <View style={styles.tripRoute}>
                                <View style={styles.routeCol}>
                                    <Typography variant="bodyMedium">{nextTrip.from?.city}</Typography>
                                    <Typography variant="caption" color={colors.textSecondary}>{nextTrip.departure?.time}</Typography>
                                </View>
                                <ChevronRight size={20} color={colors.border} />
                                <View style={[styles.routeCol, { alignItems: 'flex-end' }]}>
                                    <Typography variant="bodyMedium">{nextTrip.to?.city}</Typography>
                                    <Typography variant="caption" color={colors.textSecondary}>Vers ~12:30</Typography>
                                </View>
                            </View>
                            <View style={styles.tripFooter}>
                                <View style={styles.tripStat}>
                                    <Users size={16} color={colors.textMuted} />
                                    <Typography variant="caption" color={colors.textSecondary} style={{ marginLeft: 6 }}>
                                        {nextTrip.seats?.total - nextTrip.seats?.available} passagers confirmés
                                    </Typography>
                                </View>
                                <Typography variant="bodyMedium" color={colors.primary}>{nextTrip.pricing?.perSeat} DZD</Typography>
                            </View>
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.emptyTrips}>
                            <Typography color={colors.textMuted}>Aucun trajet à venir</Typography>
                        </View>
                    )}
                </View>

                <View style={styles.footerPadding} />
            </ScrollView>

            {/* FAB Quick Action */}
            <TouchableOpacity
                style={styles.fab}
                onPress={() => navigation.navigate('PublishTrip')}
            >
                <LinearGradient
                    colors={colors.primaryGradient as [string, string]}
                    style={styles.fabGradient}
                >
                    <Plus size={32} color={colors.textWhite} />
                </LinearGradient>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.backgroundLight,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: 60,
        paddingBottom: spacing.lg,
        backgroundColor: colors.backgroundCard,
    },
    notifBtn: {
        width: 44,
        height: 44,
        borderRadius: radius.md,
        backgroundColor: '#F8FAFC',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    badge: {
        position: 'absolute',
        top: 12,
        right: 12,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.danger,
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    scrollContent: {
        paddingBottom: 100,
    },
    earningsCard: {
        margin: spacing.xl,
        padding: spacing.xl,
        borderRadius: radius.xxl,
        ...shadows.lg,
    },
    earningsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: spacing.xl,
    },
    earningsValue: {
        fontSize: 32,
        marginTop: 4,
    },
    withdrawBtn: {
        backgroundColor: colors.textWhite,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: radius.full,
    },
    goalContainer: {
        marginBottom: spacing.lg,
    },
    goalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: spacing.xs,
    },
    goalBarBg: {
        height: 6,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: 3,
        overflow: 'hidden',
    },
    goalBarFill: {
        height: '100%',
        backgroundColor: colors.success,
        borderRadius: 3,
    },
    earningsFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: spacing.lg,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.1)',
    },
    statMini: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    statsRow: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        gap: spacing.md,
        marginBottom: spacing.xxl,
    },
    statCard: {
        flex: 1,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.lg,
        alignItems: 'center',
        ...shadows.sm,
    },
    statCardVal: {
        marginVertical: 4,
    },
    section: {
        paddingHorizontal: spacing.xl,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    nextTripCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.md,
        borderLeftWidth: 4,
        borderLeftColor: colors.primary,
    },
    tripBadge: {
        alignSelf: 'flex-start',
        backgroundColor: colors.primary,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: radius.sm,
        marginBottom: spacing.md,
    },
    tripRoute: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    routeCol: {
        flex: 1,
    },
    tripFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: spacing.md,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    tripStat: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    emptyTrips: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.xxxl,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.border,
    },
    footerPadding: {
        height: 40,
    },
    fab: {
        position: 'absolute',
        bottom: 30,
        right: 20,
        width: 64,
        height: 64,
        borderRadius: 32,
        ...shadows.green,
    },
    fabGradient: {
        width: '100%',
        height: '100%',
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default DriverDashboardScreen;
