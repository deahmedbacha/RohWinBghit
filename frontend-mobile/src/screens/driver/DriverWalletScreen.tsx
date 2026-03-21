import React, { useState, useMemo } from 'react';
import {
    StyleSheet,
    View,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
    Platform,
    StatusBar,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {
    ArrowUpRight,
    ArrowDownLeft,
    Wallet,
    Download,
    ChevronLeft,
    MoreVertical,
    Calendar,
    ArrowRight,
    TrendingUp
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { spacing, shadows } from '../../constants/theme';
import { Typography, Button, Card, LoadingState } from '../../components/index';
import { useTheme } from '../../context/ThemeContext';
import { driverApi } from '../../services/api';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DriverWalletScreen = () => {
    const { colors: C, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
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
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        // Withdraw logic
    };

    const renderChart = () => {
        const data = [45, 80, 60, 95, 70, 85, 90];
        const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
        return (
            <Card style={styles.chartContainer}>
                <View style={styles.chartHeader}>
                    <View>
                        <Typography variant="bodyBold" style={{ color: C.textPrimary }}>Revenus hebdomadaires</Typography>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>Cette semaine</Typography>
                    </View>
                    <View style={[styles.growthBadge, { backgroundColor: C.success + '15' }]}>
                        <TrendingUp size={12} color={C.success} />
                        <Typography variant="micro" style={{ color: C.success, fontWeight: '800', marginLeft: 4 }}>+12%</Typography>
                    </View>
                </View>
                <View style={styles.barsRow}>
                    {data.map((h, i) => (
                        <View key={i} style={styles.barWrapper}>
                            <View style={[styles.barBackground, { backgroundColor: isDark ? C.surfaceElevated : '#F1F5F9' }]}>
                                <LinearGradient
                                    colors={[C.primary, isDark ? '#E11D48' : '#BE123C']}
                                    style={[styles.bar, { height: `${h}%` }]}
                                />
                            </View>
                            <Typography variant="micro" style={{ color: C.textSecondary, marginTop: 8 }}>{days[i]}</Typography>
                        </View>
                    ))}
                </View>
            </Card>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

            <View style={[styles.headerWrapper, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
                <View style={styles.header}>
                    <TouchableOpacity style={[styles.backBtn, { backgroundColor: C.surface }]} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={C.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3" style={{ color: C.textPrimary }}>Mon Portefeuille</Typography>
                    <TouchableOpacity style={[styles.moreBtn, { backgroundColor: C.surface }]} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
                        <MoreVertical size={22} color={C.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
            >
                <View style={styles.balanceContainer}>
                    <View style={[styles.balanceCard, { backgroundColor: isDark ? '#1E293B' : C.primary }]}>
                        <LinearGradient
                            colors={isDark ? ['#1E293B', '#0F172A'] : [C.primary, '#BE123C']}
                            style={StyleSheet.absoluteFill}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        />
                        <View style={styles.balanceHeader}>
                            <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.7)', fontWeight: '800', letterSpacing: 1.5 }}>SOLDE DISPONIBLE</Typography>
                            <View style={styles.walletIconBox}>
                                <Wallet size={18} color="#FFF" />
                            </View>
                        </View>

                        <View style={styles.balanceMain}>
                            <Typography variant="h1" style={{ color: '#FFF', fontWeight: '900' }}>
                                {(stats?.totalRevenue || 12500).toLocaleString()}
                            </Typography>
                            <Typography variant="h3" style={{ color: 'rgba(255,255,255,0.7)', marginLeft: 8, marginBottom: 8, fontWeight: '800' }}>DZD</Typography>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={styles.cardStats}>
                            <View style={styles.statItem}>
                                <View style={[styles.miniCircle, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
                                    <ArrowDownLeft size={12} color="#4ADE80" />
                                </View>
                                <View style={{ marginLeft: 10 }}>
                                    <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.6)' }}>Recettes</Typography>
                                    <Typography variant="bodyBold" style={{ color: '#FFF' }}>+18,400 DA</Typography>
                                </View>
                            </View>
                            <View style={styles.statSeparator} />
                            <View style={styles.statItem}>
                                <View style={[styles.miniCircle, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
                                    <ArrowUpRight size={12} color="#F87171" />
                                </View>
                                <View style={{ marginLeft: 10 }}>
                                    <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.6)' }}>Dépenses</Typography>
                                    <Typography variant="bodyBold" style={{ color: '#FFF' }}>-5,900 DA</Typography>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>

                {renderChart()}

                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Typography variant="h4" style={{ color: C.textPrimary }}>Transactions récentes</Typography>
                        <TouchableOpacity style={styles.seeAllBtn}>
                            <Typography variant="bodyBold" style={{ color: C.primary }}>VOIR TOUT</Typography>
                            <ArrowRight size={16} color={C.primary} style={{ marginLeft: 4 }} />
                        </TouchableOpacity>
                    </View>

                    {isLoading ? (
                        <LoadingState />
                    ) : (
                        <View style={styles.txnList}>
                            {(transactions || []).length > 0 ? (
                                transactions.map((item: any) => (
                                    <Card key={item.id} style={styles.txnItem}>
                                        <View style={[styles.txnIcon, { backgroundColor: item.type === 'credit' ? C.success + '15' : C.danger + '15' }]}>
                                            {item.type === 'credit' ? (
                                                <ArrowDownLeft size={20} color={C.success} />
                                            ) : (
                                                <ArrowUpRight size={20} color={C.danger} />
                                            )}
                                        </View>
                                        <View style={styles.txnInfo}>
                                            <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{item.description || 'Paiement reçu'}</Typography>
                                            <Typography variant="micro" style={{ color: C.textSecondary }}>Auj. à 14:30</Typography>
                                        </View>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <Typography
                                                variant="bodyBold"
                                                style={{ color: item.type === 'credit' ? C.success : C.danger }}
                                            >
                                                {item.type === 'credit' ? '+' : '-'}{item.amount} DA
                                            </Typography>
                                            <Typography variant="micro" style={{ color: C.textSecondary }}>Complété</Typography>
                                        </View>
                                    </Card>
                                ))
                            ) : (
                                <Card style={styles.emptyCard}>
                                    <Calendar size={32} color={C.border} />
                                    <Typography variant="caption" style={{ color: C.textSecondary, marginTop: 12 }}>Aucun historique pour le moment</Typography>
                                </Card>
                            )}
                        </View>
                    )}
                </View>

                <View style={{ height: 120 }} />
            </ScrollView>

            <View style={[styles.fabContainer, { bottom: insets.bottom + 20 }]}>
                <Button
                    label="DEMANDER UN RETRAIT"
                    onPress={handleWithdraw}
                    variant="primary"
                    size="lg"
                    leftIcon={<Download size={22} color="#FFF" />}
                    fullWidth
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerWrapper: {
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    moreBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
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
        backgroundColor: 'rgba(255,255,255,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    balanceMain: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        marginVertical: 10,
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
        backgroundColor: 'rgba(255,255,255,0.15)',
        marginHorizontal: 15,
    },
    chartContainer: {
        marginHorizontal: spacing.xl,
        padding: spacing.xl,
        borderRadius: 24,
        marginBottom: spacing.xl,
        ...shadows.sm,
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
        padding: spacing.lg,
        borderRadius: 20,
        marginBottom: spacing.md,
        ...shadows.sm,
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
        borderRadius: 24,
        borderStyle: 'dashed',
        borderWidth: 1,
    },
    fabContainer: {
        position: 'absolute',
        left: spacing.xl,
        right: spacing.xl,
    },
});

export default DriverWalletScreen;
