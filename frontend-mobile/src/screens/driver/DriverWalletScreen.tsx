import React, { useState } from 'react';
import {
    StyleSheet,
    View,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    RefreshControl,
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
        setRefreshing(true);
        await Promise.all([refetchStats(), refetchTxn()]);
        setRefreshing(false);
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
            <View style={styles.header}>
                <Typography variant="sectionTitle">Portefeuille</Typography>
                <TouchableOpacity style={styles.filterBtn}>
                    <Filter size={20} color={colors.textPrimary} />
                </TouchableOpacity>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Main Balance Card */}
                <LinearGradient
                    colors={['#10B981', '#059669']}
                    style={styles.balanceCard}
                >
                    <View style={styles.glassEffect} />
                    <Typography variant="caption" color="rgba(255,255,255,0.8)">Solde disponible</Typography>
                    <Typography variant="hero" color={colors.textWhite} style={styles.balanceValue}>
                        {(stats?.totalRevenue || 12500).toLocaleString()} <Typography variant="cardTitle" color={colors.textWhite}>DZD</Typography>
                    </Typography>

                    <View style={styles.cardFooter}>
                        <View style={styles.summaryItem}>
                            <ArrowDownLeft size={16} color="#FFF" />
                            <View style={{ marginLeft: 8 }}>
                                <Typography variant="micro" color="rgba(255,255,255,0.7)">Revenus</Typography>
                                <Typography variant="captionBold" color={colors.textWhite}>+18,400</Typography>
                            </View>
                        </View>
                        <View style={styles.summaryItem}>
                            <ArrowUpRight size={16} color="#FFF" />
                            <View style={{ marginLeft: 8 }}>
                                <Typography variant="micro" color="rgba(255,255,255,0.7)">Retraits</Typography>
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
            <TouchableOpacity style={styles.fab}>
                <LinearGradient
                    colors={colors.primaryGradient as [string, string]}
                    style={styles.fabGradient}
                >
                    <Download size={24} color={colors.textWhite} />
                    <Typography variant="captionBold" color={colors.textWhite} style={{ marginLeft: 8 }}>Retirer des fonds</Typography>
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
    filterBtn: {
        padding: spacing.xs,
    },
    scrollContent: {
        paddingBottom: 100,
    },
    balanceCard: {
        margin: spacing.xl,
        padding: spacing.xl,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        ...shadows.lg,
    },
    glassEffect: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(255,255,255,0.1)',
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
        flexDirection: 'row',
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
        ...shadows.green,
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
