import React, { useEffect, useRef, useState } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    Alert,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { useAuthStore } from '../../../store/authStore';
import { userApi } from '../../../services/user.service';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import ScreenHeader from './_shared/ScreenHeader';

type RouteParams = { newPhone: string };

const ChangePhoneOtpScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const navigation = useNavigation<any>();
    const route = useRoute<RouteProp<Record<string, RouteParams>, string>>();
    const { refreshMe } = useAuthStore();
    const newPhone = route.params?.newPhone || '';

    const [otp, setOtp] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [countdown, setCountdown] = useState(60);
    const [canResend, setCanResend] = useState(false);
    const inputRef = useRef<TextInput>(null);

    useEffect(() => {
        setCountdown(60);
        setCanResend(false);
        const t = setInterval(() => {
            setCountdown((c) => {
                if (c <= 1) { clearInterval(t); setCanResend(true); return 0; }
                return c - 1;
            });
        }, 1000);
        return () => clearInterval(t);
    }, []);

    const handleConfirm = async () => {
        if (otp.length !== 6 || submitting) return;
        setSubmitting(true);
        try {
            await userApi.confirmPhoneChange(newPhone, otp);
            await refreshMe();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert(t('common.success'), t('security.phoneUpdated'));
            navigation.pop(2);
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(t('common.error'), error?.response?.data?.message || 'Invalid OTP');
            setOtp('');
        } finally {
            setSubmitting(false);
        }
    };

    const handleResend = async () => {
        if (!canResend) return;
        try {
            await userApi.requestPhoneChange(newPhone);
            setCountdown(60);
            setCanResend(false);
            const t2 = setInterval(() => {
                setCountdown((c) => {
                    if (c <= 1) { clearInterval(t2); setCanResend(true); return 0; }
                    return c - 1;
                });
            }, 1000);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
    };

    useEffect(() => {
        if (otp.length === 6) handleConfirm();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [otp]);

    const digits = otp.padEnd(6, ' ').split('');

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <ScreenHeader title={t('security.otpTitle')} />

            <View style={styles.content}>
                <Typography variant="body" color={colors.textSecondary} align="center" style={{ marginBottom: spacing.xxl }}>
                    {t('security.otpSubtitle', { phone: `+213 ${newPhone}` })}
                </Typography>

                <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => inputRef.current?.focus()}
                    style={styles.otpRow}
                >
                    {digits.map((d, i) => (
                        <View
                            key={i}
                            style={[
                                styles.otpBox,
                                { backgroundColor: colors.card, borderColor: colors.border },
                                i === otp.length && { borderColor: colors.primary },
                                d.trim() !== '' && { borderColor: colors.primary },
                            ]}
                        >
                            <Typography variant="h2" color={colors.textPrimary} style={{ fontWeight: '800' }}>
                                {d.trim()}
                            </Typography>
                        </View>
                    ))}
                    <TextInput
                        ref={inputRef}
                        value={otp}
                        onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))}
                        keyboardType="number-pad"
                        autoFocus
                        style={styles.hiddenInput}
                        editable={!submitting}
                        caretHidden
                    />
                </TouchableOpacity>

                <View style={styles.resendRow}>
                    {canResend ? (
                        <TouchableOpacity onPress={handleResend}>
                            <Typography variant="bodyBold" color={colors.primary}>
                                {t('common.retry')}
                            </Typography>
                        </TouchableOpacity>
                    ) : (
                        <Typography variant="caption" color={colors.textMuted}>
                            {countdown}s
                        </Typography>
                    )}
                </View>

                <Button
                    title={t('security.otpConfirm')}
                    onPress={handleConfirm}
                    loading={submitting}
                    disabled={otp.length !== 6}
                    variant="primary"
                    fullWidth
                />
            </View>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl, paddingTop: spacing.xxxl },
    otpRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: spacing.sm,
        marginBottom: spacing.xl,
    },
    otpBox: {
        width: 48,
        height: 60,
        borderRadius: radius.md,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    hiddenInput: {
        position: 'absolute',
        opacity: 0,
        width: 1,
        height: 1,
    },
    resendRow: {
        alignItems: 'center',
        marginBottom: spacing.xxxl,
    },
});

export default ChangePhoneOtpScreen;
