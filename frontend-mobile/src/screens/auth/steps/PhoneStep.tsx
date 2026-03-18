import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { colors, shadows, radius, typography, spacing, animation as animations } from '../../../constants/theme';
import { useHaptics } from '../../../hooks/useHaptics';
import { Role } from './types';

interface PhoneStepProps {
    phone: string;
    setPhone: (phone: string) => void;
    selectedRole: Role;
    onNext: () => Promise<void>;
    isLoading: boolean;
}

const ALGERIAN_PHONE_REGEX = /^[567]\d{8}$/;

const PhoneStep: React.FC<PhoneStepProps> = ({ phone, setPhone, selectedRole, onNext, isLoading }) => {
    const { triggerMedium, triggerSuccess, triggerLight } = useHaptics();
    const [isValid, setIsValid] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(20);
    const inputOpacity = useSharedValue(0);
    const inputTranslateY = useSharedValue(30);
    const buttonOpacity = useSharedValue(0);
    const phoneIconScale = useSharedValue(0.8);
    const phoneIconOpacity = useSharedValue(0.5);

    useEffect(() => {
        const valid = phone.length === 9 && ALGERIAN_PHONE_REGEX.test(phone);
        setIsValid(valid);

        if (phone.length > 0) {
            phoneIconScale.value = withSpring(valid ? 1 : 0.8, animations.springs.gentle);
            phoneIconOpacity.value = withTiming(valid ? 1 : 0.5, { duration: 150 });
        }
    }, [phone]);

    useEffect(() => {
        titleOpacity.value = withSpring(1, animations.springs.gentle);
        titleTranslateY.value = withSpring(0, animations.springs.gentle);

        setTimeout(() => {
            inputOpacity.value = withSpring(1, animations.springs.gentle);
            inputTranslateY.value = withSpring(0, animations.springs.gentle);
        }, 150);

        setTimeout(() => {
            buttonOpacity.value = withSpring(1, animations.springs.gentle);
        }, 300);
    }, []);

    const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value, transform: [{ translateY: titleTranslateY.value }] }));
    const inputStyle = useAnimatedStyle(() => ({ opacity: inputOpacity.value, transform: [{ translateY: inputTranslateY.value }] }));
    const buttonStyle = useAnimatedStyle(() => ({ opacity: buttonOpacity.value }));
    const phoneIconStyle = useAnimatedStyle(() => ({ transform: [{ scale: phoneIconScale.value }], opacity: phoneIconOpacity.value }));
    const orbScale = useSharedValue(1);

    useEffect(() => {
        orbScale.value = withTiming(1.1, { duration: 5000 }, (isFinished) => { /* infinite pulse could be added here if needed recursively */ });
    }, [])

    const orbStyle = useAnimatedStyle(() => ({ transform: [{ scale: orbScale.value }] }))

    const handlePhoneChange = useCallback((text: string) => {
        const digitsOnly = text.replace(/\D/g, '');
        const truncated = digitsOnly.slice(0, 9);
        setPhone(truncated);
        setError(null);
    }, [setPhone]);

    const handleSubmit = async () => {
        if (!isValid || isLoading) return;
        triggerMedium();
        setError(null);

        try {
            await onNext();
            triggerSuccess();
        } catch (err: any) {
            triggerLight();
            setError(err?.message || 'Erreur lors de l\'envoi du code');
        }
    };

    const formatPhoneDisplay = (digits: string): string => {
        if (digits.length === 0) return '';
        const parts = [];
        if (digits.length > 0) parts.push(digits.slice(0, 3));
        if (digits.length > 3) parts.push(digits.slice(3, 5));
        if (digits.length > 5) parts.push(digits.slice(5, 7));
        if (digits.length > 7) parts.push(digits.slice(7, 9));
        return parts.join(' ');
    };

    return (
        <Animated.View style={[styles.container, { overflow: 'hidden' }]}>
            {/* Background Orb (Simulated with scaling/opacity) */}
            <Animated.View style={[styles.backgroundOrb, orbStyle]} pointerEvents="none" />

            {/* Header */}
            <Animated.View style={[titleStyle, styles.headerContainer]}>
                <View style={styles.badgeContainer}>
                    <Text style={{ fontSize: 12 }}>📞</Text>
                    <Text style={[typography.caption, styles.badgeText]}>Vérification requise</Text>
                </View>
                <Text style={[typography.h1, styles.title, { fontSize: 36, letterSpacing: -0.5 }]}>Mon numéro</Text>
                <Text style={[typography.body, styles.subtitle]}>Nous vous enverrons un code de vérification</Text>
            </Animated.View>

            {/* Card Content */}
            <Animated.View style={[styles.card, inputStyle]}>
                {/* Decorative corner */}
                <View style={styles.cardCornerDecoration} pointerEvents="none" />

                <View style={styles.progressContainer}>
                    {[...Array(9)].map((_, i) => (
                        <View key={i} style={[styles.progressDot, { width: i < phone.length ? 20 : 8, backgroundColor: i < phone.length ? colors.primary : colors.primaryLighter }]} />
                    ))}
                </View>

                <View style={styles.inputContainer}>
                    <View style={styles.prefixContainer}>
                        <Text style={styles.flag}>🇩🇿</Text>
                        <Text style={[typography.bodyMedium, styles.prefixText]}>+213</Text>
                    </View>

                    <View style={[styles.inputWrapper, { borderColor: isValid ? colors.primary : (phone.length > 0 && !isValid ? colors.danger : colors.primaryLighter), borderWidth: 2 }]}>
                        <TextInput
                            style={styles.input}
                            value={formatPhoneDisplay(phone)}
                            onChangeText={handlePhoneChange}
                            placeholder="5XX XX XX XX"
                            placeholderTextColor={colors.textSecondary}
                            keyboardType="numeric"
                            maxLength={12}
                            editable={!isLoading}
                            selectionColor={colors.primary}
                        />
                        <Animated.View style={[styles.phoneIcon, phoneIconStyle]}>
                            {isValid ? (
                                <View style={styles.validCheck}><Text style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}>✓</Text></View>
                            ) : phone.length > 0 ? (
                                <Text style={{ fontSize: 18 }}>📞</Text>
                            ) : (
                                <Text style={{ fontSize: 18, opacity: 0.5 }}>📞</Text>
                            )}
                        </Animated.View>
                    </View>
                </View>

                {phone.length > 0 && !isValid && (
                    <Text style={styles.errorText}>⚠️ Le numéro doit commencer par 5, 6 ou 7 et contenir 9 chiffres</Text>
                )}
            </Animated.View>

            {error && <Text style={[styles.errorText, { textAlign: 'center', marginTop: spacing.md }]}>{error}</Text>}

            <Animated.View style={[styles.buttonContainer, buttonStyle, { marginTop: spacing.xl }]}>
                <Pressable
                    onPress={handleSubmit}
                    disabled={!isValid || isLoading}
                    style={({ pressed }) => [
                        styles.button,
                        (!isValid || isLoading) && styles.buttonDisabled,
                        pressed && isValid && !isLoading && styles.buttonPressed,
                    ]}
                >
                    {isLoading ? <ActivityIndicator color={colors.white} size="small" /> : (
                        <Text style={[typography.bodyMedium, styles.buttonText]}>Recevoir le code →</Text>
                    )}
                </Pressable>
            </Animated.View>

            <View style={{ flex: 1 }} />

            <Animated.View style={[{ alignItems: 'center', marginBottom: spacing.md }, buttonStyle]}>
                <View style={styles.securityBadge}>
                    <Text style={{ fontSize: 14 }}>🛡</Text>
                    <Text style={[typography.caption, { color: colors.textSecondary }]}>Vos données sont protégées et chiffrées</Text>
                </View>
            </Animated.View>

            <Animated.Text style={[typography.caption, styles.legalNote, buttonStyle]}>
                En continuant, vous acceptez nos <Text style={styles.legalLink}>Conditions d'utilisation</Text> et notre <Text style={styles.legalLink}>Politique de confidentialité</Text>
            </Animated.Text>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge },
    backgroundOrb: { position: 'absolute', top: '10%', left: '-20%', width: 300, height: 300, borderRadius: 150, backgroundColor: colors.primary, opacity: 0.1, transform: [{ scale: 1.5 }] },
    headerContainer: { alignItems: 'center', marginBottom: spacing.xl, zIndex: 10 },
    badgeContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLighter, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full, gap: spacing.xs, marginBottom: spacing.md },
    badgeText: { color: colors.primary, fontWeight: '600' },
    title: { color: colors.textPrimary, marginBottom: spacing.xs },
    subtitle: { color: colors.textSecondary, marginBottom: spacing.xxs },
    card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, ...shadows.md, overflow: 'hidden', position: 'relative' },
    cardCornerDecoration: { position: 'absolute', top: -30, right: -30, width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primaryLighter, opacity: 0.5 },
    progressContainer: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs, marginBottom: spacing.xl },
    progressDot: { height: 4, borderRadius: 2 },
    inputContainer: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
    prefixContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLighter, borderRadius: radius.md, paddingHorizontal: spacing.sm, height: 60, gap: spacing.xs },
    flag: { fontSize: 18 },
    prefixText: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
    inputWrapper: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, height: 60, paddingHorizontal: spacing.md },
    input: { flex: 1, fontSize: 20, fontWeight: '600', color: colors.textPrimary, letterSpacing: 0.5 },
    phoneIcon: { marginLeft: spacing.xs },
    validCheck: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    errorText: { color: colors.danger, fontSize: 12, marginTop: spacing.xs, fontWeight: '500' },
    buttonContainer: { marginBottom: spacing.lg },
    button: { height: 60, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.md },
    buttonDisabled: { backgroundColor: colors.textSecondary, elevation: 0, opacity: 0.6 },
    buttonPressed: { transform: [{ scale: 0.97 }], opacity: 0.9, backgroundColor: colors.primaryDark },
    buttonText: { color: colors.white, fontSize: 18, fontWeight: 'bold' },
    securityBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLighter, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.full, gap: spacing.sm },
    legalNote: { color: colors.textSecondary, textAlign: 'center', lineHeight: 18, paddingBottom: spacing.xl },
    legalLink: { color: colors.primary, fontWeight: '600' },
});

export default PhoneStep;
