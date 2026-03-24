import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, StatusBar, Platform } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { IdCard, ScanFace, CheckCircle2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useVerificationV2 } from '../../hooks/useVerificationV2';
import { useAuthStore } from '../../store/authStore';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card } from '../../components/index';
import { useHaptics } from '../../hooks/useHaptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


type NavProp = NativeStackNavigationProp<any>;

const AnimatedCard = Animated.createAnimatedComponent(Card);

export const VerificationIntroScreen = () => {
    const navigation = useNavigation<NavProp>();
    const insets = useSafeAreaInsets();
    const { startVerification } = useVerificationV2();
    const [isLoading, setIsLoading] = useState(false);
    const setHasSkippedVerification = useAuthStore(state => state.setHasSkippedVerification);
    const { triggerLight, triggerMedium } = useHaptics();
    const { colors: C, isDark } = useTheme();

    const InfoCard: React.FC<{ title: string; subtitle: string; icon: React.ReactNode; delay: number }> = ({ title, subtitle, icon, delay }) => {
        const opacity = useSharedValue(0);
        const translateY = useSharedValue(20);

        useEffect(() => {
            const timer = setTimeout(() => {
                opacity.value = withTiming(1, { duration: 400 });
                translateY.value = withSpring(0, { damping: 15, stiffness: 100 });
            }, delay * 1000);
            return () => clearTimeout(timer);
        }, []);

        const animatedStyle = useAnimatedStyle(() => ({
            opacity: opacity.value,
            transform: [{ translateY: translateY.value }],
        }));

        return (
            <AnimatedCard style={[styles.infoCard, { borderLeftColor: C.primary, borderLeftWidth: 4 }, animatedStyle]}>
                <View style={styles.infoCardIconContainer}>
                    <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
                        {icon}
                    </View>
                </View>
                <View style={styles.infoCardContent}>
                    <Typography variant="bodyBold" style={{ color: C.textPrimary, marginBottom: spacing.xs }}>{title}</Typography>
                    <Typography variant="body" style={{ color: C.textSecondary, lineHeight: 20 }}>{subtitle}</Typography>
                </View>
            </AnimatedCard>
        );
    };

    const headerOpacity = useSharedValue(0);
    const headerTranslateY = useSharedValue(20);
    const buttonScale = useSharedValue(1);

    useEffect(() => {
        headerOpacity.value = withTiming(1, { duration: 400 });
        headerTranslateY.value = withSpring(0, { damping: 15, stiffness: 100 });
    }, []);

    const headerStyle = useAnimatedStyle(() => ({
        opacity: headerOpacity.value,
        transform: [{ translateY: headerTranslateY.value }],
    }));

    const handleContinue = async () => {
        triggerMedium();
        buttonScale.value = withSequence(withSpring(0.95), withSpring(1));
        setIsLoading(true);
        try {
            await startVerification();
            navigation.navigate('IDCardCapture');
        } catch (e: any) {
            if (e.message && (e.message.includes('already verified') || e.message.includes('déjà vérifié'))) {
                handleSkip(); // Bypass the UI seamlessly
            } else {
                import('react-native').then(({ Alert }) => {
                    Alert.alert("Erreur", e.message || "Impossible de démarrer la vérification");
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const user = useAuthStore(state => state.user);
    const handleSkip = () => {
        triggerLight();
        setHasSkippedVerification();
        if (user?.role === 'driver') {
            navigation.navigate('DriverMainTabs');
        } else {
            navigation.navigate('MainTabs');
        }
    };

    return (
        <View style={[styles.safeArea, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />
            
            <ScrollView 
                showsVerticalScrollIndicator={false} 
                contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + 120 }]}
            >
                {/* Header */}
                <Animated.View style={[styles.header, headerStyle]}>
                    <View style={[styles.stepBadge, { backgroundColor: C.primary, ...shadows.sm }]}>
                        <Typography variant="h3" style={{ color: '#FFF' }}>5</Typography>
                    </View>
                    <Typography variant="h2" style={{ color: C.textPrimary, flex: 1 }}>Vérification d'identité</Typography>
                </Animated.View>

                {/* Subtitle Section */}
                <Animated.View style={[styles.sectionHeader, headerStyle]}>
                    <Typography variant="h3" style={{ color: C.textPrimary, marginBottom: spacing.sm }}>Détails à fournir</Typography>
                    <Typography variant="body" style={{ color: C.textSecondary, lineHeight: 22 }}>
                        Pour valider votre compte, nous avons besoin de deux éléments pour confirmer que vous êtes bien la personne sur votre pièce d'identité.
                    </Typography>
                </Animated.View>

                {/* Info Cards */}
                <View style={styles.cardsContainer}>
                    <InfoCard
                        title="Vérification de la carte d'identité"
                        subtitle="Veuillez avoir votre carte d'identité (CIN ou Permis de conduire) à portée de main, vous devrez la scanner recto et verso."
                        icon={<IdCard size={24} color={C.primary} />}
                        delay={0.1}
                    />
                    <InfoCard
                        title="Vérification du visage"
                        subtitle="Il vous sera demandé de prendre une photo selfie de votre visage en direct en suivant les instructions fournies à l'écran."
                        icon={<ScanFace size={24} color={C.primary} />}
                        delay={0.2}
                    />
                </View>

                {/* Consent Banner */}
                <Animated.View style={[styles.consentBanner, { backgroundColor: C.primary + '15' }, headerStyle]}>
                    <CheckCircle2 size={20} color={C.primary} />
                    <Typography variant="caption" style={{ color: C.primary, flex: 1, lineHeight: 20, fontWeight: '600' }}>
                        En cliquant sur Accepter et continuer, vous consentez à nous fournir les données demandées de manière sécurisée.
                    </Typography>
                </Animated.View>
            </ScrollView>

            {/* Footer Actions */}
            <View style={[styles.actionsContainer, { backgroundColor: C.surface, borderTopColor: C.border, paddingBottom: insets.bottom + 20 }]}>
                <Button
                    label={isLoading ? "Chargement..." : "Accepter et continuer"}
                    onPress={handleContinue}
                    loading={isLoading}
                    fullWidth
                    size="lg"
                    style={{ marginBottom: spacing.sm }}
                />

                <Button
                    label="Passer pour l'instant"
                    variant="ghost"
                    onPress={handleSkip}
                    disabled={isLoading}
                    fullWidth
                />
            </View>
        </View>
    );
};


const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    container: {
        padding: spacing.xl,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 30,
        gap: spacing.md
    },
    stepBadge: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionHeader: {
        marginBottom: 30,
    },
    cardsContainer: {
        gap: spacing.lg,
        marginBottom: 30
    },
    infoCard: {
        flexDirection: 'row',
        padding: spacing.lg,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'transparent', // Card handles border
        ...shadows.sm,
    },
    infoCardIconContainer: {
        marginRight: spacing.md,
    },
    iconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    infoCardContent: {
        flex: 1
    },
    consentBanner: {
        flexDirection: 'row',
        borderRadius: 16,
        padding: spacing.lg,
        gap: spacing.sm,
        marginBottom: spacing.xl
    },
    actionsContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: spacing.xl,
        borderTopWidth: 1,
    }
});
