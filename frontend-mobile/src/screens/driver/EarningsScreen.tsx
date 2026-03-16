/**
 * EarningsScreen.tsx
 * Driver Earnings Dashboard — Today & Weekly views
 *
 * Uses the project's existing:
 *   - http (Axios instance with token interceptor) from services/http
 *   - colors/typography/shadows/spacing from constants/theme
 *   - Typography component from components/common
 *   - BlurBox (safe Android blur) from components/common
 */

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { useTheme } from '../../context/ThemeContext'
import {
    View, StyleSheet, ScrollView, RefreshControl,
    TouchableOpacity, ActivityIndicator, FlatList,
    Platform, Dimensions, StatusBar,
} from 'react-native'
import { BarChart } from 'react-native-chart-kit'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TrendingUp, DollarSign, Clock, ChevronRight, ArrowLeft, Car } from 'lucide-react-native'

import { Typography } from '../../components/common/Typography'
import BlurBox from '../../components/common/BlurBox'
import http from '../../services/http'
import { colors, spacing, radius, shadows, typography } from '../../constants/theme'

const SCREEN_W = Dimensions.get('window').width

// ── Types ──────────────────────────────────────────────────────────────────

interface TodaySummary {
    grossDa: number
    netDa: number
    platformFeeDa: number
    rideCount: number
    avgFareDa: number
}

interface HourlyBucket {
    hour: number
    netDa: number
    rideCount: number
}

interface RideEarning {
    id: string
    rideId: string | null
    bookingId: string | null
    grossDa: number
    netDa: number
    platformFeeDa: number
    earnedAt: string
    surgeMultiplier: number
    pickupLabel: string
    dropoffLabel: string
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Build 24-bucket chart data array, filling missing hours with 0 */
function buildChartData(hourly: HourlyBucket[]) {
    const values = Array.from({ length: 24 }, (_, h) => {
        const found = hourly.find(r => r.hour === h)
        return found ? found.netDa : 0
    })
    // Show label every 3h to avoid crowding
    const labels = Array.from({ length: 24 }, (_, h) =>
        h % 6 === 0 ? `${String(h).padStart(2, '0')}h` : ''
    )
    return { labels, datasets: [{ data: values.length ? values : [0] }] }
}

function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' })
}

// ── Main Screen ────────────────────────────────────────────────────────────

// ── Main Screen ────────────────────────────────────────────────────────────

