import React, { useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Pressable,
    Dimensions,
} from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withRepeat,
    withTiming,
    Easing,
    cancelAnimation,
} from 'react-native-reanimated';
import { spacing, radius, shadows, typography, animation as animations } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { Typography, Button } from '../../../components/index';
import { useHaptics } from '../../../hooks/useHaptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface OnboardingStepProps {
    onNext: () => void;
}

const AnimatedOrb: React.FC<{
    size: number;
    startX: number;
    startY: number;
    duration: number;
}> = ({ size, startX, startY, duration }) => {
    const translateX = useSharedValue(startX);
    const translateY = useSharedValue(startY);
    const scale = useSharedValue(1);

    useEffect(() => {
        translateX.value = withRepeat(
            withTiming(startX + 80, { duration, easing: Easing.inOut(Easing.sin) }),
            -1,
            true
        );
        translateY.value = withRepeat(
            withTiming(startY + 60, { duration: duration * 1.2, easing: Easing.inOut(Easing.sin) }),
            -1,
            true
        );
        scale.value = withRepeat(
            withTiming(1.15, { duration: duration * 0.8, easing: Easing.inOut(Easing.sin) }),
            -1,
            true
        );
        return () => {
            cancelAnimation(translateX);
            cancelAnimation(translateY);
            cancelAnimation(scale);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const orbStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: translateX.value }, { translateY: translateY.value }, { scale: scale.value }] as any,
    }));

    const { colors } = useTheme();

    return (
        <Animated.View
            style={[
                styles.orb,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    backgroundColor: colors.primary + '20',
                    opacity: 0.4,
                },
                orbStyle,
            ]}
        />
    );
};

const StatPill: React.FC<{ value: string; label: string; delay: number }> = ({ value, label, delay }) => {
    const { colors } = useTheme();
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withSpring(1, { ...animations.springs.gentle });
            translateY.value = withSpring(0, { ...animations.springs.gentle });
        }, delay);
        return () => {
            clearTimeout(timer);
            cancelAnimation(opacity);
            cancelAnimation(translateY);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [delay]);

    const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: translateY.value }] }));

    return (
        <Animated.View style={[styles.statPill, { backgroundColor: colors.primaryLighter }, animatedStyle]}>
            <Typography variant="h4" style={{ color: colors.primary }}>{value}</Typography>
            <Typography variant="captionBold" style={{ color: colors.textSecondary }}>{label}</Typography>
        </Animated.View>
    );
};

const FeatureCard: React.FC<{ icon: string; title: string; delay: number }> = ({ icon, title, delay }) => {
    const { colors } = useTheme();
    const opacity = useSharedValue(0);
    const translateX = useSharedValue(30);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withSpring(1, { ...animations.springs.gentle });
            translateX.value = withSpring(0, { ...animations.springs.gentle });
        }, delay);
        return () => {
            clearTimeout(timer);
            cancelAnimation(opacity);
            cancelAnimation(translateX);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [delay]);

    const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: translateX.value }] }));

    return (
        <Animated.View style={[styles.featureCard, { ...shadows.medium, backgroundColor: colors.surface }, animatedStyle]}>
            <Typography style={styles.featureIcon}>{icon}</Typography>
            <Typography variant="bodyBold" style={{ color: colors.textPrimary }}>{title}</Typography>
        </Animated.View>
    );
};

const ShimmerButton: React.FC<{ onPress: () => void; label: string }> = ({ onPress, label }) => {
    const { colors } = useTheme();
    return (
        <Button
            label={label}
            onPress={onPress}
            variant="primary"
            fullWidth
            size="lg"
            style={{ borderRadius: radius.full, height: 60 }}
        />
    );
};

