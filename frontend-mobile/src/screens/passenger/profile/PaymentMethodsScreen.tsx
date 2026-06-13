/**
 * Mon portefeuille — wallet-only payments.
 * Recharge via prepaid code (live) or Dahabiya/CIB (visible but disabled,
 * "Bientôt disponible"). Full recharge/spend history below.
 */
import React, { useState, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Alert,
    Platform,
    RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import {
    ChevronLeft,
    Wallet,
    Ticket,
    CreditCard,
    Gift,
    Car,
    RotateCcw,
    Users,
    ShieldCheck,
    ArrowDownLeft,
    ArrowUpRight,
    Clock,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Typography, Button, Card } from '../../../components/index';
import { spacing, shadows } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { paymentsApi } from '../../../services/payments.service';

const TX_META: Record<string, { label: string; Icon: any; positive: boolean }> = {
    recharge_gift: { label: 'Code de recharge', Icon: Ticket, positive: true },
    recharge_card: { label: 'Recharge carte', Icon: CreditCard, positive: true },
    booking_debit: { label: 'Paiement trajet', Icon: Car, positive: false },
    booking_refund: { label: 'Remboursement', Icon: RotateCcw, positive: true },
    referral_bonus: { label: 'Bonus parrainage', Icon: Users, positive: true },
    admin_adjustment: { label: 'Ajustement', Icon: ShieldCheck, positive: true },
};

const PaymentMethodsScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const queryClient = useQueryClient();
    const [code, setCode] = useState('');

    const { data: wallet, refetch: refetchWallet, isRefetching } = useQuery({
        queryKey: ['wallet'],
        queryFn: async () => (await paymentsApi.getWallet()).data.data,
    });

    const { data: history, refetch: refetchHistory } = useQuery({
        queryKey: ['wallet-history'],
        queryFn: async () => (await paymentsApi.getWalletHistory({ limit: 50 })).data.data?.transactions ?? [],
    });

    const redeemMutation = useMutation({
        mutationFn: () => paymentsApi.redeemCode(code),
        onSuccess: (res) => {
            const amount = res.data?.data?.amount;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setCode('');
            queryClient.invalidateQueries({ queryKey: ['wallet'] });
            queryClient.invalidateQueries({ queryKey: ['wallet-history'] });
            Alert.alert('Recharge réussie 🎉', `+${amount} DZD ajoutés à votre portefeuille.`);
        },
        onError: (e: any) => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Code refusé', e?.response?.data?.message || 'Vérifiez le code et réessayez.');
        },
    });

    const handleRedeem = () => {
        if (code.trim().length < 6) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Code invalide', 'Saisissez le code complet (ex: RWB-1234-ABCD).');
            return;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        redeemMutation.mutate();
    };

    const balance = Number(wallet?.balance ?? 0);
    const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <ChevronLeft size={24} color={colors.primary} />
                </TouchableOpacity>
                <Typography variant="h3">Mon portefeuille</Typography>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={() => { refetchWallet(); refetchHistory(); }}
                        tintColor={colors.primary}
                    />
                }
            >
                {/* ── Balance hero ── */}
                <LinearGradient
                    colors={['#166534', '#16a34a']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.balanceCard}
                >
                    <View style={styles.balanceTop}>
                        <View style={styles.walletBadge}>
                            <Wallet size={18} color="#FFF" />
                        </View>
                        <Typography variant="caption" color="rgba(255,255,255,0.85)" style={{ fontWeight: '700', letterSpacing: 1 }}>
                            SOLDE DISPONIBLE
                        </Typography>
                    </View>
                    <Typography style={styles.balanceValue}>
                        {balance.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        <Typography style={styles.balanceCurrency}>  DZD</Typography>
                    </Typography>
                    <Typography variant="micro" color="rgba(255,255,255,0.75)">
                        Utilisable pour payer vos réservations
                    </Typography>
                </LinearGradient>

                {/* ── Recharge by code ── */}
                <Typography variant="labelBold" color={colors.textSecondary} style={styles.sectionLabel}>
                    RECHARGER PAR CODE
                </Typography>
                <Card variant="outlined" style={styles.redeemCard}>
                    <View style={[styles.codeInputWrap, { backgroundColor: isDark ? colors.surfaceElevated : '#FFF', borderColor: colors.border }]}>
                        <Ticket size={18} color={colors.primary} />
                        <TextInput
                            style={[styles.codeInput, { color: colors.textPrimary }]}
                            placeholder="RWB-1234-ABCD"
                            placeholderTextColor={colors.textMuted}
                            value={code}
                            onChangeText={(t) => setCode(t.toUpperCase())}
                            autoCapitalize="characters"
                            autoCorrect={false}
                            maxLength={20}
                        />
                    </View>
                    <Button
                        label={redeemMutation.isPending ? 'Vérification...' : 'Valider le code'}
                        onPress={handleRedeem}
                        loading={redeemMutation.isPending}
                        fullWidth
                        style={{ marginTop: 12 }}
                    />
                    <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 10 }}>
                        Les codes de recharge sont disponibles auprès de nos points de vente partenaires.
                    </Typography>
                </Card>

                {/* ── Dahabiya (coming soon) ── */}
                <Typography variant="labelBold" color={colors.textSecondary} style={styles.sectionLabel}>
                    AUTRES MOYENS
                </Typography>
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        Alert.alert('Bientôt disponible', 'La recharge par carte Dahabiya / CIB arrive très prochainement.');
                    }}
                >
                    <LinearGradient
                        colors={isDark ? ['#3f3413', '#6b5618'] : ['#fef3c7', '#fde68a']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.dahabiyaCard}
                    >
                        <View style={[styles.dahabiyaIcon, { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.6)' }]}>
                            <CreditCard size={22} color={isDark ? '#fbbf24' : '#92400e'} />
                        </View>
                        <View style={{ flex: 1, marginLeft: 12 }}>
                            <Typography variant="bodyBold" color={isDark ? '#fde68a' : '#92400e'}>
                                Carte Dahabiya / CIB
                            </Typography>
                            <Typography variant="micro" color={isDark ? 'rgba(253,230,138,0.8)' : '#b45309'}>
                                Rechargez directement depuis votre carte
                            </Typography>
                        </View>
                        <View style={[styles.soonBadge, { backgroundColor: isDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.8)' }]}>
                            <Clock size={11} color={isDark ? '#fde68a' : '#92400e'} />
                            <Typography variant="micro" color={isDark ? '#fde68a' : '#92400e'} style={{ fontWeight: '800' }}>
                                Bientôt
                            </Typography>
                        </View>
                    </LinearGradient>
                </TouchableOpacity>

                {/* ── History ── */}
                <Typography variant="labelBold" color={colors.textSecondary} style={styles.sectionLabel}>
                    HISTORIQUE
                </Typography>
                {(!history || history.length === 0) ? (
                    <Card variant="outlined" style={styles.emptyHistory}>
                        <Gift size={28} color={colors.border} />
                        <Typography variant="caption" color={colors.textSecondary} style={{ marginTop: 10 }}>
                            Aucune opération pour le moment.
                        </Typography>
                        <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 2 }}>
                            Vos recharges et paiements apparaîtront ici.
                        </Typography>
                    </Card>
                ) : (
                    <Card variant="outlined" style={{ padding: 0, overflow: 'hidden' }}>
                        {history.map((tx: any, i: number) => {
                            const meta = TX_META[tx.type] || { label: tx.type, Icon: Wallet, positive: tx.amount >= 0 };
                            const positive = meta.positive;
                            return (
                                <View
                                    key={tx.id}
                                    style={[styles.txRow, i < history.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border + '60' }]}
                                >
                                    <View style={[styles.txIcon, { backgroundColor: positive ? '#22c55e18' : '#ef444418' }]}>
                                        {positive
                                            ? <ArrowDownLeft size={16} color="#16a34a" />
                                            : <ArrowUpRight size={16} color="#ef4444" />}
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <Typography variant="captionBold" numberOfLines={1}>
                                            {tx.description || meta.label}
                                        </Typography>
                                        <Typography variant="micro" color={colors.textMuted}>
                                            {format(new Date(tx.createdAt), 'dd MMM yyyy • HH:mm', { locale: fr })}
                                        </Typography>
                                    </View>
                                    <View style={{ alignItems: 'flex-end' }}>
                                        <Typography variant="captionBold" color={positive ? '#16a34a' : '#ef4444'}>
                                            {positive ? '+' : '−'}{Math.abs(Number(tx.amount)).toLocaleString('fr-FR')} DZD
                                        </Typography>
                                        <Typography variant="micro" color={colors.textMuted}>
                                            Solde : {Number(tx.balanceAfter).toLocaleString('fr-FR')}
                                        </Typography>
                                    </View>
                                </View>
                            );
                        })}
                    </Card>
                )}
            </ScrollView>
        </View>
    );
};

