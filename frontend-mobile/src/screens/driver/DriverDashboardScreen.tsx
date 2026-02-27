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
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import {
    Plus,
    Wallet,
    Star,
    Calendar,
    ChevronRight,
    Bell,
    Users,
    Zap,
    MapPin,
    ArrowRight,
    TrendingUp
} from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius, shadows, gradients } from '../../constants/theme';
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
    const insets = useSafeAreaInsets();
    const [refreshing, setRefreshing] = useState(false);
    const [isOnline, setIsOnline] = useState(true);
    const scrollY = useRef(new Animated.Value(0)).current;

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

    // Header interpolations
    const headerOpacity = scrollY.interpolate({
        inputRange: [0, 100],
        outputRange: [0, 1],
        extrapolate: 'clamp',
    });

    const renderHeader = () => (
        <Animated.View style={[styles.stickyHeader, { height: insets.top + 65, opacity: headerOpacity }]}>
            <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
            <View style={[styles.stickyHeaderContent, { paddingTop: insets.top }]}>
                <Typography variant="cardTitle" style={{ fontWeight: '800', color: colors.primary }}>RohWinBghit</Typography>
                <View style={styles.headerRight}>
                    <TouchableOpacity style={styles.iconBtn} onPress={toggleOnlineStatus}>
                        <Zap size={20} color={isOnline ? colors.success : colors.danger} fill={isOnline ? colors.success : 'transparent'} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
                        <View style={styles.stickyAvatar}>
                            <Image source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.firstName}` }} style={styles.fullImage} />
                        </View>
                    </TouchableOpacity>
                </View>
            </View>
        </Animated.View>
    );

    const quickActions = [
        { id: 'publish', label: 'Publier', icon: Plus, route: 'PublishTrip', color: colors.primary },
        { id: 'trips', label: 'Mes trajets', icon: Calendar, route: 'DriverTrips', color: '#6366F1' },
        { id: 'wallet', label: 'Portefeuille', icon: Wallet, route: 'DriverWallet', color: '#F59E0B' },
        { id: 'docs', label: 'Documents', icon: Users, route: 'DriverDocuments', color: '#EC4899' },
    ];

    return (
        <View style={styles.container}>
            {/* Background Zellige */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {renderHeader()}

            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 20 }]}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
                scrollEventThrottle={16}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Profile Peek Header (Non-sticky) */}
                <View style={styles.profilePeek}>
                    <View>
                        <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '700', letterSpacing: 1 }}>ESPACE CHAUFFEUR</Typography>
                        <Typography variant="h2" style={{ fontWeight: '900' }}>Bonjour, {user?.firstName} 👋</Typography>
                    </View>
                    <TouchableOpacity onPress={toggleOnlineStatus} style={[styles.statusToggle, { backgroundColor: isOnline ? colors.success + '15' : colors.danger + '15' }]}>
                        <View style={[styles.pulseDot, { backgroundColor: isOnline ? colors.success : colors.danger }]} />
                        <Typography variant="micro" color={isOnline ? colors.success : colors.danger} style={{ fontWeight: '800', marginLeft: 6 }}>
                            {isOnline ? 'EN LIGNE' : 'HORS LIGNE'}
                        </Typography>
                    </TouchableOpacity>
                </View>

                {/* Earnings Card (Premium Glassmorphism) */}
                <View style={styles.earningsSection}>
                    <BlurBox intensity={80} tint="dark" style={styles.earningsCard}>
                        <LinearGradient
                            colors={['rgba(30, 41, 59, 0.7)', 'rgba(15, 23, 42, 0.9)']}
                            style={StyleSheet.absoluteFill}
                        />
                        <View style={styles.earningsContent}>
                            <View style={styles.earningsHeader}>
                                <View>
                                    <Typography variant="micro" color="rgba(255,255,255,0.6)" style={{ fontWeight: '700' }}>GAINS TOTAUX</Typography>
                                    <Typography variant="hero" color={colors.textWhite} style={styles.earningsValue}>
                                        <AnimatedCounter value={stats?.totalRevenue || 12500} /> <Typography color="rgba(255,255,255,0.7)" style={{ fontSize: 20 }}>DZD</Typography>
                                    </Typography>
                                </View>
                                <TouchableOpacity
                                    style={styles.withdrawBtn}
                                    onPress={() => navigation.navigate('DriverWallet')}
                                >
                                    <TrendingUp size={16} color={colors.textWhite} />
                                    <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '900', marginLeft: 6 }}>PORTFOLIO</Typography>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.statsMiniRow}>
                                <View style={styles.miniStat}>
                                    <Typography variant="micro" color="rgba(255,255,255,0.5)">TRAJETS</Typography>
                                    <Typography variant="bodyBold" color={colors.textWhite}>{stats?.totalTrips || 24}</Typography>
                                </View>
                                <View style={styles.statDivider} />
                                <View style={styles.miniStat}>
                                    <Typography variant="micro" color="rgba(255,255,255,0.5)">NOTE</Typography>
                                    <View style={styles.ratingBox}>
                                        <Star size={12} color={colors.warning} fill={colors.warning} />
                                        <Typography variant="bodyBold" color={colors.textWhite} style={{ marginLeft: 4 }}>4.9</Typography>
                                    </View>
                                </View>
                                <View style={styles.statDivider} />
                                <View style={styles.miniStat}>
                                    <Typography variant="micro" color="rgba(255,255,255,0.5)">AVIS</Typography>
                                    <Typography variant="bodyBold" color={colors.textWhite}>18</Typography>
                                </View>
                            </View>
                        </View>
                    </BlurBox>
                </View>

                {/* Quick Actions Grid */}
                <View style={styles.section}>
                    <Typography variant="cardTitle" style={styles.sectionTitle}>Actions rapides</Typography>
                    <View style={styles.actionsGrid}>
                        {quickActions.map((action) => (
                            <TouchableOpacity
                                key={action.id}
                                style={styles.actionItem}
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    navigation.navigate(action.route as any);
                                }}
                            >
                                <View style={[styles.actionIconBox, { backgroundColor: 'white' }]}>
                                    <action.icon size={24} color={action.color} strokeWidth={2.5} />
                                </View>
                                <Typography variant="micro" style={{ fontWeight: '700', marginTop: 8, color: colors.textSecondary }}>{action.label}</Typography>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* Upcoming Trip Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Typography variant="cardTitle" style={{ fontWeight: '800' }}>Prochain trajet</Typography>
                        <TouchableOpacity onPress={() => navigation.navigate('DriverTrips')}>
                            <Typography variant="captionBold" color={colors.primary}>Voir tout</Typography>
                        </TouchableOpacity>
                    </View>

                    {nextTrip ? (
                        <TouchableOpacity
                            activeOpacity={0.9}
                            style={styles.tripCard}
                            onPress={() => navigation.navigate('TripManage', { tripId: nextTrip.id })}
                        >
                            <View style={styles.tripHeader}>
                                <View style={styles.tripBadge}>
                                    <View style={styles.pulseDot} />
                                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800', marginLeft: 6 }}>PROCHAIN DÉPART</Typography>
                                </View>
                                <Typography variant="bodyBold" color={colors.primary}>{nextTrip.pricing?.perSeat} DA <Typography variant="micro">/ place</Typography></Typography>
                            </View>

                            <View style={styles.routeBox}>
                                <View style={styles.routePoint}>
                                    <Typography variant="bodyBold">{nextTrip.from?.city}</Typography>
                                    <Typography variant="micro" color={colors.textMuted}>{nextTrip.departure?.time ? new Date(nextTrip.departure.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '08:00'}</Typography>
                                </View>
                                <View style={styles.connector}>
                                    <View style={styles.connectorLine} />
                                    <ArrowRight size={14} color={colors.border} />
                                </View>
                                <View style={[styles.routePoint, { alignItems: 'flex-end' }]}>
                                    <Typography variant="bodyBold">{nextTrip.to?.city}</Typography>
                                    <Typography variant="micro" color={colors.textMuted}>Arrivée estimée</Typography>
                                </View>
                            </View>

                            <View style={styles.tripFooter}>
                                <View style={styles.seatsInfo}>
                                    <Users size={16} color={colors.textSecondary} />
                                    <Typography variant="captionBold" color={colors.textSecondary} style={{ marginLeft: 6 }}>
                                        {nextTrip.seats?.total - nextTrip.seats?.available} / {nextTrip.seats?.total} passagers
                                    </Typography>
                                </View>
                                <View style={styles.manageBtn}>
                                    <Typography variant="captionBold" color="#FFF">Gérer</Typography>
                                </View>
                            </View>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            style={styles.emptyTripCard}
                            onPress={() => navigation.navigate('PublishTrip')}
                        >
                            <BlurBox intensity={40} style={StyleSheet.absoluteFill} tint="light" />
                            <Calendar size={32} color={colors.textMuted} />
                            <Typography variant="bodyBold" style={{ marginTop: 12 }}>Aucun trajet prévu</Typography>
                            <Typography variant="caption" color={colors.textMuted} align="center" style={{ marginTop: 4 }}>
                                Publiez un trajet pour commencer à recevoir des réservations.
                            </Typography>
                            <View style={styles.publishBtnSmall}>
                                <Typography variant="captionBold" color="#FFF">Publier maintenant</Typography>
                            </View>
                        </TouchableOpacity>
                    )}
                </View>
            </Animated.ScrollView>

            {/* Premium FAB */}
            <TouchableOpacity
                style={styles.fab}
                onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    navigation.navigate('PublishTrip');
                }}
            >
                <LinearGradient
                    colors={[colors.primary, '#BE123C']}
                    style={styles.fabGradient}
                >
                    <Plus size={30} color="#FFF" />
                </LinearGradient>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    stickyHeader: {
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1000,
        borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)'
    },
    stickyHeaderContent: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
    stickyAvatar: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: colors.primary },
    fullImage: { width: '100%', height: '100%' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.8)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border },

    scrollContent: { paddingBottom: 120 },

    profilePeek: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        marginTop: spacing.md,
        marginBottom: spacing.lg,
    },
    statusToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: radius.full,
    },
    pulseDot: {
        width: 8, height: 8, borderRadius: 4,
    },

    earningsSection: { paddingHorizontal: spacing.xl, marginBottom: spacing.xl },
    earningsCard: {
        borderRadius: 24,
        overflow: 'hidden',
        ...shadows.lg,
    },
    earningsContent: { padding: spacing.xl },
    earningsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
    earningsValue: { fontSize: 36, fontWeight: '900', marginTop: 4 },
    withdrawBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    statsMiniRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 20,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.1)',
    },
    miniStat: { flex: 1, alignItems: 'center' },
    statDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.1)' },
    ratingBox: { flexDirection: 'row', alignItems: 'center' },

    section: { marginBottom: spacing.xl },
    sectionTitle: { fontWeight: '800', fontSize: 18, marginBottom: 16, paddingHorizontal: spacing.xl, color: '#1E293B' },
    actionsGrid: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
    actionItem: { width: (width - spacing.xl * 2 - 40) / 4, alignItems: 'center' },
    actionIconBox: {
        width: 60, height: 60, borderRadius: 18,
        justifyContent: 'center', alignItems: 'center',
        ...shadows.sm, borderWidth: 1, borderColor: 'rgba(0,0,0,0.03)',
    },

    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, marginBottom: 12 },
    tripCard: {
        backgroundColor: 'white',
        marginHorizontal: spacing.xl,
        borderRadius: 24,
        padding: 16,
        ...shadows.md,
        borderWidth: 1, borderColor: 'rgba(0,0,0,0.03)',
    },
    tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    tripBadge: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.primary + '10',
        paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full,
    },
    routeBox: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: '#F8FAFC', padding: 16, borderRadius: 16, marginBottom: 16,
    },
    routePoint: { flex: 1 },
    connector: { flex: 1, alignItems: 'center' },
    connectorLine: { width: '100%', height: 1, backgroundColor: colors.border, borderStyle: 'dashed', borderRadius: 1 },
    tripFooter: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F5F9',
    },
    seatsInfo: { flexDirection: 'row', alignItems: 'center' },
    manageBtn: {
        backgroundColor: colors.primary,
        paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.full,
        ...shadows.sm,
    },

    emptyTripCard: {
        marginHorizontal: spacing.xl,
        borderRadius: 24,
        padding: 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: colors.border,
        overflow: 'hidden',
    },
    publishBtnSmall: {
        marginTop: 16,
        backgroundColor: colors.primary,
        paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.full,
    },

    fab: {
        position: 'absolute', bottom: 30, right: 20,
        width: 64, height: 64, borderRadius: 32,
        ...shadows.lg,
    },
    fabGradient: { width: '100%', height: '100%', borderRadius: 32, justifyContent: 'center', alignItems: 'center' },
});

export default DriverDashboardScreen;
