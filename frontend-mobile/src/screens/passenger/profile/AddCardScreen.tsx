import React, { useMemo, useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TextInput,
    Alert,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { CreditCard } from 'lucide-react-native';

import { useTheme } from '../../../context/ThemeContext';
import { paymentsApi, CardType } from '../../../services/payments.service';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import ScreenHeader from './_shared/ScreenHeader';

type AddCardRouteParams = { type: CardType };

const AddCardScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const navigation = useNavigation<any>();
    const route = useRoute<RouteProp<Record<string, AddCardRouteParams>, string>>();
    const type = route.params?.type || 'cib';
    const maxDigits = type === 'cib' ? 16 : 20;

    const [cardNumber, setCardNumber] = useState('');
    const [cardholderName, setCardholderName] = useState('');
    const [expiryMonth, setExpiryMonth] = useState('');
    const [expiryYear, setExpiryYear] = useState('');
    const [saving, setSaving] = useState(false);

    const formattedNumber = useMemo(() => {
        return cardNumber.replace(/(.{4})/g, '$1 ').trim();
    }, [cardNumber]);

    const isValid = useMemo(() => {
        const mm = parseInt(expiryMonth, 10);
        const yy = parseInt(expiryYear, 10);
        return (
            cardNumber.length === maxDigits &&
            cardholderName.trim().length >= 2 &&
            mm >= 1 && mm <= 12 &&
            yy >= 0 && yy <= 99
        );
    }, [cardNumber, cardholderName, expiryMonth, expiryYear, maxDigits]);

    const handleSave = async () => {
        if (!isValid) {
            Alert.alert(t('common.error'), t('addCard.invalidNumber'));
            return;
        }
        setSaving(true);
        try {
            await paymentsApi.addCard({
                type,
                cardNumber,
                cardholderName: cardholderName.trim(),
                expiryMonth: parseInt(expiryMonth, 10),
                expiryYear: 2000 + parseInt(expiryYear, 10),
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert(t('common.success'), t('payments.cardAdded'));
            navigation.goBack();
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(t('common.error'), error?.response?.data?.message || 'Add card failed');
        } finally {
            setSaving(false);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <ScreenHeader title={type === 'cib' ? t('addCard.titleCib') : t('addCard.titleEdahabia')} />

            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                {/* Card preview */}
                <View style={[styles.cardPreview, { backgroundColor: colors.primary }]}>
                    <CreditCard size={24} color="white" />
                    <Typography
                        variant="h2"
                        color="white"
                        style={{ fontWeight: '800', letterSpacing: 2, marginTop: spacing.xl }}
                    >
                        {formattedNumber || '•••• •••• •••• ••••'}
                    </Typography>
                    <View style={styles.cardPreviewBottom}>
                        <View>
                            <Typography variant="micro" color="white" style={{ opacity: 0.8 }}>
                                {t('addCard.cardholderName').toUpperCase()}
                            </Typography>
                            <Typography variant="body" color="white" style={{ fontWeight: '700', marginTop: 2 }}>
                                {cardholderName || '—'}
                            </Typography>
                        </View>
                        <View>
                            <Typography variant="micro" color="white" style={{ opacity: 0.8 }}>
                                {t('addCard.expiry').toUpperCase()}
                            </Typography>
                            <Typography variant="body" color="white" style={{ fontWeight: '700', marginTop: 2 }}>
                                {expiryMonth || 'MM'}/{expiryYear || 'YY'}
                            </Typography>
                        </View>
                    </View>
                </View>

                {/* Form */}
                <Typography variant="micro" color={colors.textMuted} style={styles.label}>
                    {t('addCard.cardNumber').toUpperCase()}
                </Typography>
                <TextInput
                    value={cardNumber}
                    onChangeText={(v) => setCardNumber(v.replace(/\D/g, '').slice(0, maxDigits))}
                    keyboardType="number-pad"
                    placeholder={type === 'cib' ? '16 chiffres' : '20 chiffres'}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.card, borderColor: colors.border + '40' }]}
                />

                <Typography variant="micro" color={colors.textMuted} style={styles.label}>
                    {t('addCard.cardholderName').toUpperCase()}
                </Typography>
                <TextInput
                    value={cardholderName}
                    onChangeText={setCardholderName}
                    autoCapitalize="characters"
                    placeholder="NOM PRENOM"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.card, borderColor: colors.border + '40' }]}
                />

                <View style={{ flexDirection: 'row', gap: spacing.md }}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="micro" color={colors.textMuted} style={styles.label}>
                            {t('addCard.expiry').toUpperCase()}
                        </Typography>
                        <TextInput
                            value={expiryMonth}
                            onChangeText={(v) => setExpiryMonth(v.replace(/\D/g, '').slice(0, 2))}
                            keyboardType="number-pad"
                            placeholder={t('addCard.month')}
                            placeholderTextColor={colors.textMuted}
                            style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.card, borderColor: colors.border + '40' }]}
                        />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Typography variant="micro" color={colors.textMuted} style={styles.label}>
                            {' '}
                        </Typography>
                        <TextInput
                            value={expiryYear}
                            onChangeText={(v) => setExpiryYear(v.replace(/\D/g, '').slice(0, 2))}
                            keyboardType="number-pad"
                            placeholder={t('addCard.year')}
                            placeholderTextColor={colors.textMuted}
                            style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.card, borderColor: colors.border + '40' }]}
                        />
                    </View>
                </View>

                <Button
                    title={t('addCard.saveCard')}
                    onPress={handleSave}
                    loading={saving}
                    disabled={!isValid}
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
    cardPreview: {
        borderRadius: radius.xl,
        padding: spacing.xl,
        marginBottom: spacing.xxl,
        ...shadows.md,
    },
    cardPreviewBottom: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: spacing.lg,
    },
    label: {
        fontWeight: '700',
        letterSpacing: 0.8,
        marginBottom: 6,
        marginTop: spacing.md,
    },
    input: {
        borderWidth: 1,
        borderRadius: radius.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: 14,
        fontSize: 16,
        fontWeight: '600',
    },
});

export default AddCardScreen;
