import React, { useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, Platform } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withDelay, withSequence } from 'react-native-reanimated';
import { XCircle, AlertCircle, RefreshCcw, Home, Info } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { colors, radius, typography, spacing, animation as animations } from '../../constants/theme';
import { useHaptics } from '../../hooks/useHaptics';

type NavProp = NativeStackNavigationProp<any>;

export const VerificationRejectedScreen = () => {
    const navigation = useNavigation<NavProp>();
    const route = useRoute<any>();
    const { triggerMedium } = useHaptics();
    const reason = route.params?.reason || "Les documents fournis sont illisibles ou ne correspondent pas aux critères requis.";

    // Animations
    const opacity = useSharedValue(0);
    const scale = useSharedValue(0.8);
    const contentOpacity = useSharedValue(0);
    const contentTranslateY = useSharedValue(30);
    const shake = useSharedValue(0);

    useEffect(() => {
        opacity.value = withTiming(1, { duration: 800 });
        scale.value = withSpring(1, animations.springs.gentle);

        contentOpacity.value = withDelay(400, withTiming(1, { duration: 600 }));
        contentTranslateY.value = withDelay(400, withSpring(0, animations.springs.gentle));

        // Shake animation for icon on start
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
            { scale: scale.value } as any,
            { translateX: shake.value } as any
        ]
    }));

    const animatedHeaderStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));

    const animatedContentStyle = useAnimatedStyle(() => ({
        opacity: contentOpacity.value,
        transform: [{ translateY: contentTranslateY.value }]
    }));

    const user = useAuthStore(state => state.user);

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" />

            <View style={styles.main}>
                <Animated.View style={[styles.header, animatedHeaderStyle]}>
                    <Animated.View style={[styles.iconWrapper, animatedIconStyle]}>
                        <XCircle size={48} color={colors.danger} />
                        <View style={styles.badgeWrapper}>
                            <AlertCircle size={20} color="#FFF" />
                        </View>
                    </Animated.View>
                </Animated.View>

                <Animated.View style={[styles.body, animatedContentStyle]}>
                    <Text style={[typography.h2, styles.title]}>Vérification échouée</Text>
 
                    <Text style={[typography.body, styles.description]}>
                        Malheureusement, nous n'avons pas pu valider votre identité avec les documents fournis.
                    </Text>

                    <View style={styles.statusCard}>
                        <View style={styles.reasonHeader}>
                            <Info size={18} color={colors.danger} />
                            <Text style={styles.reasonLabel}>Motif du refus :</Text>
                        </View>
                        <View style={styles.reasonRow}>
                            <Text style={styles.reasonText}>{reason}</Text>
                        </View>
                    </View>

                    <View style={styles.infoBox}>
                        <Text style={styles.infoText}>
                            Veuillez vous assurer que l'éclairage est bon et que les textes sur votre pièce d'identité sont parfaitement lisibles.
                        </Text>
                    </View>
                </Animated.View>
            </View>

            <View style={styles.footer}>
                <Button
                    title="Réessayer"
                    onPress={() => navigation.navigate('Verification', { screen: 'VerificationIntro' })}
                    variant="primary"
                    style={styles.actionBtn}
                    leftIcon={<RefreshCcw size={20} color="#FFF" />}
                />
                <Button
                    title="Retour à l'accueil"
                    onPress={() => {
                        if (user?.role === 'driver') {
                            navigation.navigate('DriverMainTabs');
                        } else {
                            navigation.navigate('MainTabs');
                        }
                    }}
                    variant="outline"
                    style={{ marginTop: 12, borderRadius: radius.xl, height: 56 }}
                    leftIcon={<Home size={20} color={colors.primary} />}
                />
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    main: { flex: 1, padding: spacing.xl, justifyContent: 'center', alignItems: 'center' },
    header: { marginBottom: spacing.xl, alignItems: 'center' },
    iconWrapper: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: colors.dangerLight,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.danger,
    },
    badgeWrapper: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        backgroundColor: colors.danger,
        padding: 8,
        borderRadius: 20,
        borderWidth: 3,
        borderColor: '#FFF',
    },
    body: { width: '100%', alignItems: 'center' },
    title: { textAlign: 'center', color: colors.textPrimary, marginBottom: 4 },
    titleSub: { textAlign: 'center', color: colors.textSecondary, fontSize: 18, marginBottom: spacing.lg },
    description: {
        textAlign: 'center',
        color: colors.textPrimary,
        lineHeight: 24,
        marginBottom: 8
    },
    descriptionFr: { textAlign: 'center', color: colors.textSecondary, marginBottom: spacing.xl },

    statusCard: {
        width: '100%',
        backgroundColor: colors.dangerBg,
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.danger,
        marginBottom: spacing.xl,
    },
    reasonHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 8,
    },
    reasonLabel: {
        fontWeight: 'bold',
        fontSize: 15,
        color: colors.danger,
    },
    reasonRow: {
        marginBottom: 12,
    },
    reasonText: {
        fontWeight: '600',
        fontSize: 15,
        color: colors.textPrimary,
        textAlign: 'left',
        lineHeight: 22,
    },
    infoBox: {
        paddingHorizontal: spacing.md,
        borderLeftWidth: 4,
        borderLeftColor: colors.warning,
        backgroundColor: colors.warningBg,
        paddingVertical: spacing.md,
        borderRadius: radius.sm,
    },
    infoText: {
        fontWeight: '500',
        color: colors.textPrimary,
        fontSize: 14,
        textAlign: 'left',
        lineHeight: 20,
    },
    footer: { padding: spacing.xl, paddingBottom: spacing.xxxl },
    actionBtn: { borderRadius: radius.xl, height: 56 },
});
