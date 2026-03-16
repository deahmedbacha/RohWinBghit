import React, { useState, useMemo } from 'react';
import {
    StyleSheet,
    View,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    RefreshControl,
    Platform,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {
    ArrowUpRight,
    ArrowDownLeft,
    Wallet,
    Download,
    Filter,
    ChevronRight,
    TrendingUp,
    ChevronLeft,
    MoreVertical,
    Calendar,
    ArrowRight
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { useTheme } from '../../context/ThemeContext';
import { driverApi } from '../../services/api';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';

const { width } = Dimensions.get('window');

const DriverWalletScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const [refreshing, setRefreshing] = useState(false);

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        white: '#FFFFFF',
        shadow: isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.05)',
        itemBg: colors.surfaceElevated,
        success: colors.success,
        danger: colors.danger,
    }), [colors, isDark]);

    const styles = useMemo(() => getStyles(D, isDark), [D, isDark]);

    const { data: stats, refetch: refetchStats } = useQuery({
        queryKey: ['driver-stats'],
        queryFn: async () => {
            const res = await driverApi.getStats();
            return res.data.data;
        },
    });

    const { data: transactions, isLoading, refetch: refetchTxn } = useQuery({
        queryKey: ['driver-transactions'],
        queryFn: async () => {
            const res = await driverApi.getTransactions();
            return res.data.data || [];
        },
    });

    const onRefresh = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setRefreshing(true);
        await Promise.all([refetchStats(), refetchTxn()]);
        setRefreshing(false);
    };

    const handleWithdraw = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        // Withdraw logic
    };

    const renderChart = () => {
        const data = [45, 80, 60, 95, 70, 85, 90];
        const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
        return (
            <View style={styles.chartContainer}>
                <View style={styles.chartHeader}>
                    <View>
                        <Typography variant="bodyBold" color={D.text}>Revenus hebdomadaires</Typography>
                        <Typography variant="micro" color={D.muted}>Cette semaine</Typography>
                    </View>
                    <View style={styles.growthBadge}>
                        <TrendingUp size={12} color={D.success} />
                        <Typography variant="micro" color={D.success} style={{ fontWeight: '800', marginLeft: 4 }}>+12%</Typography>
                    </View>
                </View>
                <View style={styles.barsRow}>
                    {data.map((h, i) => (
                        <View key={i} style={styles.barWrapper}>
                            <View style={styles.barBackground}>
                                <LinearGradient
                                    colors={[D.primary, '#BE123C']}
                                    style={[styles.bar, { height: `${h}%` }]}
                                />
                            </View>
                            <Typography variant="micro" color={D.muted} style={{ marginTop: 8 }}>{days[i]}</Typography>
                        </View>
                    ))}
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {/* Premium Header */}
            <View style={styles.headerWrapper}>
                <BlurBox intensity={90} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={D.primary} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: '900' }}>Mon Portefeuille</Typography>
                    <TouchableOpacity style={styles.moreBtn} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
                        <MoreVertical size={22} color={D.text} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={D.primary} />}
            >
                {/* Main Balance Card (Premium Glassmorphism) */}
                <View style={styles.balanceContainer}>
                    <BlurBox intensity={80} tint="dark" style={styles.balanceCard}>
                        <LinearGradient
                            colors={['rgba(30, 41, 59, 0.9)', 'rgba(15, 23, 42, 1)']}
                            style={StyleSheet.absoluteFill}
                        />
                        <View style={styles.balanceHeader}>
                            <Typography variant="micro" color="rgba(255,255,255,0.6)" style={{ fontWeight: '800', letterSpacing: 1.5 }}>SOLDE DISPONIBLE</Typography>
                            <View style={styles.walletIconBox}>
                                <Wallet size={18} color="#FFF" />
                            </View>
                        </View>

                        <View style={styles.balanceMain}>
                            <Typography variant="hero" color="#FFF" style={styles.balanceValue}>
                                {(stats?.totalRevenue || 12500).toLocaleString()}
                            </Typography>
                            <Typography variant="h3" color="rgba(255,255,255,0.6)" style={{ marginLeft: 8, marginBottom: 8, fontWeight: '800' }}>DZD</Typography>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={styles.cardStats}>
                            <View style={styles.statItem}>
                                <View style={[styles.miniCircle, { backgroundColor: D.success + '20' }]}>
                                    <ArrowDownLeft size={12} color={D.success} />
                                </View>
                                <View style={{ marginLeft: 10 }}>
                                    <Typography variant="micro" color="rgba(255,255,255,0.5)">Recettes</Typography>
                                    <Typography variant="captionBold" color="#FFF">+18,400 DA</Typography>
                                </View>
                            </View>
                            <View style={styles.statSeparator} />
                            <View style={styles.statItem}>
                                <View style={[styles.miniCircle, { backgroundColor: D.danger + '20' }]}>
                                    <ArrowUpRight size={12} color={D.danger} />
                                </View>
                                <View style={{ marginLeft: 10 }}>
                                    <Typography variant="micro" color="rgba(255,255,255,0.5)">Dépenses</Typography>
                                    <Typography variant="captionBold" color="#FFF">-5,900 DA</Typography>
                                </View>
                            </View>
                        </View>
                    </BlurBox>
                </View>

                {renderChart()}

                {/* Transactions Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Typography variant="bodyBold" color={D.text}>Transactions récentes</Typography>
                        <TouchableOpacity style={styles.seeAllBtn}>
                            <Typography variant="micro" color={D.primary} style={{ fontWeight: '800' }}>VOIR TOUT</Typography>
                            <ArrowRight size={14} color={D.primary} style={{ marginLeft: 4 }} />
                        </TouchableOpacity>
                    </View>

                    {isLoading ? (
                        <LoadingState />
                    ) : (
                        <View style={styles.txnList}>
                            {(transactions || []).length > 0 ? (
                                transactions.map((item: any) => (
                                    <TouchableOpacity key={item.id} style={styles.txnItem} activeOpacity={0.7}>
                                        <View style={[styles.txnIcon, { backgroundColor: item.type === 'credit' ? D.success + '10' : D.danger + '10' }]}>
                                            {item.type === 'credit' ? (
                                                <ArrowDownLeft size={20} color={D.success} />
                                            ) : (
                                                <ArrowUpRight size={20} color={D.danger} />
                                            )}
                                        </View>
                                        <View style={styles.txnInfo}>
                                            <Typography variant="bodyBold" color={D.text}>{item.description || 'Paiement reçu'}</Typography>
                                            <Typography variant="micro" color={D.muted}>Auj. à 14:30</Typography>
                                        </View>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <Typography
                                                variant="bodyBold"
                                                color={item.type === 'credit' ? D.success : D.danger}
                                            >
                                                {item.type === 'credit' ? '+' : '-'}{item.amount} DA
                                            </Typography>
                                            <Typography variant="micro" color={D.muted}>Complété</Typography>
                                        </View>
                                    </TouchableOpacity>
                                ))
                            ) : (
                                <View style={styles.emptyCard}>
                                    <BlurBox intensity={20} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
                                    <Calendar size={32} color={D.border} />
                                    <Typography variant="caption" color={D.muted} style={{ marginTop: 12 }}>Aucun historique pour le moment</Typography>
                                </View>
                            )}
                        </View>
                    )}
                </View>

                <View style={{ height: 120 }} />
            </ScrollView>

            {/* Premium FAB */}
            <TouchableOpacity style={styles.fab} onPress={handleWithdraw} activeOpacity={0.9}>
                <LinearGradient
                    colors={[D.primary, '#BE123C']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.fabGradient}
                >
                    <Download size={22} color="#FFF" strokeWidth={2.5} />
                    <Typography variant="bodyBold" color="#FFF" style={{ marginLeft: 12, letterSpacing: 0.5 }}>DEMANDER UN RETRAIT</Typography>
                </LinearGradient>
            </TouchableOpacity>
        </View>
    );
};

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: D.bg,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: D.border,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: D.itemBg,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    moreBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrollContent: {
        paddingBottom: 120,
    },
    balanceContainer: {
        padding: spacing.xl,
    },
    balanceCard: {
        borderRadius: 30,
        overflow: 'hidden',
        padding: spacing.xl,
        ...shadows.xl,
    },
    balanceHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    walletIconBox: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    balanceMain: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        marginVertical: 10,
    },
    balanceValue: {
        fontSize: 42,
        fontWeight: '900',
    },
    cardDivider: {
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.1)',
        marginVertical: 20,
    },
    cardStats: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    statItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    miniCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statSeparator: {
        width: 1,
        height: 30,
        backgroundColor: 'rgba(255,255,255,0.1)',
        marginHorizontal: 15,
    },
    chartContainer: {
        marginHorizontal: spacing.xl,
        padding: spacing.xl,
        backgroundColor: D.card,
        borderRadius: radius.xxl,
        ...shadows.md,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: D.border,
    },
    chartHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 25,
    },
    growthBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(70, 201, 107, 0.1)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    barsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        height: 120,
    },
    barWrapper: {
        alignItems: 'center',
        flex: 1,
    },
    barBackground: {
        width: 12,
        height: 100,
        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
        borderRadius: 6,
        justifyContent: 'flex-end',
        overflow: 'hidden',
    },
    bar: {
        width: '100%',
        borderRadius: 6,
    },
    section: {
        marginTop: spacing.sm,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.lg,
    },
    seeAllBtn: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    txnList: {
        paddingHorizontal: spacing.xl,
    },
    txnItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.itemBg,
        padding: spacing.lg,
        borderRadius: radius.xxl,
        marginBottom: spacing.md,
        ...shadows.sm,
        borderWidth: 1,
        borderColor: D.border,
    },
    txnIcon: {
        width: 48,
        height: 48,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    txnInfo: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    emptyCard: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
        borderRadius: radius.xxl,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: D.border,
        overflow: 'hidden',
    },
    fab: {
        position: 'absolute',
        bottom: 30,
        left: spacing.xl,
        right: spacing.xl,
        ...shadows.lg,
    },
    fabGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 60,
        borderRadius: radius.xxl,
    },
});

export default DriverWalletScreen;
