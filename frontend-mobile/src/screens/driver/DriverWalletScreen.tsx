import React, { useState } from 'react';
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
    TrendingUp
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { driverApi } from '../../services/api';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const DriverWalletScreen = () => {
    const [refreshing, setRefreshing] = useState(false);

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
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        console.log('Withdraw funds');
    };

    const renderSimpleChart = () => {
        const data = [45, 80, 60, 95, 70, 85];
        return (
            <View style={styles.chartContainer}>
                <View style={styles.chartHeader}>
                    <Typography variant="captionBold">Activité mensuelle</Typography>
                    <Typography variant="micro" color={colors.textSecondary}>Derniers 6 mois</Typography>
                </View>
                <View style={styles.barsRow}>
                    {data.map((h, i) => (
                        <View key={i} style={styles.barWrapper}>
                            <View style={[styles.bar, { height: h }]} />
                            <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 4 }}>M{i + 1}</Typography>
                        </View>
                    ))}
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.headerWrapper}>
                <BlurView intensity={Platform.OS === 'ios' ? 80 : 100} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Portefeuille</Typography>
                    <TouchableOpacity
                        style={styles.filterBtn}
                        onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                    >
                        <Filter size={20} color={colors.textPrimary} strokeWidth={2.5} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Main Balance Card */}
                <LinearGradient
                    colors={['#10B981', '#065F46']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.balanceCard}
                >
                    <View style={styles.cardReflection} />
                    <View style={styles.cardHeader}>
                        <Typography variant="micro" color="rgba(255,255,255,0.7)" style={{ fontWeight: '800', letterSpacing: 1 }}>SOLDE DISPONIBLE</Typography>
                        <Wallet size={20} color="rgba(255,255,255,0.4)" />
                    </View>
                    <Typography variant="hero" color={colors.textWhite} style={styles.balanceValue}>
                        {(stats?.totalRevenue || 12500).toLocaleString()} <Typography color="rgba(255,255,255,0.7)" style={{ fontSize: 20 }}>DZD</Typography>
                    </Typography>

                    <View style={styles.cardFooter}>
                        <View style={styles.summaryItem}>
                            <View style={styles.miniIconCircle}>
                                <ArrowDownLeft size={14} color="#34D399" />
                            </View>
                            <View style={{ marginLeft: 10 }}>
                                <Typography variant="micro" color="rgba(255,255,255,0.6)">Recettes</Typography>
                                <Typography variant="captionBold" color={colors.textWhite}>+18,400</Typography>
                            </View>
                        </View>
                        <View style={styles.summaryItem}>
                            <View style={[styles.miniIconCircle, { backgroundColor: 'rgba(239, 68, 68, 0.2)' }]}>
                                <ArrowUpRight size={14} color="#FCA5A5" />
                            </View>
                            <View style={{ marginLeft: 10 }}>
                                <Typography variant="micro" color="rgba(255,255,255,0.6)">Dépenses</Typography>
                                <Typography variant="captionBold" color={colors.textWhite}>-5,900</Typography>
                            </View>
                        </View>
                    </View>
                </LinearGradient>

                {renderSimpleChart()}

                {/* Transactions Section */}
                <View style={styles.sectionHeader}>
                    <Typography variant="bodyMedium">Transactions récentes</Typography>
                    <TouchableOpacity>
                        <Typography variant="captionBold" color={colors.primary}>Voir tout</Typography>
                    </TouchableOpacity>
                </View>

                {isLoading ? (
                    <LoadingState />
                ) : (
                    <View style={styles.txnList}>
                        {(transactions || []).map((item: any) => (
                            <TouchableOpacity key={item.id} style={styles.txnItem}>
                                <View style={[styles.txnIcon, { backgroundColor: item.type === 'credit' ? '#F0FDF4' : '#FEF2F2' }]}>
                                    {item.type === 'credit' ? (
                                        <ArrowDownLeft size={20} color={colors.primary} />
                                    ) : (
                                        <ArrowUpRight size={20} color={colors.danger} />
                                    )}
                                </View>
                                <View style={styles.txnInfo}>
                                    <Typography variant="bodyMedium">{item.description || 'Paiement reçu'}</Typography>
                                    <Typography variant="caption" color={colors.textSecondary}>24 Oct 2023</Typography>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Typography
                                        variant="bodyMedium"
                                        color={item.type === 'credit' ? colors.primary : colors.danger}
                                    >
                                        {item.type === 'credit' ? '+' : '-'}{item.amount} DZD
                                    </Typography>
                                    <View style={[styles.miniBadge, { backgroundColor: '#F1F5F9' }]}>
                                        <Typography variant="micro" color={colors.textMuted}>Complété</Typography>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        ))}
                        {(!transactions || transactions.length === 0) && (
                            <EmptyState title="Aucune transaction" subtitle="Vos revenus apparaîtront ici après vos trajets." />
                        )}
                    </View>
                )}

                <View style={{ height: 100 }} />
            </ScrollView>

            {/* Floating Action Button */}
            <TouchableOpacity style={styles.fab} onPress={handleWithdraw}>
                <LinearGradient
                    colors={colors.primaryGradient as [string, string]}
                    style={styles.fabGradient}
                >
                    <Download size={22} color={colors.textWhite} strokeWidth={2.5} />
                    <Typography variant="bodyMedium" color={colors.textWhite} style={{ marginLeft: 10, fontWeight: '800' }}>RETRAIT IMMÉDIAT</Typography>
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
        paddingTop: 10,
    },
    filterBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.backgroundLight,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrollContent: {
        paddingTop: spacing.lg,
        paddingBottom: 120,
    },
    balanceCard: {
        margin: spacing.xl,
        padding: spacing.xl,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        ...shadows.xl,
    },
    cardReflection: {
        position: 'absolute',
        top: -100,
        right: -100,
        width: 200,
        height: 200,
        borderRadius: 100,
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    balanceValue: {
        fontSize: 36,
        marginVertical: spacing.md,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: spacing.md,
        paddingTop: spacing.lg,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.2)',
    },
    summaryItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    miniIconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    chartContainer: {
        marginHorizontal: spacing.xl,
        padding: spacing.xl,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        ...shadows.sm,
        marginBottom: spacing.xl,
    },
    chartHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: spacing.xl,
    },
    barsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        height: 100,
    },
    barWrapper: {
        alignItems: 'center',
    },
    bar: {
        width: 12,
        backgroundColor: colors.primary,
        borderRadius: 6,
        opacity: 0.8,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.lg,
    },
    txnList: {
        paddingHorizontal: spacing.xl,
    },
    txnItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        padding: spacing.lg,
        borderRadius: radius.xl,
        marginBottom: spacing.md,
        ...shadows.sm,
    },
    txnIcon: {
        width: 44,
        height: 44,
        borderRadius: radius.lg,
        justifyContent: 'center',
        alignItems: 'center',
    },
    txnInfo: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    miniBadge: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        marginTop: 4,
    },
    fab: {
        position: 'absolute',
        bottom: 30,
        alignSelf: 'center',
        ...shadows.bordeaux,
    },
    fabGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.lg,
        borderRadius: radius.full,
    },
});

export default DriverWalletScreen;
