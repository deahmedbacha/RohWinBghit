import React, { useState, useEffect, useRef } from 'react';
import {
    StyleSheet,
    View,
    ScrollView,
    TouchableOpacity,
    Animated,
    Dimensions,
    RefreshControl,
    Platform,
    Image,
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
    Users,
    Zap,
    Navigation,
    Shield
} from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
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
    const [isOnline, setIsOnline] = useState(true);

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
            return Array.isArray(res.data.data) ? res.data.data : [];
        },
    });

    const onRefresh = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setRefreshing(true);
        await Promise.all([refetchStats(), refetchTrips()]);
        setRefreshing(false);
    };

    const toggleOnlineStatus = () => {
        Haptics.notificationAsync(
            isOnline ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success
        );
        setIsOnline(!isOnline);
    };

    const nextTrip = upcomingTrips?.[0];

    const renderHeader = () => (
        <View style={styles.headerWrapper}>
            <BlurView intensity={Platform.OS === 'ios' ? 80 : 100} tint="light" style={StyleSheet.absoluteFill} />
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <TouchableOpacity
                        style={styles.avatarWrapper}
                        onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                    >
                        {user?.avatarUrl ? (
                            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
                        ) : (
                            <View style={styles.avatarPlaceholder}>
                                <Typography variant="bodyMedium" color={colors.primary}>{user?.firstName?.[0]}</Typography>
                            </View>
                        )}
                        <View style={[styles.statusDot, { backgroundColor: isOnline ? colors.success : colors.danger }]} />
                    </TouchableOpacity>
                    <View style={styles.headerText}>
                        <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '700' }}>VOTRE ESPACE</Typography>
                        <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>{user?.firstName} {user?.lastName?.[0]}.</Typography>
                    </View>
                </View>
                <View style={styles.headerRight}>
                    <TouchableOpacity style={styles.iconBtn} onPress={toggleOnlineStatus}>
                        <View style={[styles.statusBadge, { backgroundColor: isOnline ? colors.success + '15' : colors.danger + '15' }]}>
                            <Zap size={12} color={isOnline ? colors.success : colors.danger} fill={isOnline ? colors.success : 'transparent'} />
                            <Typography variant="micro" color={isOnline ? colors.success : colors.danger} style={{ fontWeight: '900', marginLeft: 4 }}>
                                {isOnline ? 'ACTIF' : 'INACTIF'}
                            </Typography>
                        </View>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.iconBtn} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
                        <Bell size={22} color={colors.textPrimary} strokeWidth={2} />
                        <View style={styles.notifBadge} />
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    const quickActions = [
        { id: 'publish', label: 'Publier', icon: <Plus size={24} color={colors.primary} />, route: 'PublishTrip', color: '#F0FDF4' },
        { id: 'trips', label: 'Mes trajets', icon: <Calendar size={24} color="#6366F1" />, route: 'DriverTrips', color: '#EEF2FF' },
        { id: 'wallet', label: 'Portefeuille', icon: <Wallet size={24} color="#F59E0B" />, route: 'DriverWallet', color: '#FFFBEB' },
        { id: 'docs', label: 'Documents', icon: <Users size={24} color="#EC4899" />, route: 'DriverDocuments', color: '#FDF2F8' },
    ];

    return (
        <View style={styles.container}>
            {renderHeader()}

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Earnings Visualization */}
                <View style={styles.earningsSection}>
                    <LinearGradient
                        colors={['#0F172A', '#1E293B']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.earningsCard}
                    >
                        <View style={styles.earningsHeader}>
                            <View>
                                <Typography variant="caption" color="rgba(255,255,255,0.6)">Gains totaux</Typography>
                                <Typography variant="hero" color={colors.textWhite} style={styles.earningsValue}>
                                    <AnimatedCounter value={stats?.totalRevenue || 12500} /> <Typography color="rgba(255,255,255,0.7)" style={{ fontSize: 20 }}>DZD</Typography>
                                </Typography>
                            </View>
                            <TouchableOpacity
                                style={styles.withdrawBtn}
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    navigation.navigate('Wallet');
                                }}
                            >
                                <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '900' }}>PORTFOLIO</Typography>
                                <ChevronRight size={14} color={colors.textWhite} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.statsMiniRow}>
                            <View style={styles.miniStat}>
                                <Typography variant="micro" color="rgba(255,255,255,0.5)">TRAJETS</Typography>
                                <Typography variant="bodyMedium" color={colors.textWhite} style={{ fontWeight: '700' }}>{stats?.totalTrips || 24}</Typography>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.miniStat}>
                                <Typography variant="micro" color="rgba(255,255,255,0.5)">NOTE</Typography>
                                <View style={styles.ratingBox}>
                                    <Star size={12} color={colors.warning} fill={colors.warning} />
                                    <Typography variant="bodyMedium" color={colors.textWhite} style={{ fontWeight: '700', marginLeft: 4 }}>4.9</Typography>
                                </View>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.miniStat}>
                                <Typography variant="micro" color="rgba(255,255,255,0.5)">AVIS</Typography>
                                <Typography variant="bodyMedium" color={colors.textWhite} style={{ fontWeight: '700' }}>18</Typography>
                            </View>
                        </View>
                    </LinearGradient>
                </View>

                {/* Quick Actions Grid */}
                <View style={styles.section}>
                    <Typography variant="bodyMedium" style={styles.sectionTitle}>Actions rapides</Typography>
                    <View style={styles.actionsGrid}>
                        {quickActions.map((action) => (
                            <TouchableOpacity
                                key={action.id}
                                style={styles.actionItem}
                                onPress={() => navigation.navigate(action.route as any)}
                            >
                                <View style={[styles.actionIcon, { backgroundColor: action.color }]}>
                                    {action.icon}
                                </View>
                                <Typography variant="micro" style={{ fontWeight: '600', marginTop: 8 }}>{action.label}</Typography>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* Upcoming Trip */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>Prochain trajet</Typography>
                        <TouchableOpacity onPress={() => navigation.navigate('DriverTrips')}>
                            <Typography variant="captionBold" color={colors.primary}>Historique</Typography>
                        </TouchableOpacity>
                    </View>

                    {nextTrip ? (
                        <TouchableOpacity
                            style={styles.nextTripCard}
                            onPress={() => navigation.navigate('TripManage', { tripId: nextTrip.id })}
                        >
                            <View style={styles.tripCardHeader}>
                                <View style={styles.activeLabel}>
                                    <View style={styles.activePulse} />
                                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700', marginLeft: 6 }}>TRAJET ACTIF</Typography>
                                </View>
                                <Typography variant="captionBold">{nextTrip.pricing?.perSeat} DZD / place</Typography>
                            </View>

                            <View style={styles.routeContainer}>
                                <View style={styles.timelineColumn}>
                                    <View style={[styles.timelineDot, { backgroundColor: colors.primary }]} />
                                    <View style={styles.timelineDashedLine} />
                                    <View style={[styles.timelineDot, { backgroundColor: colors.secondary }]} />
                                </View>
                                <View style={styles.citiesColumn}>
                                    <View style={styles.cityRow}>
                                        <View>
                                            <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>{nextTrip.from?.city}</Typography>
                                            <Typography variant="micro" color={colors.textMuted}>{nextTrip.departure?.time || '--:--'}</Typography>
                                        </View>
                                    </View>
                                    <View style={styles.cityRow}>
                                        <View>
                                            <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>{nextTrip.to?.city}</Typography>
                                            <Typography variant="micro" color={colors.textMuted}>Arrivée estimée</Typography>
                                        </View>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.tripCardFooter}>
                                <View style={styles.seatSummary}>
                                    <Users size={16} color={colors.textSecondary} />
                                    <Typography variant="caption" color={colors.textSecondary} style={{ marginLeft: 6 }}>
                                        {nextTrip.seats?.total - nextTrip.seats?.available} / {nextTrip.seats?.total} passagers
                                    </Typography>
                                </View>
                                <View style={styles.avatarRow}>
                                    {[1, 2, 3].map((i) => (
                                        <View key={i} style={[styles.miniAvatar, { marginLeft: i > 1 ? -10 : 0 }]} />
                                    ))}
                                </View>
                            </View>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            style={styles.emptyCard}
                            onPress={() => navigation.navigate('PublishTrip')}
                        >
                            <View style={styles.emptyIconBox}>
                                <Calendar size={32} color={colors.textMuted} />
                            </View>
                            <Typography variant="bodyMedium" style={{ fontWeight: '600', marginBottom: 4 }}>Aucun trajet prévu</Typography>
                            <Typography variant="caption" color={colors.textSecondary} align="center">
                                Publiez votre premier trajet pour commencer à gagner de l'argent.
                            </Typography>
                        </TouchableOpacity>
                    )}
                </View>
            </ScrollView>

            <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('PublishTrip')}>
                <LinearGradient colors={colors.primaryGradient as [string, string]} style={styles.fabGradient}>
                    <Plus size={30} color={colors.textWhite} />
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
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        height: Platform.OS === 'ios' ? 110 : 90,
        zIndex: 10,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatarWrapper: {
        position: 'relative',
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: radius.full,
    },
    avatarPlaceholder: {
        width: 44,
        height: 44,
        borderRadius: radius.full,
        backgroundColor: colors.primaryLight + '20',
        justifyContent: 'center',
        alignItems: 'center',
    },
    statusDot: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 12,
        height: 12,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    headerText: {
        marginLeft: spacing.md,
    },
    headerRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: radius.full,
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconBtn: {
        position: 'relative',
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    notifBadge: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.danger,
        borderWidth: 1.5,
        borderColor: colors.backgroundCard,
    },
    scrollContent: {
        paddingBottom: 120,
    },
    earningsSection: {
        padding: spacing.xl,
    },
    earningsCard: {
        padding: spacing.xl,
        borderRadius: radius.xxl,
        ...shadows.lg,
    },
    earningsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: spacing.xxl,
    },
    earningsValue: {
        fontSize: 36,
        marginTop: 4,
    },
    withdrawBtn: {
        backgroundColor: 'rgba(255,255,255,0.1)',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: radius.xl,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    statsMiniRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: spacing.xl,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.1)',
    },
    miniStat: {
        flex: 1,
        alignItems: 'center',
    },
    statDivider: {
        width: 1,
        height: 24,
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    ratingBox: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    section: {
        marginBottom: spacing.xxl,
        paddingHorizontal: spacing.xl,
    },
    sectionTitle: {
        fontWeight: '700',
        marginBottom: spacing.lg,
    },
    actionsGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
    },
    actionItem: {
        width: (width - spacing.xl * 2 - spacing.md * 3) / 4,
        alignItems: 'center',
    },
    actionIcon: {
        width: 56,
        height: 56,
        borderRadius: radius.xl,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    nextTripCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        borderWidth: 1,
        borderColor: colors.border,
        ...shadows.sm,
    },
    tripCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    activeLabel: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.primary + '10',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: radius.sm,
    },
    activePulse: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: colors.primary,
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
        paddingVertical: 6,
    },
    timelineDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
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
        gap: spacing.xl,
    },
    cityRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    routeText: {
        flex: 1,
        marginLeft: spacing.md,
        gap: spacing.lg,
    },
    routeLevel: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    tripCardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: spacing.lg,
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    seatSummary: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatarRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    miniAvatar: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: colors.border,
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    emptyCard: {
        padding: spacing.xxxl,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.border,
    },
    emptyIconBox: {
        width: 64,
        height: 64,
        borderRadius: radius.full,
        backgroundColor: colors.backgroundLight,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    fab: {
        position: 'absolute',
        bottom: 30,
        right: 20,
        width: 60,
        height: 60,
        borderRadius: 30,
        ...shadows.bordeaux,
    },
    fabGradient: {
        width: '100%',
        height: '100%',
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default DriverDashboardScreen;
