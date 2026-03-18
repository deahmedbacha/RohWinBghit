import React, { useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Pressable, ScrollView, StatusBar } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { IdCard, ScanFace, CheckCircle2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useVerificationV2 } from '../../hooks/useVerificationV2';
import { useAuthStore } from '../../store/authStore';
import { colors, shadows, radius, typography, spacing, animation as animations } from '../../constants/theme';
import { useHaptics } from '../../hooks/useHaptics';

type NavProp = NativeStackNavigationProp<any>;

const InfoCard: React.FC<{ title: string; subtitle: string; icon: React.ReactNode; delay: number }> = ({ title, subtitle, icon, delay }) => {
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 400 });
            translateY.value = withSpring(0, animations.springs.gentle);
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }],
    }));

    return (
        <Animated.View style={[styles.infoCard, animatedStyle]}>
            <View style={styles.infoCardIconContainer}>
                {icon}
            </View>
            <View style={styles.infoCardContent}>
                <Text style={[typography.bodyBold, styles.infoCardTitle]}>{title}</Text>
                <Text style={[typography.body, styles.infoCardSubtitle]}>{subtitle}</Text>
            </View>
        </Animated.View>
    );
};

export const VerificationIntroScreen = () => {
    const navigation = useNavigation<NavProp>();
    const { startVerification } = useVerificationV2();
    const [isLoading, setIsLoading] = React.useState(false);
    const setHasSkippedVerification = useAuthStore(state => state.setHasSkippedVerification);
    const { triggerLight, triggerMedium } = useHaptics();

    const headerOpacity = useSharedValue(0);
    const headerTranslateY = useSharedValue(20);
    const buttonScale = useSharedValue(1);

    useEffect(() => {
        headerOpacity.value = withTiming(1, { duration: 400 });
        headerTranslateY.value = withSpring(0, animations.springs.gentle);
    }, []);

    const headerStyle = useAnimatedStyle(() => ({
        opacity: headerOpacity.value,
        transform: [{ translateY: headerTranslateY.value }],
    }));

    const animatedButtonStyle = useAnimatedStyle(() => ({
        transform: [{ scale: buttonScale.value }],
    }));

    const handleContinue = async () => {
        triggerMedium();
        buttonScale.value = withSequence(withSpring(0.95), withSpring(1));
        setIsLoading(true);
        try {
            await startVerification();
            navigation.navigate('IDCardCapture');
        } catch (e) {
            // Error is handled in the hook
        } finally {
            setIsLoading(false);
        }
    };

    const user = useAuthStore(state => state.user);
    const handleSkip = () => {
        console.log('Skipping verification, role:', user?.role);
        triggerLight();
        setHasSkippedVerification();
        if (user?.role === 'driver') {
            console.log('Navigating to DriverMainTabs');
            navigation.navigate('DriverMainTabs');
        } else {
            console.log('Navigating to MainTabs');
            navigation.navigate('MainTabs');
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} translucent={false} />
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.container}>

                {/* Header */}
                <Animated.View style={[styles.header, headerStyle]}>
                    <View style={styles.stepBadge}>
                        <Text style={styles.stepBadgeText}>5</Text>
                    </View>
                    <Text style={[typography.h2, styles.title]}>Vérification d'identité</Text>
                </Animated.View>

                {/* Subtitle Section */}
                <Animated.View style={[styles.sectionHeader, headerStyle]}>
                    <Text style={[typography.h3, styles.sectionTitle]}>Détails à fournir</Text>
                    <Text style={[typography.body, styles.sectionSubtitle]}>
                        Pour valider votre compte, nous avons besoin de deux éléments pour confirmer que vous êtes bien la personne sur votre pièce d'identité.
                    </Text>
                </Animated.View>

                {/* Info Cards */}
                <View style={styles.cardsContainer}>
                    <InfoCard
                        title="Vérification de la carte d'identité"
                        subtitle="Veuillez avoir votre carte d'identité (CIN ou Permis de conduire) à portée de main, vous devrez la scanner recto et verso."
                        icon={<IdCard size={24} color={colors.primary} />}
                        delay={0.1}
                    />
                    <InfoCard
                        title="Vérification du visage"
                        subtitle="Il vous sera demandé de prendre une photo selfie de votre visage en direct en suivant les instructions fournies à l'écran."
                        icon={<ScanFace size={24} color={colors.primary} />}
                        delay={0.2}
                    />
                </View>

                {/* Consent Banner */}
                <Animated.View style={[styles.consentBanner, headerStyle]}>
                    <CheckCircle2 size={20} color={colors.primary} />
                    <Text style={[typography.captionMedium, styles.consentText]}>
                        En cliquant sur Accepter et continuer, vous consentez à nous fournir les données demandées de manière sécurisée.
                    </Text>
                </Animated.View>

            </ScrollView>

            {/* Footer Actions */}
            <View style={styles.actionsContainer}>
                <Animated.View style={animatedButtonStyle}>
                    <Pressable
                        onPress={handleContinue}
                        disabled={isLoading}
                        style={({ pressed }) => [
                            styles.primaryButton,
                            pressed && styles.primaryButtonPressed,
                            isLoading && { opacity: 0.7 }
                        ]}
                    >
                        <Text style={[typography.bodyBold, styles.primaryButtonText]}>
                            {isLoading ? "Chargement..." : "Accepter et continuer"}
                        </Text>
                    </Pressable>
                </Animated.View>

                <Pressable
                    onPress={handleSkip}
                    disabled={isLoading}
                    style={({ pressed }) => [
                        styles.secondaryButton,
                        pressed && { opacity: 0.7 }
                    ]}
                >
                    <Text style={[typography.bodyMedium, styles.secondaryButtonText]}>Passer pour l'instant</Text>
                </Pressable>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background
    },
    container: {
        padding: spacing.xl,
        paddingTop: spacing.huge + spacing.xl,
        paddingBottom: spacing.xxxl
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.xxxl,
        gap: spacing.md
    },
    stepBadge: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm
    },
    stepBadgeText: {
        color: colors.white,
        fontSize: 20,
        fontWeight: 'bold'
    },
    title: {
        color: colors.textPrimary,
        flex: 1
    },
    sectionHeader: {
        marginBottom: spacing.xxl,
    },
    sectionTitle: {
        color: colors.textPrimary,
        marginBottom: spacing.sm
    },
    sectionSubtitle: {
        color: colors.textSecondary,
        lineHeight: 22
    },
    cardsContainer: {
        gap: spacing.lg,
        marginBottom: spacing.xxl
    },
    infoCard: {
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: colors.borderLight,
        ...shadows.md,
        borderLeftWidth: 4,
        borderLeftColor: colors.primary,
    },
    infoCardIconContainer: {
        marginRight: spacing.md,
        marginTop: spacing.xs
    },
    infoCardContent: {
        flex: 1
    },
    infoCardTitle: {
        color: colors.textPrimary,
        marginBottom: spacing.xs
    },
    infoCardSubtitle: {
        color: colors.textSecondary,
        lineHeight: 20
    },
    consentBanner: {
        flexDirection: 'row',
        backgroundColor: colors.primaryLighter,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.sm,
        marginBottom: spacing.xl
    },
    consentText: {
        color: colors.primaryDark,
        flex: 1,
        lineHeight: 20
    },
    actionsContainer: {
        padding: spacing.xl,
        paddingBottom: spacing.xxxl,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderColor: colors.borderLight,
        gap: spacing.md
    },
    primaryButton: {
        height: 56,
        backgroundColor: colors.primary,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.md
    },
    primaryButtonPressed: {
        backgroundColor: colors.primaryDark
    },
    primaryButtonText: {
        color: colors.white,
        fontSize: 16
    },
    secondaryButton: {
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
    },
    secondaryButtonText: {
        color: colors.textSecondary,
        fontSize: 16
    }
});
