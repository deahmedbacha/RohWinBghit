import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    RefreshControl,
    Dimensions,
    StatusBar,
    Platform,
    ScrollView,
    TouchableOpacity,
} from 'react-native';
import { BarChart } from 'react-native-chart-kit';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    TrendingUp,
    Clock,
    ChevronLeft,
    Car,
    Wallet
} from 'lucide-react-native';

import {
    Typography,
    Card,
    LoadingState,
    ErrorState,
} from '../../components/index';
import { useTheme } from '../../context/ThemeContext';
import http from '../../services/http';
import { spacing, shadows } from '../../constants/theme';
import { Image } from 'expo-image';

const SCREEN_W = Dimensions.get('window').width;

// ── Types ──────────────────────────────────────────────────────────────────

interface TodaySummary {
    grossDa: number;
    netDa: number;
    platformFeeDa: number;
    rideCount: number;
    avgFareDa: number;
}

interface HourlyBucket {
    hour: number;
    netDa: number;
    rideCount: number;
}

interface RideEarning {
    id: string;
    rideId: string | null;
    bookingId: string | null;
    grossDa: number;
    netDa: number;
    platformFeeDa: number;
    earnedAt: string;
    surgeMultiplier: number;
    pickupLabel: string;
    dropoffLabel: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function buildChartData(hourly: HourlyBucket[]) {
    const values = Array.from({ length: 24 }, (_, h) => {
        const found = hourly.find(r => r.hour === h);
        return found ? found.netDa : 0;
    });
    const labels = Array.from({ length: 24 }, (_, h) =>
        h % 6 === 0 ? `${String(h).padStart(2, '0')}h` : ''
    );
    return { labels, datasets: [{ data: values.length ? values : [0] }] };
}

function formatTime(iso: string) {
    try {
        return new Date(iso).toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return '';
    }
}

// ── Main Screen ────────────────────────────────────────────────────────────

const EarningsScreen = () => {
    const { colors: C, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [summary, setSummary] = useState<TodaySummary | null>(null);
    const [hourly, setHourly] = useState<HourlyBucket[]>([]);
    const [rides, setRides] = useState<RideEarning[]>([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);

    const loadSummary = useCallback(async () => {
        const { data } = await http.get('/earnings/today');
        const payload = data.data ?? data;
        setSummary(payload.summary);
        setHourly(payload.hourly ?? []);
    }, []);

    const loadRides = useCallback(async (pageNum = 1, append = false) => {
        const { data } = await http.get(`/earnings/rides?page=${pageNum}&limit=20`);
        const payload = data.data ?? data;
        setRides(prev => append ? [...prev, ...payload.data] : payload.data);
        setHasMore(payload.pagination ? pageNum < payload.pagination.totalPages : false);
        setPage(pageNum);
    }, []);

    const load = useCallback(async (isRefresh = false) => {
        try {
            isRefresh ? setRefreshing(true) : setLoading(true);
            setError(null);
            await Promise.all([loadSummary(), loadRides(1, false)]);
        } catch {
            setError('Impossible de charger les gains. Tirez vers le bas pour réessayer.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [loadSummary, loadRides]);

    useEffect(() => { load() }, [load]);

    const handleLoadMore = useCallback(async () => {
        if (loadingMore || !hasMore) return;
        try {
            setLoadingMore(true);
            await loadRides(page + 1, true);
        } finally {
            setLoadingMore(false);
        }
    }, [loadingMore, hasMore, page, loadRides]);

    const chartData = useMemo(() => buildChartData(hourly), [hourly]);

    // --- Sub-components (optimized) ---
    const StatCard = ({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent: string }) => (
        <Card style={[styles.statCard, { borderLeftColor: accent, borderLeftWidth: 4 }]}>
            <View style={[styles.statIconWrap, { backgroundColor: accent + '15' }]}>{icon}</View>
            <Typography variant="micro" style={{ color: C.textSecondary, marginBottom: 4 }}>{label}</Typography>
            <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{value}</Typography>
        </Card>
    );

    const RideRow = ({ item }: { item: RideEarning }) => {
        const isSurge = item.surgeMultiplier > 1.05;
        return (
            <Card style={styles.rideRow}>
                <View style={[styles.rideIconWrap, { backgroundColor: C.primary + '10' }]}>
                    <Car size={18} color={C.primary} />
                </View>
                <View style={styles.rideInfo}>
                    <Typography variant="bodyBold" style={{ color: C.textPrimary }} numberOfLines={1}>
                        {item.pickupLabel}
                    </Typography>
                    <Typography variant="micro" style={{ color: C.textSecondary }} numberOfLines={1}>
                        → {item.dropoffLabel}
                    </Typography>
                    <Typography variant="micro" style={{ color: C.textMuted }}>{formatTime(item.earnedAt)}</Typography>
                </View>
                <View style={styles.rideAmounts}>
                    <Typography variant="bodyBold" style={{ color: C.primary }}>{item.netDa.toFixed(0)} DA</Typography>
                    {isSurge && (
                        <View style={[styles.surgeBadge, { backgroundColor: C.warning + '20' }]}>
                            <Typography variant="micro" style={{ color: C.warning, fontWeight: '800' }}>×{item.surgeMultiplier.toFixed(1)}</Typography>
                        </View>
                    )}
                    <Typography variant="micro" style={{ color: C.textSecondary }}>-{item.platformFeeDa.toFixed(0)} DA</Typography>
                </View>
            </Card>
        );
    };

    if (loading) return <LoadingState message="Chargement des gains..." />;
    if (error) return <ErrorState message={error} onRetry={() => load()} />;

    const ListHeader = (
        <View>
            <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: C.surface }]}>
                    <ChevronLeft size={24} color={C.primary} />
                </TouchableOpacity>
                <Typography variant="h3" style={{ color: C.textPrimary }}>Gains du jour</Typography>
                <View style={{ width: 44 }} />
            </View>

            <Typography variant="micro" style={[styles.dateLabel, { color: C.textSecondary }]}>
                {new Date().toLocaleDateString('fr-DZ', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Typography>

            <Card style={styles.balanceCard}>
                <LinearGradient
                    colors={isDark ? ['#1E293B', '#0F172A'] : [C.primary, '#BE123C']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                />
                <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.7)', fontWeight: '800', letterSpacing: 1 }}>NET ENCAISSÉ AUJOURD'HUI</Typography>
                <View style={styles.balanceRow}>
                    <Typography variant="h1" style={{ color: '#FFF', fontWeight: '900' }}>{summary?.netDa?.toFixed(0) ?? '0'}</Typography>
                    <Typography variant="h3" style={{ color: 'rgba(255,255,255,0.7)', marginLeft: 6, fontWeight: '800' }}>DA</Typography>
                </View>
                <View style={styles.balanceDivider} />
                <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center' }}>
                    {summary?.rideCount ?? 0} course{(summary?.rideCount ?? 0) !== 1 ? 's' : ''} •{' '}
                    Brut {summary?.grossDa?.toFixed(0) ?? 0} DA •{' '}
                    Com. {summary?.platformFeeDa?.toFixed(0) ?? 0} DA
                </Typography>
            </Card>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.statsRow}
            >
                <StatCard
                    icon={<Car size={16} color={C.primary} />}
                    label="Courses"
                    value={String(summary?.rideCount ?? 0)}
                    accent={C.primary}
                />
                <StatCard
                    icon={<TrendingUp size={16} color={C.warning} />}
                    label="Fare moyen"
                    value={`${summary?.avgFareDa?.toFixed(0) ?? 0} DA`}
                    accent={C.warning}
                />
                <StatCard
                    icon={<Wallet size={16} color={C.primary} />}
                    label="Commission (15%)"
                    value={`${summary?.platformFeeDa?.toFixed(0) ?? 0} DA`}
                    accent={C.primary}
                />
            </ScrollView>

            {hourly.length > 0 ? (
                <Card style={styles.chartCard}>
                    <Typography variant="bodyBold" style={{ color: C.textPrimary, marginBottom: spacing.lg }}>Gains par heure (DA)</Typography>
                    <BarChart
                        data={chartData}
                        width={SCREEN_W - 64}
                        height={160}
                        yAxisLabel=""
                        yAxisSuffix=""
                        fromZero
                        showValuesOnTopOfBars={false}
                        withInnerLines={false}
                        chartConfig={{
                            backgroundColor: 'transparent',
                            backgroundGradientFrom: C.surface,
                            backgroundGradientTo: C.surface,
                            decimalPlaces: 0,
                            color: (opacity = 1) => isDark ? `rgba(255, 255, 255, ${opacity * 0.5})` : C.primary,
                            labelColor: () => C.textSecondary,
                            propsForBars: {
                                borderRadius: 4,
                            },
                        } as any}
                        style={styles.chart}
                        showBarTops={false}
                        flatColor
                    />
                </Card>
            ) : (
                <Card style={styles.chartPlaceholder}>
                    <Clock size={32} color={C.border} style={{ marginBottom: 12 }} />
                    <Typography variant="body" style={{ color: C.textSecondary, textAlign: 'center' }}>
                        Le graphique apparaîtra après votre première course.
                    </Typography>
                </Card>
            )}

            {rides.length > 0 && (
                <Typography variant="h4" style={{ color: C.textPrimary, marginHorizontal: spacing.xl, marginTop: spacing.xl, marginBottom: spacing.lg }}>
                    Détail des courses
                </Typography>
            )}
        </View>
    );

    return (
        <View style={[styles.root, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />
            <FlatList<RideEarning>
                data={rides}
                keyExtractor={item => item.id}
                ListHeaderComponent={ListHeader}
                renderItem={({ item }) => <RideRow item={item} />}
                onEndReached={handleLoadMore}
                onEndReachedThreshold={0.3}
                contentContainerStyle={{ paddingBottom: 120 }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => load(true)}
                        tintColor={C.primary}
                    />
                }
                ListFooterComponent={
                    loadingMore
                        ? <LoadingState message="" />
                        : null
                }
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <Typography style={{ fontSize: 48, marginBottom: 16 }}>🚗</Typography>
                        <Typography variant="h4" style={{ color: C.textPrimary, textAlign: 'center' }}>
                            Aucune course aujourd'hui.
                        </Typography>
                        <Typography variant="body" style={{ color: C.textSecondary, textAlign: 'center', marginTop: 8 }}>
                            Vos gains apparaîtront ici après chaque course.
                        </Typography>
                    </View>
                }
            />
        </View>
    );
};

const styles = StyleSheet.create({
    root: { flex: 1 },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.md,
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    dateLabel: {
        textAlign: 'center',
        textTransform: 'capitalize',
        marginBottom: spacing.lg,
    },
    balanceCard: {
        marginHorizontal: spacing.xl,
        borderRadius: 30,
        padding: spacing.xl,
        alignItems: 'center',
        marginBottom: spacing.xl,
        overflow: 'hidden',
        ...shadows.xl,
    },
    balanceRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
    },
    balanceDivider: {
        width: 40,
        height: 2,
        backgroundColor: 'rgba(255,255,255,0.3)',
        marginVertical: 16,
        borderRadius: 1,
    },
    statsRow: {
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.sm,
        gap: 12,
    },
    statCard: {
        padding: spacing.lg,
        minWidth: 140,
        borderRadius: 20,
        ...shadows.sm,
    },
    statIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    chartCard: {
        marginHorizontal: spacing.xl,
        marginVertical: spacing.md,
        padding: spacing.xl,
        borderRadius: 24,
        ...shadows.sm,
    },
    chart: {
        marginLeft: -15,
        marginTop: 10,
    },
    chartPlaceholder: {
        marginHorizontal: spacing.xl,
        marginVertical: spacing.md,
        padding: 40,
        alignItems: 'center',
        borderRadius: 24,
        borderStyle: 'dashed',
        borderWidth: 1,
    },
    rideRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: spacing.xl,
        marginVertical: 6,
        padding: spacing.lg,
        borderRadius: 20,
        ...shadows.sm,
    },
    rideIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    rideInfo: {
        flex: 1,
        marginRight: 8,
    },
    rideAmounts: {
        alignItems: 'flex-end',
    },
    surgeBadge: {
        borderRadius: 6,
        paddingHorizontal: 6,
        paddingVertical: 2,
        marginVertical: 4,
    },
    emptyWrap: {
        alignItems: 'center',
        paddingTop: 60,
        paddingHorizontal: spacing.xl,
    },
});

export default EarningsScreen;