const getStyles = (colors: any, isDark: boolean) => StyleSheet.create({
    container: { flex: 1 },
    header: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: colors.surface,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    scroll: { padding: spacing.xl, paddingBottom: 60 },
    balanceCard: {
        borderRadius: 24,
        padding: 22,
        ...shadows.lg,
    },
    balanceTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 14,
    },
    walletBadge: {
        width: 34,
        height: 34,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.18)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    balanceValue: {
        color: '#FFF',
        fontSize: 40,
        fontWeight: '900',
        letterSpacing: -1,
        marginBottom: 4,
    },
    balanceCurrency: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 18,
        fontWeight: '700',
    },
    sectionLabel: {
        letterSpacing: 0.6,
        marginTop: 26,
        marginBottom: 10,
        marginLeft: 4,
    },
    redeemCard: { padding: 16, borderRadius: 18 },
    codeInputWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderWidth: 1.5,
        borderRadius: 14,
        paddingHorizontal: 14,
        height: 50,
    },
    codeInput: {
        flex: 1,
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: 1.5,
        fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    },
    dahabiyaCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 18,
        padding: 16,
    },
    dahabiyaIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    soonBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
    },
    emptyHistory: {
        alignItems: 'center',
        padding: 30,
        borderStyle: 'dashed',
    },
    txRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
    },
    txIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default PaymentMethodsScreen;
