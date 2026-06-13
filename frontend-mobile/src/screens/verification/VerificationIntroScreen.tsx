import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, StatusBar } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { IdCard, ScanFace, CheckCircle2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';
import { spacing, shadows } from '../../constants/theme';
import { Typography, Button } from '../../components/index';
import { useHaptics } from '../../hooks/useHaptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type NavProp = NativeStackNavigationProp<any>;

// Theme overrides
const BG_COLOR = '#0A0A0A';
const CARD_BG = '#161616';
const PRIMARY_COLOR = '#22c55e';
const TEXT_PRIMARY = '#F8FAFC';
const TEXT_SECONDARY = '#94A3B8';

export const VerificationIntroScreen = () => {
    const navigation = useNavigation<NavProp>();
    const insets = useSafeAreaInsets();
    const [isLoading, setIsLoading] = useState(false);
    const setHasSkippedVerification = useAuthStore(state => state.setHasSkippedVerification);
    const { identityStatus, refreshVerificationStatus } = useUserStore();
    const { triggerLight, triggerMedium } = useHaptics();

    // Guard: if already verified/approved or pending with a complete dossier,
    // go back. A pending dossier missing the selfie resumes at the face step.
    useEffect(() => {
        refreshVerificationStatus().then(() => {
            const { identityStatus: status, nextStep } = useUserStore.getState();
            if (status === 'verified' || status === 'approved') {
                navigation.goBack();
            } else if (status === 'pending') {
                if (nextStep === 'face') {
                    navigation.replace('FaceCapture');
                } else if (nextStep !== 'id_card') {
                    navigation.goBack(); // complete dossier — waiting on admin
                }
                // nextStep === 'id_card': stay, the user restarts the ID scan
            }
        });
    }, []);

    const InfoCard: React.FC<{ title: string; subtitle: string; icon: React.ReactNode; delay: number }> = ({ title, subtitle, icon, delay }) => {
        const opacity = useSharedValue(0);
        const translateY = useSharedValue(20);

        useEffect(() => {
            const timer = setTimeout(() => {
                opacity.value = withTiming(1, { duration: 400 });
                translateY.value = withSpring(0, { damping: 15, stiffness: 100 });
            }, delay * 1000);
            return () => clearTimeout(timer);
        }, [delay]);

        const animatedStyle = useAnimatedStyle(() => ({
            opacity: opacity.value,
            transform: [{ translateY: translateY.value }],
        }));

        return (
            <Animated.View style={[styles.infoCard, { borderLeftColor: PRIMARY_COLOR, borderLeftWidth: 4 }, animatedStyle]}>
                <View style={styles.infoCardIconContainer}>
                    <View style={[styles.iconCircle, { backgroundColor: PRIMARY_COLOR + '15' }]}>
                        {icon}
                    </View>
                </View>
                <View style={styles.infoCardContent}>
                    <Typography variant="bodyBold" style={{ color: TEXT_PRIMARY, marginBottom: spacing.xs }}>{title}</Typography>
                    <Typography variant="body" style={{ color: TEXT_SECONDARY, lineHeight: 20 }}>{subtitle}</Typography>
                </View>
            </Animated.View>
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
        navigation.navigate('IDCardCapture');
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
        <View style={styles.safeArea}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            
            <ScrollView 
                showsVerticalScrollIndicator={false} 
                contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + 120 }]}
            >
                {/* Header */}
                <Animated.View style={[styles.header, headerStyle]}>
                    <View style={[styles.stepBadge, { backgroundColor: PRIMARY_COLOR, ...shadows.sm }]}>
                        <Typography variant="h3" style={{ color: '#0A0A0A' }}>5</Typography>
                    </View>
                    <Typography variant="h2" style={{ color: TEXT_PRIMARY, flex: 1 }}>Vérification d'identité</Typography>
                </Animated.View>

                {/* Subtitle Section */}
                <Animated.View style={[styles.sectionHeader, headerStyle]}>
                    <Typography variant="h3" style={{ color: TEXT_PRIMARY, marginBottom: spacing.sm }}>Détails à fournir</Typography>
                    <Typography variant="body" style={{ color: TEXT_SECONDARY, lineHeight: 22 }}>
                        Pour valider votre compte, nous avons besoin de deux éléments pour confirmer que vous êtes bien la personne sur votre pièce d'identité.
                    </Typography>
                </Animated.View>

                {/* Info Cards */}
                <View style={styles.cardsContainer}>
                    <InfoCard
                        title="Vérification de la carte d'identité"
                        subtitle="Veuillez avoir votre carte d'identité (CIN ou Permis de conduire) à portée de main, vous devrez la scanner recto et verso."
                        icon={<IdCard size={24} color={PRIMARY_COLOR} />}
                        delay={0.1}
                    />
                    <InfoCard
                        title="Vérification du visage"
                        subtitle="Il vous sera demandé de prendre une photo selfie de votre visage en direct en suivant les instructions fournies à l'écran."
                        icon={<ScanFace size={24} color={PRIMARY_COLOR} />}
                        delay={0.2}
                    />
                </View>

                {/* Consent Banner */}
                <Animated.View style={[styles.consentBanner, { backgroundColor: PRIMARY_COLOR + '10' }, headerStyle]}>
                    <CheckCircle2 size={20} color={PRIMARY_COLOR} />
                    <Typography variant="caption" style={{ color: PRIMARY_COLOR, flex: 1, lineHeight: 20, fontWeight: '600' }}>
                        En cliquant sur Accepter et continuer, vous consentez à nous fournir les données demandées de manière sécurisée.
                    </Typography>
                </Animated.View>
            </ScrollView>

            {/* Footer Actions */}
            <View style={[styles.actionsContainer, { paddingBottom: insets.bottom || 20 }]}>
                <Button
                    label="Accepter et continuer"
                    onPress={handleContinue}
                    loading={isLoading}
                    fullWidth
                    size="lg"
                    style={{ marginBottom: spacing.sm, backgroundColor: PRIMARY_COLOR }}
                    textStyle={{ color: '#0A0A0A', fontWeight: 'bold' }}
                />

                <Button
                    label="Passer pour l'instant"
                    variant="ghost"
                    onPress={handleSkip}
                    disabled={isLoading}
                    fullWidth
                    textStyle={{ color: TEXT_SECONDARY }}
                />
            </View>
        </View>
    );
};


const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: BG_COLOR,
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
        backgroundColor: CARD_BG,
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
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: PRIMARY_COLOR + '20',
    },
    actionsContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: spacing.xl,
        backgroundColor: BG_COLOR,
        borderTopWidth: 1,
        borderTopColor: CARD_BG,
    }
});
