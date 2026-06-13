import React, { useState, useMemo } from 'react';
import {
    StyleSheet,
    View,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
    StatusBar,
    TextInput,
    Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    ArrowUpRight,
    ArrowDownLeft,
    Wallet,
    Download,
    ChevronLeft,
    Calendar,
    TrendingUp,
    Clock,
    CheckCircle2,
    XCircle,
    Hourglass,
    Smartphone,
    Building2,
    Banknote,
    Zap,
    ChevronRight,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { spacing, shadows } from '../../constants/theme';
import { Typography, Button, Card, LoadingState, Modal } from '../../components/index';
import { useTheme } from '../../context/ThemeContext';
import { driverApi, WithdrawalPayload } from '../../services/driver.service';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MIN_WITHDRAWAL = 1000;
const EXPRESS_FEE_RATE = 0.02;
const EXPRESS_FEE_MIN = 50;

const fmt = (n: number) => Math.round(n || 0).toLocaleString('fr-DZ');

const DAY_LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

const PAYOUT_METHODS = [
    { id: 'baridimob', label: 'BaridiMob', desc: 'Compte EDAHABIA / CCP', icon: Smartphone },
    { id: 'ccp', label: 'Virement CCP', desc: 'Compte courant postal', icon: Building2 },
    { id: 'cash', label: 'Espèces', desc: 'Retrait en agence', icon: Banknote },
] as const;

const STATUS_META: Record<string, { label: string; color: string; icon: any }> = {
    pending: { label: 'En attente', color: '#F59E0B', icon: Hourglass },
    processing: { label: 'En cours', color: '#3B82F6', icon: Clock },
    paid: { label: 'Payé', color: '#10B981', icon: CheckCircle2 },
    rejected: { label: 'Refusé', color: '#EF4444', icon: XCircle },
};

const DriverWalletScreen = () => {
    const { colors: C, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const [refreshing, setRefreshing] = useState(false);

    // ── Withdrawal sheet state ──
    const [sheetOpen, setSheetOpen] = useState(false);
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState<'baridimob' | 'ccp' | 'cash'>('baridimob');
    const [speed, setSpeed] = useState<'standard' | 'express'>('standard');
    const [accountNumber, setAccountNumber] = useState('');
    const [accountName, setAccountName] = useState('');

    const { data: stats, refetch: refetchStats, isLoading: statsLoading } = useQuery({
        queryKey: ['driver-stats'],
        queryFn: async () => (await driverApi.getStats()).data.data,
    });

    const { data: transactions, isLoading: txLoading, refetch: refetchTxn } = useQuery({
        queryKey: ['driver-transactions'],
        queryFn: async () => (await driverApi.getTransactions()).data.data || [],
    });

    const { data: withdrawals, refetch: refetchWd } = useQuery({
        queryKey: ['driver-withdrawals'],
        queryFn: async () => (await driverApi.getWithdrawals()).data.data || [],
    });

    const withdrawMutation = useMutation({
        mutationFn: (payload: WithdrawalPayload) => driverApi.createWithdrawal(payload),
        onSuccess: (res) => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            const ref = res.data?.data?.reference;
            setSheetOpen(false);
            setAmount('');
            setAccountNumber('');
            setAccountName('');
            queryClient.invalidateQueries({ queryKey: ['driver-stats'] });
            queryClient.invalidateQueries({ queryKey: ['driver-withdrawals'] });
            Alert.alert(
                'Demande envoyée 🎉',
                `Votre retrait est en cours de traitement.\nRéférence : ${ref}`,
            );
        },
        onError: (err: any) => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Retrait impossible', err?.response?.data?.message || 'Une erreur est survenue.');
        },
    });

    const onRefresh = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setRefreshing(true);
        await Promise.all([refetchStats(), refetchTxn(), refetchWd()]);
        setRefreshing(false);
    };

    const available = stats?.availableBalance ?? 0;
    const totalNet = stats?.totalNetRevenue ?? 0;
    const totalWithdrawn = stats?.totalWithdrawn ?? 0;
    const pendingWithdrawals = stats?.pendingWithdrawals ?? 0;
    const thisWeekNet = stats?.thisWeekNet ?? 0;
    const thisMonthNet = stats?.thisMonthNet ?? 0;
    const completedTrips = stats?.completedTrips ?? 0;
    const weekly: { date: string; netDa: number }[] = stats?.weekly ?? [];

    // ── Withdrawal math ──
    const amt = parseFloat(amount) || 0;
    const fee = speed === 'express' ? Math.max(EXPRESS_FEE_MIN, Math.round(amt * EXPRESS_FEE_RATE)) : 0;
    const net = Math.max(0, amt - fee);
    const needsAccount = method === 'baridimob' || method === 'ccp';
    const canSubmit =
        amt >= MIN_WITHDRAWAL &&
        amt <= available &&
        (!needsAccount || accountNumber.trim().length >= 6) &&
        !withdrawMutation.isPending;

    const submitWithdrawal = () => {
        if (!canSubmit) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        withdrawMutation.mutate({
            amount: amt,
            method,
            speed,
            accountNumber: needsAccount ? accountNumber.trim() : undefined,
            accountName: needsAccount ? accountName.trim() : undefined,
        });
    };

    // ── Merged activity feed (income + withdrawals) ──
    const activity = useMemo(() => {
        const income = (transactions || []).map((t: any) => ({
            key: `in-${t.id}`,
            ts: new Date(t.date).getTime(),
            title: t.from_city && t.to_city ? `${t.from_city} → ${t.to_city}` : 'Covoiturage',
            sub: 'Course partagée',
            amount: parseFloat(t.amount) || 0,
            direction: 'in' as const,
            statusLabel: 'Reçu',
            statusColor: C.success,
        }));
        const outs = (withdrawals || []).map((w: any) => {
            const meta = STATUS_META[w.status] || STATUS_META.pending;
            const methodLabel = PAYOUT_METHODS.find((m) => m.id === w.method)?.label || w.method;
            return {
                key: `wd-${w.id}`,
                ts: new Date(w.createdAt).getTime(),
                title: `Retrait • ${methodLabel}`,
                sub: w.reference,
                amount: parseFloat(w.amount) || 0,
                direction: 'out' as const,
                statusLabel: meta.label,
                statusColor: meta.color,
            };
        });
        return [...income, ...outs].sort((a, b) => b.ts - a.ts).slice(0, 30);
    }, [transactions, withdrawals, C.success]);

    const chartMax = Math.max(1, ...weekly.map((w) => w.netDa));

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

            <View style={[styles.headerWrapper, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
                <View style={styles.header}>
                    <TouchableOpacity style={[styles.backBtn, { backgroundColor: C.surface }]} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={C.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3" style={{ color: C.textPrimary }}>Mon Portefeuille</Typography>
                    <View style={{ width: 44 }} />
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
            >
                {/* ── Balance hero ── */}
                <View style={styles.balanceContainer}>
                    <View style={styles.balanceCard}>
                        <LinearGradient
                            colors={isDark ? ['#1E293B', '#0F172A'] : [C.primary, '#BE123C']}
                            style={StyleSheet.absoluteFill}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        />
                        <View style={styles.balanceHeader}>
                            <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.7)', fontWeight: '800', letterSpacing: 1.5 }}>
                                SOLDE DISPONIBLE
                            </Typography>
                            <View style={styles.walletIconBox}>
                                <Wallet size={18} color="#FFF" />
                            </View>
                        </View>

                        <View style={styles.balanceMain}>
                            <Typography variant="h1" style={{ color: '#FFF', fontWeight: '900' }}>
                                {fmt(available)}
                            </Typography>
                            <Typography variant="h3" style={{ color: 'rgba(255,255,255,0.7)', marginLeft: 8, marginBottom: 8, fontWeight: '800' }}>DZD</Typography>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={styles.cardStats}>
                            <View style={styles.statItem}>
                                <View style={[styles.miniCircle, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
                                    <Hourglass size={12} color="#FCD34D" />
                                </View>
                                <View style={{ marginLeft: 10 }}>
                                    <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.6)' }}>En attente</Typography>
                                    <Typography variant="bodyBold" style={{ color: '#FFF' }}>{fmt(pendingWithdrawals)} DA</Typography>
                                </View>
                            </View>
                            <View style={styles.statSeparator} />
                            <View style={styles.statItem}>
                                <View style={[styles.miniCircle, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
                                    <ArrowUpRight size={12} color="#86EFAC" />
                                </View>
                                <View style={{ marginLeft: 10 }}>
                                    <Typography variant="micro" style={{ color: 'rgba(255,255,255,0.6)' }}>Total retiré</Typography>
                                    <Typography variant="bodyBold" style={{ color: '#FFF' }}>{fmt(totalWithdrawn)} DA</Typography>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>

                {/* ── Quick stats ── */}
                <View style={styles.quickRow}>
                    <Card style={styles.quickCard}>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>Cette semaine</Typography>
                        <Typography variant="h4" style={{ color: C.textPrimary, fontWeight: '800', marginTop: 2 }}>{fmt(thisWeekNet)}</Typography>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>DA</Typography>
                    </Card>
                    <Card style={styles.quickCard}>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>Ce mois</Typography>
                        <Typography variant="h4" style={{ color: C.textPrimary, fontWeight: '800', marginTop: 2 }}>{fmt(thisMonthNet)}</Typography>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>DA</Typography>
                    </Card>
                    <Card style={styles.quickCard}>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>Trajets</Typography>
                        <Typography variant="h4" style={{ color: C.textPrimary, fontWeight: '800', marginTop: 2 }}>{completedTrips}</Typography>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>complétés</Typography>
                    </Card>
                </View>

                {/* ── Weekly chart ── */}
                <Card style={styles.chartContainer}>
                    <View style={styles.chartHeader}>
                        <View>
                            <Typography variant="bodyBold" style={{ color: C.textPrimary }}>Revenus (net)</Typography>
                            <Typography variant="micro" style={{ color: C.textSecondary }}>7 derniers jours</Typography>
                        </View>
                        <View style={[styles.growthBadge, { backgroundColor: C.primary + '15' }]}>
                            <TrendingUp size={12} color={C.primary} />
                            <Typography variant="micro" style={{ color: C.primary, fontWeight: '800', marginLeft: 4 }}>{fmt(thisWeekNet)} DA</Typography>
                        </View>
                    </View>
                    <View style={styles.barsRow}>
                        {(weekly.length ? weekly : Array.from({ length: 7 }, () => ({ date: '', netDa: 0 }))).map((w, i) => {
                            const h = Math.max(4, Math.round((w.netDa / chartMax) * 100));
                            const label = w.date ? DAY_LABELS[new Date(w.date).getDay()] : '';
                            return (
                                <View key={i} style={styles.barWrapper}>
                                    <View style={[styles.barBackground, { backgroundColor: isDark ? C.surfaceElevated : '#F1F5F9' }]}>
                                        <LinearGradient
                                            colors={[C.primary, isDark ? '#E11D48' : '#BE123C']}
                                            style={[styles.bar, { height: `${h}%` }]}
                                        />
                                    </View>
                                    <Typography variant="micro" style={{ color: C.textSecondary, marginTop: 8 }}>{label}</Typography>
                                </View>
                            );
                        })}
                    </View>
                </Card>

                {/* ── Activity ── */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Typography variant="h4" style={{ color: C.textPrimary }}>Activité récente</Typography>
                    </View>

                    {(statsLoading || txLoading) ? (
                        <LoadingState />
                    ) : activity.length > 0 ? (
                        <View style={styles.txnList}>
                            {activity.map((item) => (
                                <Card key={item.key} style={styles.txnItem}>
                                    <View style={[styles.txnIcon, { backgroundColor: item.direction === 'in' ? C.success + '15' : C.danger + '15' }]}>
                                        {item.direction === 'in' ? (
                                            <ArrowDownLeft size={20} color={C.success} />
                                        ) : (
                                            <ArrowUpRight size={20} color={C.danger} />
                                        )}
                                    </View>
                                    <View style={styles.txnInfo}>
                                        <Typography variant="bodyBold" style={{ color: C.textPrimary }} numberOfLines={1}>{item.title}</Typography>
                                        <Typography variant="micro" style={{ color: C.textSecondary }} numberOfLines={1}>{item.sub}</Typography>
                                    </View>
                                    <View style={{ alignItems: 'flex-end' }}>
                                        <Typography variant="bodyBold" style={{ color: item.direction === 'in' ? C.success : C.danger }}>
                                            {item.direction === 'in' ? '+' : '-'}{fmt(item.amount)} DA
                                        </Typography>
                                        <Typography variant="micro" style={{ color: item.statusColor, fontWeight: '700' }}>{item.statusLabel}</Typography>
                                    </View>
                                </Card>
                            ))}
                        </View>
                    ) : (
                        <Card style={styles.emptyCard}>
                            <Calendar size={32} color={C.border} />
                            <Typography variant="caption" style={{ color: C.textSecondary, marginTop: 12 }}>Aucune activité pour le moment</Typography>
                        </Card>
                    )}
                </View>

                <View style={{ height: 120 }} />
            </ScrollView>

            <View style={[styles.fabContainer, { bottom: insets.bottom + 20 }]}>
                <Button
                    label="DEMANDER UN RETRAIT"
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSheetOpen(true);
                    }}
                    variant="primary"
                    size="lg"
                    leftIcon={<Download size={22} color="#FFF" />}
                    fullWidth
                    disabled={available < MIN_WITHDRAWAL}
                />
            </View>

            {/* ── Withdrawal bottom sheet ── */}
            <Modal visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Demander un retrait" variant="bottomSheet">
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ maxHeight: 540 }}>
                    {/* Available reminder */}
                    <View style={[styles.availPill, { backgroundColor: C.success + '12' }]}>
                        <Wallet size={14} color={C.success} />
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 8 }}>
                            Disponible : <Typography variant="captionBold" style={{ color: C.success }}>{fmt(available)} DA</Typography>
                        </Typography>
                    </View>

                    {/* Amount */}
                    <Typography variant="captionBold" style={[styles.fieldLabel, { color: C.textPrimary }]}>Montant</Typography>
                    <View style={[styles.amountBox, { backgroundColor: C.surface, borderColor: amt > available ? C.danger : C.border }]}>
                        <TextInput
                            value={amount}
                            onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, ''))}
                            keyboardType="number-pad"
                            placeholder="0"
                            placeholderTextColor={C.textSecondary}
                            style={[styles.amountInput, { color: C.textPrimary }]}
                        />
                        <Typography variant="h4" style={{ color: C.textSecondary, fontWeight: '800' }}>DZD</Typography>
                    </View>
                    <View style={styles.chipRow}>
                        {[0.25, 0.5, 1].map((f, i) => (
                            <TouchableOpacity
                                key={i}
                                style={[styles.chip, { borderColor: C.border, backgroundColor: C.surface }]}
                                onPress={() => setAmount(String(Math.floor(available * f)))}
                            >
                                <Typography variant="micro" style={{ color: C.textPrimary, fontWeight: '700' }}>
                                    {f === 1 ? 'Max' : `${f * 100}%`}
                                </Typography>
                            </TouchableOpacity>
                        ))}
                    </View>
                    {amt > 0 && amt < MIN_WITHDRAWAL && (
                        <Typography variant="micro" style={{ color: C.danger, marginTop: 6 }}>Minimum {fmt(MIN_WITHDRAWAL)} DA</Typography>
                    )}
                    {amt > available && (
                        <Typography variant="micro" style={{ color: C.danger, marginTop: 6 }}>Montant supérieur au solde disponible</Typography>
                    )}

                    {/* Method */}
                    <Typography variant="captionBold" style={[styles.fieldLabel, { color: C.textPrimary, marginTop: 18 }]}>Méthode</Typography>
                    {PAYOUT_METHODS.map((m) => {
                        const active = method === m.id;
                        const Icon = m.icon;
                        return (
                            <TouchableOpacity
                                key={m.id}
                                style={[styles.optRow, { borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primary + '0D' : C.surface }]}
                                onPress={() => { Haptics.selectionAsync(); setMethod(m.id); }}
                            >
                                <View style={[styles.optIcon, { backgroundColor: active ? C.primary + '18' : C.border + '40' }]}>
                                    <Icon size={18} color={active ? C.primary : C.textSecondary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{m.label}</Typography>
                                    <Typography variant="micro" style={{ color: C.textSecondary }}>{m.desc}</Typography>
                                </View>
                                <View style={[styles.radio, { borderColor: active ? C.primary : C.border }]}>
                                    {active && <View style={[styles.radioDot, { backgroundColor: C.primary }]} />}
                                </View>
                            </TouchableOpacity>
                        );
                    })}

                    {/* Account details */}
                    {needsAccount && (
                        <>
                            <TextInput
                                value={accountNumber}
                                onChangeText={setAccountNumber}
                                keyboardType="number-pad"
                                placeholder={method === 'baridimob' ? 'Numéro de compte EDAHABIA' : 'Numéro CCP / RIP'}
                                placeholderTextColor={C.textSecondary}
                                style={[styles.textField, { backgroundColor: C.surface, borderColor: C.border, color: C.textPrimary }]}
                            />
                            <TextInput
                                value={accountName}
                                onChangeText={setAccountName}
                                placeholder="Nom du titulaire (optionnel)"
                                placeholderTextColor={C.textSecondary}
                                style={[styles.textField, { backgroundColor: C.surface, borderColor: C.border, color: C.textPrimary }]}
                            />
                        </>
                    )}

                    {/* Speed */}
                    <Typography variant="captionBold" style={[styles.fieldLabel, { color: C.textPrimary, marginTop: 18 }]}>Vitesse</Typography>
                    <View style={styles.speedRow}>
                        <TouchableOpacity
                            style={[styles.speedCard, { borderColor: speed === 'standard' ? C.primary : C.border, backgroundColor: speed === 'standard' ? C.primary + '0D' : C.surface }]}
                            onPress={() => { Haptics.selectionAsync(); setSpeed('standard'); }}
                        >
                            <Clock size={18} color={speed === 'standard' ? C.primary : C.textSecondary} />
                            <Typography variant="bodyBold" style={{ color: C.textPrimary, marginTop: 6 }}>Standard</Typography>
                            <Typography variant="micro" style={{ color: C.textSecondary }}>24–48h • Gratuit</Typography>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.speedCard, { borderColor: speed === 'express' ? C.primary : C.border, backgroundColor: speed === 'express' ? C.primary + '0D' : C.surface }]}
                            onPress={() => { Haptics.selectionAsync(); setSpeed('express'); }}
                        >
                            <View style={styles.expressBadge}>
                                <Zap size={10} color="#FFF" />
                            </View>
                            <Zap size={18} color={speed === 'express' ? C.primary : C.textSecondary} />
                            <Typography variant="bodyBold" style={{ color: C.textPrimary, marginTop: 6 }}>Express</Typography>
                            <Typography variant="micro" style={{ color: C.textSecondary }}>Minutes • 2%</Typography>
                        </TouchableOpacity>
                    </View>

                    {/* Summary */}
                    {amt > 0 && (
                        <View style={[styles.summaryBox, { backgroundColor: C.surface, borderColor: C.border }]}>
                            <View style={styles.summaryRow}>
                                <Typography variant="caption" style={{ color: C.textSecondary }}>Montant</Typography>
                                <Typography variant="captionBold" style={{ color: C.textPrimary }}>{fmt(amt)} DA</Typography>
                            </View>
                            <View style={styles.summaryRow}>
                                <Typography variant="caption" style={{ color: C.textSecondary }}>Frais {speed === 'express' ? '(Express 2%)' : ''}</Typography>
                                <Typography variant="captionBold" style={{ color: fee > 0 ? C.danger : C.success }}>{fee > 0 ? `-${fmt(fee)}` : 'Gratuit'} {fee > 0 ? 'DA' : ''}</Typography>
                            </View>
                            <View style={[styles.summaryRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border, paddingTop: 8, marginTop: 4 }]}>
                                <Typography variant="bodyBold" style={{ color: C.textPrimary }}>Vous recevez</Typography>
                                <Typography variant="bodyBold" style={{ color: C.primary }}>{fmt(net)} DA</Typography>
                            </View>
                        </View>
                    )}

                    <Button
                        label="CONFIRMER LE RETRAIT"
                        onPress={submitWithdrawal}
                        variant="primary"
                        size="lg"
                        fullWidth
                        loading={withdrawMutation.isPending}
                        disabled={!canSubmit}
                        leftIcon={<ChevronRight size={20} color="#FFF" />}
                    />
                    <View style={{ height: 12 }} />
                </ScrollView>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    headerWrapper: { zIndex: 10, overflow: 'hidden', borderBottomWidth: 1 },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', ...shadows.sm },
    scrollContent: { paddingBottom: 120 },
    balanceContainer: { padding: spacing.xl },
    balanceCard: { borderRadius: 30, overflow: 'hidden', padding: spacing.xl, ...shadows.xl },
    balanceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    walletIconBox: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
    balanceMain: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 10 },
    cardDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 20 },
    cardStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    statItem: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    miniCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    statSeparator: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 15 },

    quickRow: { flexDirection: 'row', paddingHorizontal: spacing.xl, gap: spacing.md, marginBottom: spacing.xl },
    quickCard: { flex: 1, padding: spacing.lg, borderRadius: 18, alignItems: 'flex-start', ...shadows.sm },

    chartContainer: { marginHorizontal: spacing.xl, padding: spacing.xl, borderRadius: 24, marginBottom: spacing.xl, ...shadows.sm },
    chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 25 },
    growthBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    barsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 120 },
    barWrapper: { alignItems: 'center', flex: 1 },
    barBackground: { width: 12, height: 100, borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
    bar: { width: '100%', borderRadius: 6 },

    section: { marginTop: spacing.sm },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, marginBottom: spacing.lg },
    txnList: { paddingHorizontal: spacing.xl },
    txnItem: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg, borderRadius: 20, marginBottom: spacing.md, ...shadows.sm },
    txnIcon: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    txnInfo: { flex: 1, marginLeft: spacing.lg, marginRight: spacing.sm },
    emptyCard: { alignItems: 'center', justifyContent: 'center', padding: 40, borderRadius: 24, borderStyle: 'dashed', borderWidth: 1, marginHorizontal: spacing.xl },

    fabContainer: { position: 'absolute', left: spacing.xl, right: spacing.xl },

    // Withdrawal sheet
    availPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, marginBottom: 16 },
    fieldLabel: { marginBottom: 8 },
    amountBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6 },
    amountInput: { flex: 1, fontSize: 30, fontWeight: '900', paddingVertical: 8 },
    chipRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
    chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
    optRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 16, padding: 14, marginBottom: 10 },
    optIcon: { width: 38, height: 38, borderRadius: 11, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
    radioDot: { width: 11, height: 11, borderRadius: 6 },
    textField: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, marginTop: 10, fontSize: 15 },
    speedRow: { flexDirection: 'row', gap: 12 },
    speedCard: { flex: 1, borderWidth: 1.5, borderRadius: 16, padding: 16, alignItems: 'flex-start', position: 'relative' },
    expressBadge: { position: 'absolute', top: 10, right: 10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#F59E0B', justifyContent: 'center', alignItems: 'center' },
    summaryBox: { borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 18, marginBottom: 18 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
});

export default DriverWalletScreen;
