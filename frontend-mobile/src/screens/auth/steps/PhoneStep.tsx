import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { Check, Phone, Shield } from 'lucide-react-native';
import { spacing, radius, shadows, animation as animations } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { Typography, Input, Button } from '../../../components/index';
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
    const { colors } = useTheme();
    const { triggerMedium, triggerSuccess, triggerLight } = useHaptics();
    const [isValid, setIsValid] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const styles = useMemo(() => getStyles(colors, spacing, radius), [colors]);

    // Animated values (React Native's built-in — pas de frozen object)
    const titleOpacity = useRef(new Animated.Value(0)).current;
    const titleTranslateY = useRef(new Animated.Value(20)).current;
    const inputOpacity = useRef(new Animated.Value(0)).current;
    const inputTranslateY = useRef(new Animated.Value(30)).current;
    const buttonOpacity = useRef(new Animated.Value(0)).current;
    const phoneIconScale = useRef(new Animated.Value(0.8)).current;
    const phoneIconOpacity = useRef(new Animated.Value(0.5)).current;
    const orbScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        const valid = phone.length === 9 && ALGERIAN_PHONE_REGEX.test(phone);
        setIsValid(valid);

        if (phone.length > 0) {
            Animated.parallel([
                Animated.spring(phoneIconScale, {
                    toValue: valid ? 1 : 0.8,
                    useNativeDriver: true,
                    tension: 40,
                    friction: 7,
                }),
                Animated.timing(phoneIconOpacity, {
                    toValue: valid ? 1 : 0.5,
                    duration: 150,
                    useNativeDriver: true,
                }),
            ]).start();
        }
    }, [phone]);

    useEffect(() => {
        // Séquence d'animation d'entrée
        Animated.spring(titleOpacity, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }).start();
        Animated.spring(titleTranslateY, { toValue: 0, useNativeDriver: true, tension: 40, friction: 7 }).start();

        const t1 = setTimeout(() => {
            Animated.spring(inputOpacity, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }).start();
            Animated.spring(inputTranslateY, { toValue: 0, useNativeDriver: true, tension: 40, friction: 7 }).start();
        }, 150);

        const t2 = setTimeout(() => {
            Animated.spring(buttonOpacity, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }).start();
        }, 300);

        // Orbe de fond
        Animated.timing(orbScale, {
            toValue: 1.1,
            duration: 5000,
            useNativeDriver: true,
            easing: Easing.inOut(Easing.quad),
        }).start();

        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, []);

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
        <Animated.View style={[styles.container, { backgroundColor: colors.background, overflow: 'hidden' }]}>
            <Animated.View
                style={[styles.backgroundOrb, { backgroundColor: colors.primary + '15', transform: [{ scale: orbScale }] }]}
                pointerEvents="none"
            />

            <Animated.View style={[styles.headerContainer, { opacity: titleOpacity, transform: [{ translateY: titleTranslateY }] }]}>
                <View style={[styles.badgeContainer, { backgroundColor: colors.primary + '15' }]}>
                    <Phone size={12} color={colors.primary} />
                    <Typography variant="caption" style={[styles.badgeText, { color: colors.primary }]}>Vérification requise</Typography>
                </View>
                <Typography variant="h1" style={[styles.title, { color: colors.textPrimary, fontSize: 36, letterSpacing: -0.5 }]}>Mon numéro</Typography>
                <Typography variant="body" style={[styles.subtitle, { color: colors.textSecondary }]}>Nous vous enverrons un code de vérification</Typography>
            </Animated.View>

            <Animated.View style={[styles.card, { backgroundColor: colors.surface, ...shadows.md, opacity: inputOpacity, transform: [{ translateY: inputTranslateY }] }]}>
                <View style={[styles.cardCornerDecoration, { backgroundColor: colors.primary + '10' }]} pointerEvents="none" />

                <Input
                    label="Numéro de téléphone"
                    value={formatPhoneDisplay(phone)}
                    onChangeText={handlePhoneChange}
                    placeholder="5XX XX XX XX"
                    keyboardType="numeric"
                    state={phone.length > 0 && !isValid ? 'error' : 'default'}
                    hint={phone.length > 0 && !isValid ? "Le numéro doit commencer par 5, 6 ou 7" : undefined}
                    leftIcon={
                        <View style={styles.prefixWrapper}>
                            <Typography style={[styles.flag, { color: colors.textSecondary }]}>DZ</Typography>
                            <Typography variant="bodyMedium" style={{ fontWeight: '700', color: colors.textPrimary }}>+213</Typography>
                        </View>
                    }
                    rightIcon={
                        isValid ? (
                            <View style={[styles.validCheck, { backgroundColor: colors.success }]}>
                                <Check size={14} color={colors.white} strokeWidth={3} />
                            </View>
                        ) : undefined
                    }
                    style={{ backgroundColor: colors.background }}
                />
            </Animated.View>

            {error && <Typography style={[styles.errorText, { color: colors.danger, textAlign: 'center', marginTop: spacing.md }]}>{error}</Typography>}

            <Animated.View style={[styles.buttonContainer, { opacity: buttonOpacity, marginTop: spacing.xl }]}>
                <Button
                    label="Recevoir le code"
                    onPress={handleSubmit}
                    loading={isLoading}
                    disabled={!isValid}
                    variant="primary"
                    fullWidth
                    style={{ height: 60, borderRadius: radius.full }}
                />
            </Animated.View>

            <View style={{ flex: 1 }} />

            <Animated.View style={[{ alignItems: 'center', marginBottom: spacing.md }, { opacity: buttonOpacity }]}>
                <View style={[styles.securityBadge, { backgroundColor: colors.borderLight }]}>
                    <Shield size={14} color={colors.textSecondary} />
                    <Typography variant="caption" style={{ color: colors.textSecondary }}>Vos données sont protégées et chiffrées</Typography>
                </View>
            </Animated.View>

            <Animated.View style={[styles.legalNoteContainer, { opacity: buttonOpacity }]}>
                <Typography variant="caption" style={[styles.legalNote, { color: colors.textSecondary }]}>
                    En continuant, vous acceptez nos{' '}
                    <Typography style={[styles.legalLink, { color: colors.primary }]}>Conditions d'utilisation</Typography>
                    {' '}et notre{' '}
                    <Typography style={[styles.legalLink, { color: colors.primary }]}>Politique de confidentialité</Typography>
                </Typography>
            </Animated.View>
        </Animated.View>
    );
};