const EarningsScreen = () => {
    const { colors, isDark } = useTheme()
    const navigation = useNavigation<any>()
    const insets = useSafeAreaInsets()

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        surface: colors.surface,
        surfaceElevated: colors.surfaceElevated,
    }), [colors])

    const styles = useMemo(() => getStyles(D, isDark), [D, isDark])

    // --- Sub-components (inside to access styles) ---
    const StatCard = ({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent: string }) => (
        <View style={[styles.statCard, { borderLeftColor: accent }]}>
            <View style={[styles.statIconWrap, { backgroundColor: accent + '20' }]}>{icon}</View>
            <Typography variant="micro" style={styles.statLabel}>{label}</Typography>
            <Typography variant="cardTitle" style={[styles.statValue, { color: accent }]}>{value}</Typography>
        </View>
    )

    const RideRow = ({ item }: { item: RideEarning }) => {
        const isSurge = item.surgeMultiplier > 1.05
        return (
            <View style={styles.rideRow}>
                <View style={styles.rideIconWrap}>
                    <Car size={18} color={D.primary} />
                </View>
                <View style={styles.rideInfo}>
                    <Typography variant="bodyMedium" style={styles.rideRoute} numberOfLines={1}>
                        {item.pickupLabel}
                    </Typography>
                    <Typography variant="micro" color={D.muted} numberOfLines={1}>
                        → {item.dropoffLabel}
                    </Typography>
                    <Typography variant="micro" color={D.muted}>{formatTime(item.earnedAt)}</Typography>
                </View>
                <View style={styles.rideAmounts}>
                    <Typography variant="cardTitle" style={styles.rideNet}>{item.netDa.toFixed(0)} DA</Typography>
                    {isSurge && (
                        <View style={styles.surgeBadge}>
                            <Typography variant="micro" style={styles.surgeText}>×{item.surgeMultiplier.toFixed(1)}</Typography>
                        </View>
                    )}
                    <Typography variant="micro" color={D.muted}>-{item.platformFeeDa.toFixed(0)} DA</Typography>
                </View>
            </View>
        )
    }

    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [summary, setSummary] = useState<TodaySummary | null>(null)
    const [hourly, setHourly] = useState<HourlyBucket[]>([])
    const [rides, setRides] = useState<RideEarning[]>([])
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(true)
    const [loadingMore, setLoadingMore] = useState(false)

    const loadSummary = useCallback(async () => {
        const { data } = await http.get('/earnings/today')
        const payload = data.data ?? data
        setSummary(payload.summary)
        setHourly(payload.hourly ?? [])
    }, [])

    const loadRides = useCallback(async (pageNum = 1, append = false) => {
        const { data } = await http.get(`/earnings/rides?page=${pageNum}&limit=20`)
        const payload = data.data ?? data
        setRides(prev => append ? [...prev, ...payload.data] : payload.data)
        setHasMore(payload.pagination ? pageNum < payload.pagination.totalPages : false)
        setPage(pageNum)
    }, [])

    const load = useCallback(async (isRefresh = false) => {
        try {
            isRefresh ? setRefreshing(true) : setLoading(true)
            setError(null)
            await Promise.all([loadSummary(), loadRides(1, false)])
        } catch {
            setError('Impossible de charger les gains. Tirez vers le bas pour réessayer.')
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }, [loadSummary, loadRides])

    useEffect(() => { load() }, [load])

    const loadMore = useCallback(async () => {
        if (loadingMore || !hasMore) return
        try {
            setLoadingMore(true)
            await loadRides(page + 1, true)
        } finally {
            setLoadingMore(false)
        }
    }, [loadingMore, hasMore, page, loadRides])

    // ── Loading ──────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <View style={styles.centered}>
                <ActivityIndicator size="large" color={D.primary} />
                <Typography variant="bodyMedium" color={D.muted} style={{ marginTop: 12 }}>
                    Chargement des gains...
                </Typography>
            </View>
        )
    }

    // ── Error ────────────────────────────────────────────────────────────────
    if (error) {
        return (
            <View style={styles.centered}>
                <Typography variant="body" color="#E74C3C" style={{ textAlign: 'center', marginBottom: 16 }}>
                    {error}
                </Typography>
                <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
                    <Typography variant="bodyMedium" style={{ color: '#fff', fontWeight: '700' }}>Réessayer</Typography>
                </TouchableOpacity>
            </View>
        )
    }

    const chartData = buildChartData(hourly)

    // ── Header component for FlatList ────────────────────────────────────────
    const ListHeader = (
        <View>
            {/* ── Top bar ── */}
            <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ArrowLeft size={22} color={D.text} />
                </TouchableOpacity>
                <Typography variant="cardTitle" style={styles.screenTitle}>Gains du jour</Typography>
                <View style={{ width: 36 }} />
            </View>

            <Typography variant="micro" color={D.muted} style={styles.dateLabel}>
                {new Date().toLocaleDateString('fr-DZ', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Typography>

            {/* ── Balance card ── */}
            <LinearGradient
                colors={[D.primary, isDark ? '#632b3a' : '#A33B53']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.balanceCard}
            >
                <Typography variant="micro" style={styles.balanceLabel}>Net encaissé aujourd'hui</Typography>
                <View style={styles.balanceRow}>
                    <Typography style={styles.balanceValue}>{summary?.netDa?.toFixed(0) ?? '0'}</Typography>
                    <Typography style={styles.balanceCurrency}> DA</Typography>
                </View>
                <View style={styles.balanceDivider} />
                <Typography variant="micro" style={styles.balanceSub}>
                    {summary?.rideCount ?? 0} course{(summary?.rideCount ?? 0) !== 1 ? 's' : ''} •{' '}
                    Brut {summary?.grossDa?.toFixed(0) ?? 0} DA •{' '}
                    Commission {summary?.platformFeeDa?.toFixed(0) ?? 0} DA
                </Typography>
            </LinearGradient>

            {/* ── Stat cards ── */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.statsRow}
            >
                <StatCard
                    icon={<Car size={16} color={D.primary} />}
                    label="Courses"
                    value={String(summary?.rideCount ?? 0)}
                    accent={D.primary}
                />
                <StatCard
                    icon={<TrendingUp size={16} color="#E67E22" />}
                    label="Fare moyen"
                    value={`${summary?.avgFareDa?.toFixed(0) ?? 0} DA`}
                    accent="#E67E22"
                />
                <StatCard
                    icon={<DollarSign size={16} color="#8899AA" />}
                    label="Commission (15%)"
                    value={`${summary?.platformFeeDa?.toFixed(0) ?? 0} DA`}
                    accent="#8899AA"
                />
            </ScrollView>

            {/* ── Hourly bar chart ── */}
            {hourly.length > 0 ? (
                <View style={styles.chartCard}>
                    <Typography variant="cardTitle" style={styles.chartTitle}>Gains par heure (DA)</Typography>
                    <BarChart
                        data={chartData}
                        width={SCREEN_W - 48}
                        height={170}
                        yAxisLabel=""
                        yAxisSuffix=" DA"
                        fromZero
                        showValuesOnTopOfBars={false}
                        withInnerLines={false}
                        chartConfig={{
                            backgroundColor: D.surfaceElevated,
                            backgroundGradientFrom: D.surfaceElevated,
                            backgroundGradientTo: D.surfaceElevated,
                            decimalPlaces: 0,
                            color: (opacity = 1) => `rgba(185, 64, 89, ${opacity})`,
                            labelColor: () => D.muted,
                            propsForBars: {
                                borderRadius: 6,
                            },
                        } as any}
                        style={styles.chart}
                        showBarTops={false}
                        flatColor
                    />
                </View>
            ) : (
                <View style={styles.chartPlaceholder}>
                    <Clock size={32} color={D.muted} style={{ marginBottom: 8 }} />
                    <Typography variant="bodyMedium" color={D.muted} style={{ textAlign: 'center' }}>
                        Le graphique apparaîtra après votre première course.
                    </Typography>
                </View>
            )}

            {/* ── Rides section header ── */}
            {rides.length > 0 && (
                <Typography variant="sectionTitle" style={styles.ridesHeader}>
                    Détail des courses
                </Typography>
            )}
        </View>
    )

    // ── Main render ──────────────────────────────────────────────────────────
    return (
        <View style={styles.root}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
            <FlatList<RideEarning>
                data={rides}
                keyExtractor={item => item.id}
                ListHeaderComponent={ListHeader}
                renderItem={({ item }) => <RideRow item={item} />}
                onEndReached={loadMore}
                onEndReachedThreshold={0.3}
                contentContainerStyle={{ paddingBottom: 120 }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => load(true)}
                        tintColor={D.primary}
                        colors={[D.primary]}
                    />
                }
                ListFooterComponent={
                    loadingMore
                        ? <ActivityIndicator color={D.primary} style={{ marginVertical: 16 }} />
                        : null
                }
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <Typography style={{ fontSize: 48 }}>🚗</Typography>
                        <Typography variant="cardTitle" style={{ marginTop: 12, textAlign: 'center', color: D.text }}>
                            Aucune course aujourd'hui encore.
                        </Typography>
                        <Typography variant="bodyMedium" color={D.muted} style={{ textAlign: 'center', marginTop: 6 }}>
                            Vos gains apparaîtront ici après chaque course.
                        </Typography>
                    </View>
                }
            />
        </View>
    )
}

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
    root: { flex: 1, backgroundColor: D.bg },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: D.bg, padding: 24 },
    retryBtn: { backgroundColor: D.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: radius.lg },

    topBar: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.lg, paddingBottom: spacing.sm,
        backgroundColor: D.bg,
    },
    backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
    screenTitle: { fontSize: 18, fontWeight: '700', color: D.text },
    dateLabel: { textAlign: 'center', textTransform: 'capitalize', marginBottom: spacing.md, color: D.muted },

    balanceCard: {
        marginHorizontal: spacing.lg, borderRadius: radius.xl,
        padding: spacing.xl, alignItems: 'center',
        marginBottom: spacing.md, ...shadows.xl,
    },
    balanceLabel: { color: 'rgba(255,255,255,0.8)', marginBottom: 4 },
    balanceRow: { flexDirection: 'row', alignItems: 'baseline' },
    balanceValue: { color: '#ffffff', fontSize: 52, fontWeight: '800', lineHeight: 60 },
    balanceCurrency: { color: 'rgba(255,255,255,0.9)', fontSize: 24, fontWeight: '400' },
    balanceDivider: { width: 40, height: 1.5, backgroundColor: 'rgba(255,255,255,0.3)', marginVertical: 12 },
    balanceSub: { color: 'rgba(255,255,255,0.8)', textAlign: 'center' },

    statsRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: 10 },
    statCard: {
        backgroundColor: D.card, borderRadius: radius.lg,
        padding: spacing.md, minWidth: 120, borderLeftWidth: 3,
        borderWidth: 1, borderColor: D.border, ...shadows.sm,
    },
    statIconWrap: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    statLabel: { color: D.muted, marginBottom: 2 },
    statValue: { fontWeight: '700' },

    chartCard: {
        marginHorizontal: spacing.lg, marginVertical: spacing.sm,
        backgroundColor: D.card, borderRadius: radius.xl,
        padding: spacing.lg, borderWidth: 1, borderColor: D.border,
        overflow: 'hidden',
    },
    chartTitle: { fontWeight: '600', marginBottom: spacing.md, color: D.text },
    chart: { borderRadius: radius.lg, marginLeft: -10 },
    chartPlaceholder: {
        marginHorizontal: spacing.lg, marginVertical: spacing.sm,
        backgroundColor: D.card, borderRadius: radius.xl,
        padding: spacing.xl, alignItems: 'center',
        borderWidth: 1, borderColor: D.border,
    },

    ridesHeader: { marginHorizontal: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.sm, color: D.text },
    rideRow: {
        flexDirection: 'row', alignItems: 'center',
        marginHorizontal: spacing.lg, marginVertical: 4,
        backgroundColor: D.card, borderRadius: radius.lg,
        padding: spacing.md, borderWidth: 1, borderColor: D.border,
    },
    rideIconWrap: {
        width: 40, height: 40, borderRadius: 12,
        backgroundColor: D.primary + '15',
        justifyContent: 'center', alignItems: 'center', marginRight: 12,
    },
    rideInfo: { flex: 1, marginRight: 8 },
    rideRoute: { fontWeight: '600', color: D.text },
    rideAmounts: { alignItems: 'flex-end' },
    rideNet: { color: D.primary, fontWeight: '700' },

    surgeBadge: {
        backgroundColor: '#E67E22', borderRadius: 6,
        paddingHorizontal: 6, paddingVertical: 2, marginVertical: 2,
    },
    surgeText: { color: '#fff', fontWeight: '700' },

    emptyWrap: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
})


export default EarningsScreen
