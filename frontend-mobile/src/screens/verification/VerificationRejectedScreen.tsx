import React, { useEffect, useState } from 'react';
import { View, StyleSheet, StatusBar, Platform, Alert } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withDelay, withSequence } from 'react-native-reanimated';
import { XCircle, AlertCircle, Info } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card } from '../../components/index';
import { useHaptics } from '../../hooks/useHaptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import http from '../../services/http';

type NavProp = NativeStackNavigationProp<any>;

export const VerificationRejectedScreen = () => {
    const navigation = useNavigation<NavProp>();
    const insets = useSafeAreaInsets();
    const route = useRoute<any>();
    const { triggerMedium } = useHaptics();
    const { colors: C, isDark } = useTheme();
    const reason = route.params?.reason || "Les documents fournis sont illisibles ou ne correspondent pas aux critères requis.";

    // Animations
    const opacity = useSharedValue(0);
    const scale = useSharedValue(0.8);
    const contentOpacity = useSharedValue(0);
    const contentTranslateY = useSharedValue(30);
    const shake = useSharedValue(0);

    useEffect(() => {
        opacity.value = withTiming(1, { duration: 800 });
        scale.value = withSpring(1, { damping: 12 });

        contentOpacity.value = withDelay(400, withTiming(1, { duration: 600 }));
        contentTranslateY.value = withDelay(400, withSpring(0, { damping: 12 }));

        shake.value = withDelay(600, withSequence(
            withTiming(-10, { duration: 50 }),
            withTiming(10, { duration: 50 }),
            withTiming(-10, { duration: 50 }),
            withTiming(10, { duration: 50 }),
            withTiming(0, { duration: 50 })
        ));

        triggerMedium();
    }, []);

    const animatedIconStyle = useAnimatedStyle(() => ({
        transform: [
            { scale: scale.value },
            { translateX: shake.value }
        ] as any
    }));

    const animatedHeaderStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));

    const animatedContentStyle = useAnimatedStyle(() => ({
        opacity: contentOpacity.value,
        transform: [{ translateY: contentTranslateY.value }]
    }));

    const user = useAuthStore(state => state.user);
    const { refreshVerificationStatus } = useUserStore();
    const [isResetting, setIsResetting] = useState(false);

    const handleRetry = async () => {
        setIsResetting(true);
        try {
            await http.post('/verification/reset');
            await refreshVerificationStatus();
            navigation.navigate('Verification', { screen: 'VerificationIntro' });
        } catch (e: any) {
            console.error('Reset error:', e);
            Alert.alert('Erreur', 'Impossible de réinitialiser la vérification. Réessayez.');
        } finally {
            setIsResetting(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />

            <View style={styles.main}>
                <Animated.View style={[styles.header, animatedHeaderStyle]}>
                    <Animated.View style={[styles.iconWrapper, { backgroundColor: C.danger + '15', borderColor: C.danger + '30' }, animatedIconStyle]}>
                        <XCircle size={48} color={C.danger} />
                        <View style={[styles.badgeWrapper, { backgroundColor: C.danger, borderColor: C.background }]}>
                            <AlertCircle size={20} color="#FFF" />
                        </View>
                    </Animated.View>
                </Animated.View>

                <Animated.View style={[styles.body, animatedContentStyle]}>
                    <Typography variant="h2" style={{ textAlign: 'center', color: C.textPrimary, marginBottom: 8 }}>
                        Vérification échouée
                    </Typography>
 
                    <Typography variant="body" style={{ textAlign: 'center', color: C.textSecondary, lineHeight: 24, marginBottom: 30 }}>
                        Malheureusement, nous n'avons pas pu valider votre identité avec les documents fournis.
                    </Typography>

                    <Card style={[styles.statusCard, { backgroundColor: C.danger + '05', borderColor: C.danger + '30', borderWidth: 1 }]}>
                        <View style={styles.reasonHeader}>
                            <Info size={18} color={C.danger} />
                            <Typography variant="bodyBold" style={{ color: C.danger }}>Motif du refus :</Typography>
                        </View>
                        <Typography variant="body" style={{ color: C.textPrimary, lineHeight: 22 }}>
                            {reason}
                        </Typography>
                    </Card>

                    <View style={[styles.infoBox, { backgroundColor: C.warning + '10', borderLeftColor: C.warning, borderLeftWidth: 4 }]}>
                        <Typography variant="caption" style={{ color: C.textPrimary, lineHeight: 20, fontWeight: '600' }}>
                            Veuillez vous assurer que l'éclairage est bon et que les textes sur votre pièce d'identité sont parfaitement lisibles.
                        </Typography>
                    </View>
                </Animated.View>
            </View>

            <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
                <Button
                    label={isResetting ? "Réinitialisation..." : "Réessayer"}
                    onPress={handleRetry}
                    loading={isResetting}
                    fullWidth
                    size="lg"
                    style={{ marginBottom: spacing.sm }}
                />
                <Button
                    label="Retour à l'accueil"
                    onPress={() => {
                        if (user?.role === 'driver') {
                            navigation.navigate('DriverMainTabs');
                        } else {
                            navigation.navigate('MainTabs');
                        }
                    }}
                    variant="ghost"
                    fullWidth
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    main: { flex: 1, padding: spacing.xl, justifyContent: 'center', alignItems: 'center' },
    header: { marginBottom: 40, alignItems: 'center' },
    iconWrapper: {
        width: 120,
        height: 120,
        borderRadius: 60,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
    },
    badgeWrapper: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        padding: 8,
        borderRadius: 20,
        borderWidth: 3,
    },
    body: { width: '100%', alignItems: 'center' },
    statusCard: {
        width: '100%',
        padding: spacing.lg,
        borderRadius: 24,
        marginBottom: 30,
        ...shadows.sm,
    },
    reasonHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
        gap: 8,
    },
    infoBox: {
        padding: spacing.lg,
        borderRadius: 16,
    },
    footer: { padding: spacing.xl },
});