const getStyles = (colors: any, spacing: any, radius: any) => StyleSheet.create({
    container: { flex: 1, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge },
    backgroundOrb: { position: 'absolute', top: '10%', left: '-20%', width: 300, height: 300, borderRadius: 150 },
    headerContainer: { alignItems: 'center', marginBottom: spacing.xl, zIndex: 10 },
    badgeContainer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full, gap: spacing.xs, marginBottom: spacing.md },
    badgeText: { fontWeight: '600' },
    title: { marginBottom: spacing.xs },
    subtitle: { marginBottom: spacing.xxs },
    card: { borderRadius: radius.xl, padding: spacing.xl, overflow: 'hidden', position: 'relative' },
    cardCornerDecoration: { position: 'absolute', top: -30, right: -30, width: 80, height: 80, borderRadius: 40 },
    prefixWrapper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingRight: spacing.sm, borderRightWidth: 1, borderRightColor: colors.borderLight, marginRight: spacing.sm },
    flag: { fontSize: 14, fontWeight: '700' },
    validCheck: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    errorText: { fontSize: 12, marginTop: spacing.xs, fontWeight: '500' },
    buttonContainer: { marginBottom: spacing.lg },
    securityBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.full, gap: spacing.sm },
    legalNoteContainer: { paddingBottom: spacing.xl },
    legalNote: { textAlign: 'center', lineHeight: 18 },
    legalLink: { fontWeight: '600' },
});

export default PhoneStep;
