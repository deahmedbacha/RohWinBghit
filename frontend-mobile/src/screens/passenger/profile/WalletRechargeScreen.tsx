import React, { useEffect, useMemo, useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TextInput,
    TouchableOpacity,
    Alert,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { CreditCard, Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { paymentsApi, SavedCard } from '../../../services/payments.service';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import { EmptyState, LoadingState } from '../../../components/common/States';
import ScreenHeader from './_shared/ScreenHeader';

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

const WalletRechargeScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const navigation = useNavigation<any>();

    const [cards, setCards] = useState<SavedCard[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
    const [amount, setAmount] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const res = await paymentsApi.listCards();
                const list: SavedCard[] = res.data?.data?.cards || [];
                setCards(list);
                const def = list.find((c) => c.isDefault) || list[0];
                setSelectedCardId(def?.id || null);
            } catch (error) {
                console.error('Load cards failed:', error);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const parsedAmount = useMemo(() => parseInt(amount.replace(/\D/g, ''), 10) || 0, [amount]);

    const handleRecharge = async () => {
        if (!selectedCardId || parsedAmount <= 0) return;
        setSaving(true);
        try {
            const res = await paymentsApi.rechargeWallet(parsedAmount, selectedCardId);
            const newBalance = res.data?.data?.balance ?? res.data?.data?.wallet?.balance ?? 0;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert(t('common.success'), t('recharge.success', { balance: newBalance }));
            navigation.goBack();
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(t('common.error'), error?.response?.data?.message || 'Recharge failed');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <ScreenHeader title={t('recharge.title')} />
                <LoadingState />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <ScreenHeader title={t('recharge.title')} />

            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <Typography variant="micro" color={colors.textMuted} style={styles.label}>
                    {t('recharge.amount').toUpperCase()}
                </Typography>
                <TextInput
                    value={amount}
                    onChangeText={(v) => setAmount(v.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                    placeholder={t('recharge.amountPlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    style={[
                        styles.amountInput,
                        { color: colors.textPrimary, backgroundColor: colors.card, borderColor: colors.border + '40' },
                    ]}
                />

                <View style={styles.quickRow}>
                    {QUICK_AMOUNTS.map((q) => (
                        <TouchableOpacity
                            key={q}
                            onPress={() => setAmount(String(q))}
                            style={[
                                styles.quickBtn,
                                { backgroundColor: colors.surfaceElevated, borderColor: colors.border + '40' },
                            ]}
                        >
                            <Typography variant="caption" color={colors.textPrimary} style={{ fontWeight: '700' }}>
                                {q} DZD
                            </Typography>
                        </TouchableOpacity>
                    ))}
                </View>

                <Typography variant="micro" color={colors.textMuted} style={[styles.label, { marginTop: spacing.xxl }]}>
                    {t('recharge.selectCard').toUpperCase()}
                </Typography>

                {cards.length === 0 ? (
                    <EmptyState
                        title={t('payments.noCards')}
                        actionLabel={t('payments.addCib')}
                        onAction={() => navigation.navigate('AddCard', { type: 'cib' })}
                    />
                ) : (
                    cards.map((card) => {
                        const selected = selectedCardId === card.id;
                        return (
                            <TouchableOpacity
                                key={card.id}
                                activeOpacity={0.8}
                                onPress={() => setSelectedCardId(card.id)}
                                style={[
                                    styles.cardRow,
                                    {
                                        backgroundColor: colors.card,
                                        borderColor: selected ? colors.primary : colors.border + '40',
                                        borderWidth: selected ? 2 : 1,
                                    },
                                ]}
                            >
                                <View style={[styles.cardIcon, { backgroundColor: colors.primary + '15' }]}>
                                    <CreditCard size={20} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Typography variant="body" color={colors.textPrimary} style={{ fontWeight: '700' }}>
                                        •••• {card.lastFour}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        {card.type.toUpperCase()}
                                    </Typography>
                                </View>
                                {selected && <Check size={20} color={colors.primary} />}
                            </TouchableOpacity>
                        );
                    })
                )}

                <Button
                    title={t('recharge.rechargeButton')}
                    onPress={handleRecharge}
                    loading={saving}
                    disabled={!selectedCardId || parsedAmount <= 0}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: spacing.xxl }}
                />
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: 140 },
    label: {
        fontWeight: '700',
        letterSpacing: 0.8,
        marginBottom: 6,
    },
    amountInput: {
        borderWidth: 1,
        borderRadius: radius.lg,
        paddingHorizontal: spacing.xl,
        paddingVertical: 20,
        fontSize: 28,
        fontWeight: '800',
        textAlign: 'center',
    },
    quickRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginTop: spacing.md,
    },
    quickBtn: {
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: radius.md,
        borderWidth: 1,
    },
    cardRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderRadius: radius.lg,
        marginBottom: spacing.md,
        ...shadows.sm,
    },
    cardIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.md,
    },
});

export default WalletRechargeScreen;