const OnboardingStep: React.FC<OnboardingStepProps> = ({ onNext }) => {
    const { colors } = useTheme();
    const { triggerMedium } = useHaptics();
    const logoScale = useSharedValue(0);
    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(30);
    const subtitleOpacity = useSharedValue(0);

    useEffect(() => {
        logoScale.value = withSpring(1, { stiffness: 350, damping: 15 });
        setTimeout(() => {
            titleOpacity.value = withSpring(1, { ...animations.springs.gentle });
            titleTranslateY.value = withSpring(0, { ...animations.springs.gentle });
        }, 200);
        setTimeout(() => { subtitleOpacity.value = withSpring(1, { ...animations.springs.gentle }); }, 400);
        return () => {
            cancelAnimation(logoScale);
            cancelAnimation(titleOpacity);
            cancelAnimation(titleTranslateY);
            cancelAnimation(subtitleOpacity);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: logoScale.value }] }));
    const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value, transform: [{ translateY: titleTranslateY.value }] }));
    const subtitleStyle = useAnimatedStyle(() => ({ opacity: subtitleOpacity.value }));

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <AnimatedOrb size={280} startX={-80} startY={60} duration={18000} />
                <AnimatedOrb size={200} startX={SCREEN_WIDTH - 120} startY={200} duration={15000} />
                <AnimatedOrb size={150} startX={40} startY={450} duration={20000} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <Animated.View style={[styles.logoContainer, logoStyle]}>
                    <View style={[styles.logoIcon, { backgroundColor: colors.primary + '20' }]}>
                        <Typography style={styles.logoEmoji}>🚗</Typography>
                    </View>
                    <Typography style={[styles.logoText, { color: colors.textPrimary }]}>
                        Roh<Typography style={{ color: colors.primary, fontSize: 32, fontWeight: '800' }}>Win</Typography>
                    </Typography>
                </Animated.View>

                <Animated.View style={titleStyle}>
                    <Typography variant="h1" style={{ textAlign: 'center', color: colors.textPrimary, marginBottom: spacing.lg }}>
                        Votre trajet,{'\n'}notre priorité
                    </Typography>
                </Animated.View>

                <Animated.View style={subtitleStyle}>
                    <Typography variant="body" style={{ textAlign: 'center', color: colors.textSecondary, marginBottom: spacing.xxxl }}>
                        Covoiturage simple, sûr, économique
                    </Typography>
                </Animated.View>

                <View style={styles.statsRow}>
                    <StatPill value="50K+" label="Voyageurs" delay={600} />
                    <StatPill value="48" label="Wilayas" delay={750} />
                    <StatPill value="4.9★" label="Note" delay={900} />
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.featuresContainer}>
                    <FeatureCard icon="🛡️" title="Sécurité maximale" delay={1000} />
                    <FeatureCard icon="⚡" title="Réservation instantanée" delay={1150} />
                    <FeatureCard icon="💳" title="Paiement flexible" delay={1300} />
                </ScrollView>

                <View style={styles.buttonContainer}>
                    <ShimmerButton onPress={() => { triggerMedium(); onNext(); }} label="Commencer l'aventure" />
                </View>
            </ScrollView>
        </View>
    );
};
const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { flexGrow: 1, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge, paddingBottom: spacing.xxl },
    orb: { position: 'absolute' },
    logoContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xxxl },
    logoIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    logoEmoji: { fontSize: 24 },
    logoText: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
    statsRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, marginBottom: spacing.xxxl },
    statPill: { borderRadius: radius.full, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, alignItems: 'center' },
    featuresContainer: { paddingHorizontal: spacing.xs, gap: spacing.lg, marginBottom: spacing.xxxl },
    featureCard: { width: 140, height: 140, borderRadius: radius.xl, padding: spacing.lg, alignItems: 'flex-start', justifyContent: 'space-between' },
    featureIcon: { fontSize: 32 },
    buttonContainer: { marginTop: 'auto' },
    button: { height: 56, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    buttonPressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
    shimmerContainer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
    shimmer: { width: '40%', height: '200%', transform: [{ rotate: '15deg' }], position: 'absolute', top: '-50%' },
});

export default OnboardingStep;
