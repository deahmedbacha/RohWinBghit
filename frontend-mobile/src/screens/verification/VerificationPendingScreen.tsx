import React, { useEffect } from 'react';
import { View, StyleSheet, StatusBar, Platform } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withDelay } from 'react-native-reanimated';
import { Clock, ShieldCheck, CheckCircle2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuthStore } from '../../store/authStore';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card } from '../../components/index';
import { useHaptics } from '../../hooks/useHaptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import http from '../../services/http';

type NavProp = NativeStackNavigationProp<any>;

export const VerificationPendingScreen = () => {
    const navigation = useNavigation<NavProp>();
    const insets = useSafeAreaInsets();
    const { triggerSuccess } = useHaptics();
    const { colors: C, isDark } = useTheme();

    // Theme overrides
    const BG_COLOR = '#0A0A0A';
    const PRIMARY_COLOR = '#22c55e';
    const TEXT_PRIMARY = '#F8FAFC';
    const TEXT_SECONDARY = '#94A3B8';
    const SUCCESS_COLOR = '#10B981';
    const WARNING_COLOR = '#F59E0B';
    const SURFACE_COLOR = '#161616';

    const opacity = useSharedValue(0);
    const scale = useSharedValue(0.8);
    const contentOpacity = useSharedValue(0);
    const contentTranslateY = useSharedValue(30);

    useEffect(() => {
        opacity.value = withTiming(1, { duration: 800 });
        scale.value = withSpring(1, { damping: 12 });

        contentOpacity.value = withDelay(400, withTiming(1, { duration: 600 }));
        contentTranslateY.value = withDelay(400, withSpring(0, { damping: 12 }));

        triggerSuccess();
        
        let active = true;
        const checkStatus = async () => {
            if (!active) return;
            try {
                const res = await http.get('/verification/status');
                const data = res.data?.data;
                if (data?.identityStatus === 'rejected') {
                    navigation.navigate('VerificationRejected', { reason: data.rejectionReason });
                    return; // Stop polling
                }
            } catch (err) {
                console.error('Error checking verification status:', err);
            }
            if (active) setTimeout(checkStatus, 5000);
        };
        
        setTimeout(checkStatus, 3000);
        
        return () => { active = false; };
    }, [navigation]);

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
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />

            <View style={styles.main}>
                <Animated.View style={[styles.header, animatedHeaderStyle]}>
                    <View style={[styles.iconWrapper, { backgroundColor: C.primary + '15', borderColor: C.primary + '30' }]}>
                        <Clock size={48} color={C.primary} />
                        <View style={[styles.badgeWrapper, { backgroundColor: C.primary, borderColor: C.background }]}>
                            <ShieldCheck size={20} color="#FFF" />
                        </View>
                    </View>
                </Animated.View>

                <Animated.View style={[styles.body, animatedContentStyle]}>
                     <Typography variant="h2" style={{ textAlign: 'center', color: C.textPrimary, marginBottom: 8 }}>
                         Vérification en cours
                     </Typography>
 
                     <Typography variant="body" style={{ textAlign: 'center', color: C.textSecondary, lineHeight: 24, marginBottom: 30 }}>
                         Notre équipe examine actuellement vos documents et votre selfie. Le délai habituel de traitement est de 2 à 24 heures.
                     </Typography>

                    <Card style={styles.statusCard}>
                        <StatusRow icon={<CheckCircle2 size={20} color={C.success} />} label="Documents reçus" />
                        <StatusRow icon={<CheckCircle2 size={20} color={C.success} />} label="Selfie capturé" />
                        <StatusRow icon={<Clock size={20} color={C.warning} />} label="En attente de validation finale" active />
                    </Card>

                    <View style={[styles.infoBox, { backgroundColor: C.primary + '10', borderLeftColor: C.primary, borderLeftWidth: 4 }]}>
                        <Typography variant="caption" style={{ color: C.textPrimary, lineHeight: 20, fontWeight: '600' }}>
                            Vous recevrez une notification dès que votre compte sera activé. Vous pouvez utiliser l'application partiellement en attendant.
                        </Typography>
                    </View>
                </Animated.View>
            </View>

            <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
                <Button
                    label="Retour à l'accueil"
                    onPress={() => {
                        if (user?.role === 'driver') {
                            navigation.navigate('DriverMainTabs');
                        } else {
                            navigation.navigate('MainTabs');
                        }
                    }}
                    fullWidth
                    size="lg"
                />
            </View>
        </View>
    );
};

const StatusRow = ({ icon, label, active }: { icon: any, label: string, active?: boolean }) => {
    const { colors: C } = useTheme();
    return (
        <View style={styles.statusRow}>
            {icon}
            <Typography variant="bodyBold" style={{ marginLeft: 12, color: active ? C.warning : C.textPrimary }}>
                {label}
            </Typography>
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
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    infoBox: {
        padding: spacing.lg,
        borderRadius: 16,
    },
    footer: { padding: spacing.xl },
});
