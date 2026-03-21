import React, { useEffect, useState, useRef, useMemo } from 'react';
import { View, StyleSheet, TextInput, Animated, TouchableOpacity } from 'react-native';
import { spacing, radius, shadows, animation as animations } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { Typography, Button } from '../../../components/index';
import { useHaptics } from '../../../hooks/useHaptics';

interface OtpStepProps {
    phone: string;
    otp: string;
    setOtp: (otp: string) => void;
    onNext: () => Promise<void>;
    onResend: () => Promise<void>;
    isLoading: boolean;
}

const OtpInput: React.FC<{ value: string; onChange: (v: string) => void; disabled: boolean; colors: any }> = ({ value, onChange, disabled, colors }) => {
    const inputRef = useRef<TextInput>(null);
    const digits = value.padEnd(6, ' ').split('');
    const styles = useMemo(() => getStyles(colors, spacing, radius), [colors]);

    return (
        <TouchableOpacity activeOpacity={1} onPress={() => !disabled && inputRef.current?.focus()} style={styles.otpRow}>
            {digits.map((d, i) => (
                <View
                    key={i}
                    style={[
                        styles.otpBox,
                        { backgroundColor: colors.surface, borderColor: colors.borderLight, ...shadows.sm },
                        i === value.length && { borderColor: colors.primary, backgroundColor: colors.primary + '10' },
                        d.trim() !== '' && { borderColor: colors.primary, backgroundColor: colors.surface }
                    ]}
                >
                    <Typography style={[styles.otpDigit, { color: colors.textPrimary }]}>{d.trim()}</Typography>
                    {i === value.length && <View style={[styles.otpCursor, { backgroundColor: colors.primary }]} />}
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
    const { colors } = useTheme();
    const { triggerMedium, triggerSuccess, triggerLight } = useHaptics();
    const [error, setError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(60);
    const [canResend, setCanResend] = useState(false);

    const styles = useMemo(() => getStyles(colors, spacing, radius), [colors]);

    // Animated values — React Native standard (pas de frozen object)
    const titleOpacity = useRef(new Animated.Value(0)).current;
    const titleTranslateY = useRef(new Animated.Value(20)).current;
    const inputOpacity = useRef(new Animated.Value(0)).current;
    const inputTranslateY = useRef(new Animated.Value(30)).current;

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
        Animated.spring(titleOpacity, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }).start();
        Animated.spring(titleTranslateY, { toValue: 0, useNativeDriver: true, tension: 40, friction: 7 }).start();

        const t = setTimeout(() => {
            Animated.spring(inputOpacity, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }).start();
            Animated.spring(inputTranslateY, { toValue: 0, useNativeDriver: true, tension: 40, friction: 7 }).start();
        }, 150);

        return () => clearTimeout(t);
    }, []);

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

    useEffect(() => {
        if (otp.length === 6 && !isLoading) {
            handleSubmit();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [otp]);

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
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Animated.View style={{ opacity: titleOpacity, transform: [{ translateY: titleTranslateY }] }}>
                <Typography variant="h1" style={[styles.title, { color: colors.textPrimary }]}>Vérification</Typography>
                <Typography variant="body" style={[styles.subtitle, { color: colors.textSecondary }]}>
                    Nous avons envoyé un code de vérification au <Typography style={{ fontWeight: '700', color: colors.textPrimary }}>+213 {phone}</Typography>.
                </Typography>
            </Animated.View>

            <Animated.View style={[styles.inputSection, { opacity: inputOpacity, transform: [{ translateY: inputTranslateY }] }]}>
                <OtpInput value={otp} onChange={(v) => { setError(null); setOtp(v); }} disabled={isLoading} colors={colors} />

                {error && <Typography variant="caption" style={{ color: colors.danger, marginBottom: spacing.md, textAlign: 'center' }}>{error}</Typography>}

                <View style={styles.resendContainer}>
                    {canResend ? (
                        <TouchableOpacity onPress={handleResend} disabled={isLoading}>
                            <Typography variant="bodyBold" style={{ color: colors.primary }}>Renvoyer le code</Typography>
                        </TouchableOpacity>
                    ) : (
                        <Typography variant="caption" style={{ color: colors.textSecondary }}>Renvoyer dans {countdown}s</Typography>
                    )}
                </View>

                <Button
                    label="Vérifier"
                    onPress={handleSubmit}
                    loading={isLoading}
                    disabled={otp.length !== 6}
                    variant="primary"
                    fullWidth
                    style={{ height: 56, borderRadius: radius.full }}
                />
            </Animated.View>
        </View>
    );
};

const getStyles = (colors: any, spacing: any, radius: any) => StyleSheet.create({
    container: { flex: 1, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge },
    title: { marginBottom: spacing.xs },
    subtitle: { marginBottom: spacing.xxxl, lineHeight: 24 },
    inputSection: { alignItems: 'center' },
    otpRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginBottom: spacing.xl },
    otpBox: { width: 48, height: 56, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    otpDigit: { fontSize: 24, fontWeight: '700' },
    otpCursor: { position: 'absolute', width: 2, height: 24, borderRadius: 1 },
    otpHiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
    resendContainer: { alignItems: 'center', marginBottom: spacing.xxxl },
});

export default OtpStep;
