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
} from 'react-native-reanimated';
import { colors, shadows, sizes, radius, typography, spacing, animation as animations } from '../../../constants/theme';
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
    }, []);

    const orbStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: translateX.value }, { translateY: translateY.value }, { scale: scale.value }] as any,
    }));

    return (
        <Animated.View
            style={[
                styles.orb,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    backgroundColor: colors.primaryLighter,
                    opacity: 0.6,
                },
                orbStyle,
            ]}
        />
    );
};

const StatPill: React.FC<{ value: string; label: string; delay: number }> = ({ value, label, delay }) => {
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withSpring(1, animations.springs.gentle);
            translateY.value = withSpring(0, animations.springs.gentle);
        }, delay);
        return () => clearTimeout(timer);
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: translateY.value }] }));

    return (
        <Animated.View style={[styles.statPill, animatedStyle]}>
            <Text style={[typography.h4, { color: colors.primary }]}>{value}</Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>{label}</Text>
        </Animated.View>
    );
};

const FeatureCard: React.FC<{ icon: string; title: string; delay: number }> = ({ icon, title, delay }) => {
    const opacity = useSharedValue(0);
    const translateX = useSharedValue(30);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withSpring(1, animations.springs.gentle);
            translateX.value = withSpring(0, animations.springs.gentle);
        }, delay);
        return () => clearTimeout(timer);
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: translateX.value }] }));

    return (
        <Animated.View style={[styles.featureCard, getShadowStyle(), animatedStyle]}>
            <Text style={styles.featureIcon}>{icon}</Text>
            <Text style={[typography.bodyMedium, styles.featureTitle]}>{title}</Text>
        </Animated.View>
    );
};

const ShimmerButton: React.FC<{ onPress: () => void; label: string }> = ({ onPress, label }) => {
    const shimmerTranslate = useSharedValue(-SCREEN_WIDTH);

    useEffect(() => {
        shimmerTranslate.value = withRepeat(
            withTiming(SCREEN_WIDTH, { duration: 2000, easing: Easing.linear }),
            -1,
            false
        );
    }, []);

    const shimmerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shimmerTranslate.value }] }));

    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        >
            <View style={styles.shimmerContainer}>
                <Animated.View style={[styles.shimmer, shimmerStyle]} />
            </View>
            <Text style={[typography.bodyMedium, styles.buttonText]}>{label}</Text>
        </Pressable>
    );
};

const OnboardingStep: React.FC<OnboardingStepProps> = ({ onNext }) => {
    const { triggerMedium } = useHaptics();
    const logoScale = useSharedValue(0);
    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(30);
    const subtitleOpacity = useSharedValue(0);

    useEffect(() => {
        logoScale.value = withSpring(1, { stiffness: 350, damping: 15 });
        setTimeout(() => {
            titleOpacity.value = withSpring(1, animations.springs.gentle);
            titleTranslateY.value = withSpring(0, animations.springs.gentle);
        }, 200);
        setTimeout(() => { subtitleOpacity.value = withSpring(1, animations.springs.gentle); }, 400);
    }, []);

    const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: logoScale.value }] }));
    const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value, transform: [{ translateY: titleTranslateY.value }] }));
    const subtitleStyle = useAnimatedStyle(() => ({ opacity: subtitleOpacity.value }));

    return (
        <View style={styles.container}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <AnimatedOrb size={280} startX={-80} startY={60} duration={18000} />
                <AnimatedOrb size={200} startX={SCREEN_WIDTH - 120} startY={200} duration={15000} />
                <AnimatedOrb size={150} startX={40} startY={450} duration={20000} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <Animated.View style={[styles.logoContainer, logoStyle]}>
                    <View style={styles.logoIcon}><Text style={styles.logoEmoji}>🚗</Text></View>
                    <Text style={styles.logoText}>Roh<Text style={{ color: colors.primary }}>Win</Text></Text>
                </Animated.View>

                <Animated.Text style={[typography.h1, styles.title, titleStyle]}>
                    Votre trajet,{'\n'}notre priorité
                </Animated.Text>

                <Animated.Text style={[typography.body, styles.subtitle, subtitleStyle]}>
                    Covoiturage simple, sûr, économique
                </Animated.Text>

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

const getShadowStyle = () => ({ ...shadows.md, backgroundColor: colors.surface });

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scrollContent: { flexGrow: 1, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge + spacing.xl, paddingBottom: spacing.xxl },
    orb: { position: 'absolute' },
    logoContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xxxl },
    logoIcon: { width: 48, height: 48, borderRadius: radius.lg, backgroundColor: colors.primaryLighter, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    logoEmoji: { fontSize: 24 },
    logoText: { fontSize: 32, fontWeight: '800', color: colors.textPrimary, letterSpacing: -0.5 },
    title: { color: colors.textPrimary, textAlign: 'center', marginBottom: spacing.lg },
    subtitle: { color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xxxl },
    statsRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, marginBottom: spacing.xxxl },
    statPill: { backgroundColor: colors.primaryLighter, borderRadius: radius.full, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, alignItems: 'center' },
    featuresContainer: { paddingHorizontal: spacing.xs, gap: spacing.lg, marginBottom: spacing.xxxl },
    featureCard: { width: 140, height: 140, borderRadius: radius.xl, padding: spacing.lg, alignItems: 'flex-start', justifyContent: 'space-between' },
    featureIcon: { fontSize: 32 },
    featureTitle: { color: colors.textPrimary },
    buttonContainer: { marginTop: 'auto' },
    button: { height: sizes.buttonLg, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...shadows.md },
    buttonPressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
    shimmerContainer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
    shimmer: { width: '40%', height: '200%', backgroundColor: 'rgba(255,255,255,0.3)', transform: [{ rotate: '15deg' }], position: 'absolute', top: '-50%' },
    buttonText: { color: colors.white },
});

export default OnboardingStep;
