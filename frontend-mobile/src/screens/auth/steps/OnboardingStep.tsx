import React, { useEffect } from 'react';
import {
    View,
    StyleSheet,
    Dimensions,
    Image,
    Platform,
    TouchableOpacity,
    Text,
} from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withDelay,
    Easing,
    cancelAnimation,
} from 'react-native-reanimated';
import { spacing, radius, shadows, animation as animations } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { Typography } from '../../../components/index';
import { useHaptics } from '../../../hooks/useHaptics';
import { Fonts } from '../../../constants/fonts';
import { Ionicons } from '@expo/vector-icons';

const { width: SW, height: SH } = Dimensions.get('window');

interface OnboardingStepProps {
    onNext: () => void;
}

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
    }, [delay]);

    const animatedStyle = useAnimatedStyle(() => ({ 
        opacity: opacity.value, 
        transform: [{ translateY: translateY.value }] 
    }));

    return (
        <Animated.View style={[styles.statPill, animatedStyle]}>
            <Typography variant="h3" style={{ color: colors.primary, fontFamily: Fonts.bold }}>{value}</Typography>
            <Typography variant="caption" style={{ color: colors.textSecondary }}>{label}</Typography>
        </Animated.View>
    );
};

const FeatureItem: React.FC<{ icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string; delay: number }> = ({ icon, title, subtitle, delay }) => {
    const { colors, isDark } = useTheme();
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
    }, [delay]);

    const animatedStyle = useAnimatedStyle(() => ({ 
        opacity: opacity.value, 
        transform: [{ translateX: translateX.value }] 
    }));

    return (
        <Animated.View style={[styles.featureItem, animatedStyle]}>
            <View style={[styles.iconWrapper, { backgroundColor: isDark ? 'rgba(46,139,74,0.15)' : colors.primaryLight }]}>
                <Ionicons name={icon} size={24} color={colors.primary} />
            </View>
            <View style={styles.featureTextContainer}>
                <Typography variant="bodyBold" style={{ color: colors.textPrimary, fontSize: 16 }}>{title}</Typography>
                <Typography variant="caption" style={{ color: colors.textSecondary }}>{subtitle}</Typography>
            </View>
        </Animated.View>
    );
};

const OnboardingStep: React.FC<OnboardingStepProps> = ({ onNext }) => {
    const { colors } = useTheme();
    const { triggerMedium } = useHaptics();
    
    const logoOpacity = useSharedValue(0);
    const logoTranslateY = useSharedValue(20);
    const contentOpacity = useSharedValue(0);

    useEffect(() => {
        logoOpacity.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });
        logoTranslateY.value = withSpring(0, { damping: 20, stiffness: 90 });
        contentOpacity.value = withDelay(400, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) }));
        return () => {
            cancelAnimation(logoOpacity);
            cancelAnimation(logoTranslateY);
            cancelAnimation(contentOpacity);
        };
    }, []);

    const logoStyle = useAnimatedStyle(() => ({ 
        opacity: logoOpacity.value,
        transform: [{ translateY: logoTranslateY.value }]
    }));
    
    const contentStyle = useAnimatedStyle(() => ({ 
        opacity: contentOpacity.value 
    }));

    return (
        <View style={styles.container}>
            {/* screen2.png as THE background — nothing else */}
            <Image
                source={require('../../../Image/screen2.png')}
                style={styles.bgImage}
                resizeMode="cover"
            />

            {/* Content on top */}
            <View style={styles.safeArea}>
                <Animated.View style={[styles.logoContainer, logoStyle]}>
                    <Image 
                        source={require('../../../../assets/brand/RohWinBghit_logo_white_text.png')} 
                        style={styles.logoImage}
                        resizeMode="contain"
                    />
                </Animated.View>

                <Animated.View style={[styles.contentContainer, contentStyle]}>
                    <View style={styles.headerText}>
                        <Typography variant="h1" style={{ 
                            color: '#FFFFFF', 
                            marginBottom: spacing.xs,
                            fontFamily: Fonts.bold,
                            fontSize: 34
                        }}>
                            Votre trajet,{'\n'}notre priorité.
                        </Typography>
                        <Typography variant="body" style={{ 
                            color: 'rgba(255,255,255,0.75)', 
                            fontFamily: Fonts.regular,
                            fontSize: 16,
                            lineHeight: 24
                        }}>
                            La solution de covoiturage simple, sûre et économique en Algérie.
                        </Typography>
                    </View>

                    <View style={styles.statsContainer}>
                        <StatPill value="69" label="Wilayas" delay={600} />
                        <View style={[styles.divider, { backgroundColor: 'rgba(255,255,255,0.15)' }]} />
                        <StatPill value="24/7" label="Assistance" delay={750} />
                        <View style={[styles.divider, { backgroundColor: 'rgba(255,255,255,0.15)' }]} />
                        <StatPill value="100%" label="Sécurisé" delay={900} />
                    </View>

                    <View style={styles.featuresList}>
                        <FeatureItem 
                            icon="shield-checkmark" 
                            title="Sécurité maximale" 
                            subtitle="Conducteurs vérifiés et trajets suivis"
                            delay={1000} 
                        />
                        <FeatureItem 
                            icon="flash" 
                            title="Réservation instantanée" 
                            subtitle="Trouvez un trajet en quelques secondes"
                            delay={1150} 
                        />
                        <FeatureItem 
                            icon="wallet" 
                            title="Paiement flexible" 
                            subtitle="Payez en espèces ou par carte"
                            delay={1300} 
                        />
                    </View>

                    <View style={styles.footer}>
                        <TouchableOpacity 
                            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
                            onPress={() => { triggerMedium(); onNext(); }}
                            activeOpacity={0.8}
                        >
                            <Typography style={styles.buttonText}>Se connecter / S'inscrire</Typography>
                            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" style={{ marginLeft: 8 }} />
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { 
        flex: 1,
    },
    bgImage: {
        ...StyleSheet.absoluteFillObject,
        width: SW,
        height: SH,
    },
    safeArea: {
        flex: 1,
        paddingHorizontal: spacing.xxl,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: spacing.xxl,
    },
    logoContainer: { 
        alignItems: 'flex-start',
        marginBottom: spacing.xxl,
    },
    logoImage: {
        width: 180,
        height: 50,
    },
    contentContainer: {
        flex: 1,
    },
    headerText: {
        marginBottom: spacing.xxxl,
    },
    statsContainer: { 
        flexDirection: 'row', 
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.huge,
        paddingHorizontal: spacing.sm,
    },
    statPill: { 
        alignItems: 'center',
        flex: 1,
    },
    divider: {
        width: 1,
        height: 30,
        opacity: 0.5,
    },
    featuresList: { 
        gap: spacing.xl, 
        marginBottom: spacing.xxxl,
        flex: 1,
    },
    featureItem: { 
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconWrapper: {
        width: 52,
        height: 52,
        borderRadius: radius.xl,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.lg,
    },
    featureTextContainer: {
        flex: 1,
    },
    footer: { 
        marginTop: 'auto',
    },
    primaryButton: {
        height: 56,
        borderRadius: radius.full,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.md,
    },
    buttonText: {
        color: '#FFFFFF',
        fontFamily: Fonts.bold,
        fontSize: 18,
    }
});

export default OnboardingStep;
