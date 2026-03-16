import React, { useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, Platform } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withDelay } from 'react-native-reanimated';
import { Clock, ShieldCheck, CheckCircle2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { colors, radius, typography, spacing, animation as animations } from '../../constants/theme';
import { useHaptics } from '../../hooks/useHaptics';

type NavProp = NativeStackNavigationProp<any>;

export const VerificationPendingScreen = () => {
    const navigation = useNavigation<NavProp>();
    const { triggerSuccess } = useHaptics();

    // Animations
    const opacity = useSharedValue(0);
    const scale = useSharedValue(0.8);
    const contentOpacity = useSharedValue(0);
    const contentTranslateY = useSharedValue(30);

    useEffect(() => {
        opacity.value = withTiming(1, { duration: 800 });
        scale.value = withSpring(1, animations.springs.gentle);

        contentOpacity.value = withDelay(400, withTiming(1, { duration: 600 }));
        contentTranslateY.value = withDelay(400, withSpring(0, animations.springs.gentle));

        triggerSuccess();
    }, []);

    const animatedHeaderStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ scale: scale.value }]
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
                    <View style={styles.iconWrapper}>
                        <Clock size={48} color={colors.primary} />
                        <Animated.View style={styles.badgeWrapper}>
                            <ShieldCheck size={20} color="#FFF" />
                        </Animated.View>
                    </View>
                </Animated.View>

                <Animated.View style={[styles.body, animatedContentStyle]}>
                     <Text style={[typography.h2, styles.title]}>Vérification en cours</Text>
 
                     <Text style={[typography.body, styles.description]}>
                         Notre équipe examine actuellement vos documents et votre selfie. Le délai habituel de traitement est de 2 à 24 heures.
                     </Text>

                    <View style={styles.statusCard}>
                        <View style={styles.statusRow}>
                            <CheckCircle2 size={20} color={colors.primary} />
                            <Text style={styles.statusLabel}>Documents reçus</Text>
                        </View>
                        <View style={styles.statusRow}>
                            <CheckCircle2 size={20} color={colors.primary} />
                            <Text style={styles.statusLabel}>Selfie capturé</Text>
                        </View>
                        <View style={styles.statusRow}>
                            <Clock size={20} color={colors.warning} />
                            <Text style={[styles.statusLabel, { color: colors.warning }]}>En attente de validation finale</Text>
                        </View>
                    </View>

                    <View style={styles.infoBox}>
                        <Text style={styles.infoText}>
                            Vous recevrez une notification dès que votre compte sera activé. Vous pouvez utiliser l'application partiellement en attendant.
                        </Text>
                    </View>
                </Animated.View>
            </View>

            <View style={styles.footer}>
                <Button
                    title="Retour à l'accueil"
                    onPress={() => {
                        if (user?.role === 'driver') {
                            navigation.navigate('DriverMainTabs');
                        } else {
                            navigation.navigate('MainTabs');
                        }
                    }}
                    variant="primary"
                    style={styles.actionBtn}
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
        backgroundColor: colors.primaryDim,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.primaryBorder,
    },
    badgeWrapper: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        backgroundColor: colors.primary,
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
        backgroundColor: colors.offWhite,
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.xl,
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 12,
    },
    statusLabel: {
        fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
        fontWeight: '600',
        fontSize: 15,
        color: colors.textPrimary,
    },
    infoBox: {
        paddingHorizontal: spacing.md,
        borderLeftWidth: 4,
        borderLeftColor: colors.primary,
        backgroundColor: colors.primaryLighter,
        paddingVertical: spacing.md,
        borderRadius: radius.sm,
    },
    infoText: {
        fontWeight: '500',
        color: colors.textPrimary,
        fontSize: 14,
        textAlign: 'left',
    },
    footer: { padding: spacing.xl, paddingBottom: spacing.xxxl },
    actionBtn: { borderRadius: radius.xl, height: 56 },
});
