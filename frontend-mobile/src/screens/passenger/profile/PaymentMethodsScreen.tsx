import React, { useCallback, useMemo, useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
    FlatList,
    TextInput,
    RefreshControl,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
    CreditCard,
    Plus,
    Trash2,
    Wallet as WalletIcon,
    Gift,
    ArrowDownCircle,
    ArrowUpCircle,
    Coins,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { spacing, radius, shadows } from '../../../constants/theme';
import { paymentsApi, SavedCard, WalletSummary, WalletTransaction } from '../../../services/payments.service';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import { LoadingState, EmptyState } from '../../../components/common/States';
import { Modal } from '../../../components/index';
import ScreenHeader from './_shared/ScreenHeader';

type Segment = 'cib' | 'edahabia' | 'wallet';

const PaymentMethodsScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const navigation = useNavigation<any>();
    const [segment, setSegment] = useState<Segment>('cib');
    const [cards, setCards] = useState<SavedCard[]>([]);
    const [wallet, setWallet] = useState<WalletSummary | null>(null);
    const [txs, setTxs] = useState<WalletTransaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [giftOpen, setGiftOpen] = useState(false);
    const [giftCode, setGiftCode] = useState('');
    const [redeeming, setRedeeming] = useState(false);

    const load = useCallback(async () => {
        try {
            const [cardsRes, walletRes, historyRes] = await Promise.all([
                paymentsApi.listCards(),
                paymentsApi.getWallet(),
                paymentsApi.getWalletHistory({ limit: 30 }),
            ]);
            setCards(cardsRes.data?.data?.cards || []);
            setWallet(walletRes.data?.data?.wallet || null);
            setTxs(historyRes.data?.data?.transactions || []);
        } catch (error) {
            console.error('Failed to load payments:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const filteredCards = useMemo(
        () => cards.filter((c) => c.type === segment),
        [cards, segment],
    );

    const handleDeleteCard = (card: SavedCard) => {
        Alert.alert(t('payments.deleteCard'), t('payments.deleteConfirm'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('common.delete'),
                style: 'destructive',
                onPress: async () => {
                    try {
                        await paymentsApi.deleteCard(card.id);
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        load();
                    } catch {
                        Alert.alert(t('common.error'), 'Delete failed');
                    }
                },
            },
        ]);
    };

    const handleRedeemGift = async () => {
        if (!giftCode.trim()) return;
        setRedeeming(true);
        try {
            const res = await paymentsApi.redeemGiftCard(giftCode.trim());
            const amount = res.data?.data?.amount ?? 0;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setGiftOpen(false);
            setGiftCode('');
            Alert.alert(t('common.success'), t('payments.giftSuccess', { amount }));
            load();
        } catch (error: any) {
            Alert.alert(t('common.error'), error?.response?.data?.message || 'Invalid code');
        } finally {
            setRedeeming(false);
        }
    };

    const renderSegmentButton = (key: Segment, label: string, Icon: React.ElementType<any>) => {
        const active = segment === key;
        return (
            <TouchableOpacity
                key={key}
                onPress={() => {
                    Haptics.selectionAsync();
                    setSegment(key);
                }}
                activeOpacity={0.8}
                style={[
                    styles.segmentBtn,
                    { backgroundColor: active ? colors.primary : colors.surfaceElevated },
                ]}
            >
                <Icon size={16} color={active ? 'white' : colors.textSecondary} />
                <Typography
                    variant="caption"
                    color={active ? 'white' : colors.textSecondary}
                    style={{ fontWeight: '700', marginLeft: 6 }}
                >
                    {label}
                </Typography>
            </TouchableOpacity>
        );
    };

    const renderCardItem = (card: SavedCard) => (
        <View
            key={card.id}
            style={[styles.cardRow, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}
        >
            <View style={[styles.cardIconBg, { backgroundColor: colors.primary + '15' }]}>
                <CreditCard size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
                <Typography variant="body" style={{ color: colors.textPrimary, fontWeight: '700' }}>
                    •••• {card.lastFour}
                </Typography>
                <Typography variant="micro" color={colors.textMuted}>
                    {card.cardholderName} • {String(card.expiryMonth).padStart(2, '0')}/{String(card.expiryYear).slice(-2)}
                    {card.isDefault ? ` • ${t('payments.defaultCard')}` : ''}
                </Typography>
            </View>
            <TouchableOpacity onPress={() => handleDeleteCard(card)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Trash2 size={18} color={colors.danger} />
            </TouchableOpacity>
        </View>
    );

    const renderTransactionItem = (tx: WalletTransaction) => {
        const isCredit = tx.amount >= 0;
        const Icon = isCredit ? ArrowUpCircle : ArrowDownCircle;
        const color = isCredit ? colors.success : colors.danger;
        return (
            <View
                key={tx.id}
                style={[styles.txRow, { borderBottomColor: colors.border + '30' }]}
            >
                <View style={[styles.txIconBg, { backgroundColor: color + '15' }]}>
                    <Icon size={18} color={color} />
                </View>
                <View style={{ flex: 1 }}>
                    <Typography variant="body" color={colors.textPrimary} style={{ fontWeight: '600' }}>
                        {tx.description || tx.type.replace('_', ' ')}
                    </Typography>
                    <Typography variant="micro" color={colors.textMuted}>
                        {new Date(tx.createdAt).toLocaleDateString()}
                    </Typography>
                </View>
                <Typography variant="bodyBold" color={color}>
                    {isCredit ? '+' : ''}{tx.amount} DZD
                </Typography>
            </View>
        );
    };

    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <ScreenHeader title={t('payments.title')} />
                <LoadingState />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScreenHeader title={t('payments.title')} />

            <ScrollView
                contentContainerStyle={{ padding: spacing.xl, paddingBottom: 140 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
            >
                {/* Segment pills */}
                <View style={styles.segmentRow}>
                    {renderSegmentButton('cib', t('payments.segments.cib'), CreditCard)}
                    {renderSegmentButton('edahabia', t('payments.segments.edahabia'), CreditCard)}
                    {renderSegmentButton('wallet', t('payments.segments.wallet'), WalletIcon)}
                </View>

                {segment === 'cib' || segment === 'edahabia' ? (
                    <View>
                        {filteredCards.length === 0 ? (
                            <View style={{ marginTop: spacing.xxl }}>
                                <EmptyState
                                    title={t('payments.noCards')}
                                    icon={<CreditCard size={48} color={colors.textMuted} strokeWidth={1.5} />}
                                />
                            </View>
                        ) : (
                            filteredCards.map(renderCardItem)
                        )}

                        <Button
                            title={segment === 'cib' ? t('payments.addCib') : t('payments.addEdahabia')}
                            onPress={() => navigation.navigate('AddCard', { type: segment })}
                            variant="primary"
                            fullWidth
                            leftIcon={<Plus size={18} color="white" />}
                            style={{ marginTop: spacing.xl }}
                        />
                    </View>
                ) : (
                    <View>
                        {/* Wallet balance card */}
                        <View style={[styles.walletCard, { backgroundColor: colors.primary }]}>
                            <WalletIcon size={24} color="white" />
                            <Typography variant="micro" color="white" style={{ opacity: 0.8, marginTop: spacing.sm }}>
                                {t('payments.walletBalance').toUpperCase()}
                            </Typography>
                            <Typography variant="h1" color="white" style={{ fontWeight: '900', marginTop: 4 }}>
                                {wallet?.balance?.toFixed(0) || '0'} {wallet?.currency || 'DZD'}
                            </Typography>
                        </View>

                        <View style={styles.walletActionsRow}>
                            <Button
                                title={t('payments.rechargeCard')}
                                onPress={() => navigation.navigate('WalletRecharge')}
                                variant="primary"
                                fullWidth
                                leftIcon={<Coins size={18} color="white" />}
                                style={{ flex: 1, marginRight: spacing.sm }}
                            />
                            <Button
                                title={t('payments.rechargeGift')}
                                onPress={() => setGiftOpen(true)}
                                variant="outline"
                                fullWidth
                                leftIcon={<Gift size={18} color={colors.primary} />}
                                style={{ flex: 1, marginLeft: spacing.sm }}
                            />
                        </View>

                        {/* Transaction history */}
                        <Typography
                            variant="caption"
                            color={colors.textMuted}
                            style={{ fontWeight: '700', letterSpacing: 1, marginTop: spacing.xxl, marginBottom: spacing.md }}
                        >
                            {t('payments.walletHistory').toUpperCase()}
                        </Typography>
                        {txs.length === 0 ? (
                            <EmptyState title={t('payments.noTransactions')} />
                        ) : (
                            <View style={[styles.txCard, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                                {txs.map(renderTransactionItem)}
                            </View>
                        )}
                    </View>
                )}
            </ScrollView>

            {/* Gift card modal */}
            <Modal visible={giftOpen} onClose={() => setGiftOpen(false)} title={t('payments.rechargeGift')}>
                <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: spacing.md }}>
                    {t('payments.enterGiftCode')}
                </Typography>
                <TextInput
                    value={giftCode}
                    onChangeText={setGiftCode}
                    placeholder="GIFT-XXXX"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                    style={[
                        styles.giftInput,
                        { color: colors.textPrimary, backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                />
                <Button
                    title={t('common.confirm')}
                    onPress={handleRedeemGift}
                    loading={redeeming}
                    disabled={!giftCode.trim()}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: spacing.lg }}
                />
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    segmentRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        marginBottom: spacing.xl,
    },
    segmentBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: radius.md,
    },
    cardRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderRadius: radius.lg,
        borderWidth: 1,
        marginBottom: spacing.md,
        ...shadows.sm,
    },
    cardIconBg: {
        width: 44,
        height: 44,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.md,
    },
    walletCard: {
        padding: spacing.xl,
        borderRadius: radius.xl,
        marginBottom: spacing.xl,
        ...shadows.md,
    },
    walletActionsRow: {
        flexDirection: 'row',
    },
    txCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        overflow: 'hidden',
    },
    txRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    txIconBg: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.md,
    },
    giftInput: {
        borderWidth: 1,
        borderRadius: radius.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: 12,
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: 1,
    },
});

export default PaymentMethodsScreen;
