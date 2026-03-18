import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator, TouchableOpacity } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { colors, shadows, radius, typography, spacing, animation as animations } from '../../../constants/theme';
import { useHaptics } from '../../../hooks/useHaptics';

interface OtpStepProps {
    phone: string;
    otp: string;
    setOtp: (otp: string) => void;
    onNext: () => Promise<void>;
    onResend: () => Promise<void>;
    isLoading: boolean;
}

const OtpInput: React.FC<{ value: string; onChange: (v: string) => void; disabled: boolean }> = ({ value, onChange, disabled }) => {
    const inputRef = useRef<TextInput>(null);
    const digits = value.padEnd(6, ' ').split('');

    return (
        <TouchableOpacity activeOpacity={1} onPress={() => !disabled && inputRef.current?.focus()} style={styles.otpRow}>
            {digits.map((d, i) => (
                <View key={i} style={[styles.otpBox, i === value.length && styles.otpBoxActive, d.trim() !== '' && styles.otpBoxFilled]}>
                    <Text style={styles.otpDigit}>{d.trim()}</Text>
                    {i === value.length && <View style={styles.otpCursor} />}
                </View>
            ))}
            <TextInput
                ref={inputRef}
                value={value}
                onChangeText={(t) => onChange(t.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
                style={styles.otpHiddenInput}
                caretHidden
                editable={!disabled}
            />
        </TouchableOpacity>
    );
};

const OtpStep: React.FC<OtpStepProps> = ({ phone, otp, setOtp, onNext, onResend, isLoading }) => {
    const { triggerMedium, triggerSuccess, triggerLight } = useHaptics();
    const [error, setError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(60);
    const [canResend, setCanResend] = useState(false);

    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(20);
    const inputOpacity = useSharedValue(0);
    const inputTranslateY = useSharedValue(30);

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

    useEffect(() => {
        titleOpacity.value = withSpring(1, animations.springs.gentle);
        titleTranslateY.value = withSpring(0, animations.springs.gentle);

        setTimeout(() => {
            inputOpacity.value = withSpring(1, animations.springs.gentle);
            inputTranslateY.value = withSpring(0, animations.springs.gentle);
        }, 150);
    }, []);

    useEffect(() => {
        if (otp.length === 6 && !isLoading) {
            handleSubmit();
        }
    }, [otp]);

    const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value, transform: [{ translateY: titleTranslateY.value }] }));
    const inputStyle = useAnimatedStyle(() => ({ opacity: inputOpacity.value, transform: [{ translateY: inputTranslateY.value }] }));

    const handleSubmit = async () => {
        if (otp.length !== 6 || isLoading) return;
        triggerMedium();
        setError(null);

        try {
            await onNext();
            triggerSuccess();
        } catch (err: any) {
            triggerLight();
            setError(err?.message || 'Code de vérification incorrect');
            setOtp('');
        }
    };

    const handleResend = async () => {
        if (!canResend || isLoading) return;
        triggerMedium();
        setError(null);
        setOtp('');
        try {
            await onResend();
            setCountdown(60);
            setCanResend(false);
            triggerSuccess();
        } catch (err: any) {
            triggerLight();
            setError(err?.message || "Erreur lors de l'envoi du code");
        }
    };

    return (
        <View style={styles.container}>
            <Animated.View style={titleStyle}>
                <Text style={[typography.h1, styles.title]}>Vérification</Text>
                <Text style={[typography.body, styles.subtitle]}>Nous avons envoyé un code de vérification au <Text style={{ fontWeight: '700' }}>+213 {phone}</Text>.</Text>
            </Animated.View>

            <Animated.View style={[styles.inputSection, inputStyle]}>
                <OtpInput value={otp} onChange={(v) => { setError(null); setOtp(v); }} disabled={isLoading} />

                {error && <Text style={styles.errorText}>{error}</Text>}

                <View style={styles.resendContainer}>
                    {canResend ? (
                        <TouchableOpacity onPress={handleResend} disabled={isLoading}>
                            <Text style={[typography.bodyBold, { color: colors.primary }]}>Renvoyer le code</Text>
                        </TouchableOpacity>
                    ) : (
                        <Text style={[typography.caption, { color: colors.textSecondary }]}>Renvoyer dans {countdown}s</Text>
                    )}
                </View>

                <Pressable
                    onPress={handleSubmit}
                    disabled={otp.length !== 6 || isLoading}
                    style={({ pressed }) => [
                        styles.button,
                        (otp.length !== 6 || isLoading) && styles.buttonDisabled,
                        pressed && otp.length === 6 && !isLoading && styles.buttonPressed,
                    ]}
                >
                    {isLoading ? <ActivityIndicator color={colors.white} size="small" /> : <Text style={[typography.bodyMedium, styles.buttonText]}>Vérifier</Text>}
                </Pressable>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge },
    title: { color: colors.textPrimary, marginBottom: spacing.xs },
    subtitle: { color: colors.textSecondary, marginBottom: spacing.xxxl, lineHeight: 24 },
    inputSection: { alignItems: 'center' },
    otpRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginBottom: spacing.xl },
    otpBox: { width: 48, height: 56, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderLight, alignItems: 'center', justifyContent: 'center', ...shadows.sm },
    otpBoxActive: { borderColor: colors.primary, backgroundColor: colors.primaryLighter },
    otpBoxFilled: { borderColor: colors.primary, backgroundColor: colors.surface },
    otpDigit: { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
    otpCursor: { position: 'absolute', width: 2, height: 24, backgroundColor: colors.primary, borderRadius: 1 },
    otpHiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
    errorText: { color: '#E53935', fontSize: 13, marginBottom: spacing.md, textAlign: 'center' },
    resendContainer: { alignItems: 'center', marginBottom: spacing.xxxl },
    button: { width: '100%', height: 56, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.sm },
    buttonDisabled: { backgroundColor: colors.primaryLighter, elevation: 0 },
    buttonPressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
    buttonText: { color: colors.white },
});

export default OtpStep;
