import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    Animated,
    Dimensions,
    Platform,
    Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { ArrowLeft } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    CheckCircle2,
    CreditCard,
    Banknote,
    Smartphone,
    ArrowRight,
    MapPin,
    MessageSquare,
    Ticket,
    ChevronRight,
    Lock
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors as AppColors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useTheme } from '../../context/ThemeContext';

import { Button } from '../../components/common/Button';
import { Container } from '../../components/common/Container';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { bookingsApi } from '../../services/api';

const { width } = Dimensions.get('window');

const BookingScreen = () => {
    const { colors, isDark } = useTheme();
    const route = useRoute();
    const navigation = useNavigation<any>();

    const { trip, seats = 1 } = route.params as any || {};
    const [step, setStep] = useState(1);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [bookingId, setBookingId] = useState<string | null>(null);
    const queryClient = useQueryClient();

    const slideAnim = useRef(new Animated.Value(0)).current;
    const progressAnim = useRef(new Animated.Value(0.33)).current;
    const successScale = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.spring(progressAnim, {
            toValue: step / 3,
            useNativeDriver: false,
        }).start();

        Animated.spring(slideAnim, {
            toValue: -(step - 1) * width,
            useNativeDriver: Platform.OS !== 'web',
            tension: 50,
            friction: 10,
        }).start();

        if (step === 3) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Animated.spring(successScale, {
                toValue: 1,
                tension: 50,
                friction: 5,
                useNativeDriver: Platform.OS !== 'web',
            }).start();
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, {
                        toValue: 1,
                        duration: 2000,
                        useNativeDriver: Platform.OS !== 'web',
                    }),
                    Animated.timing(pulseAnim, {
                        toValue: 0,
                        duration: 0,
                        useNativeDriver: Platform.OS !== 'web',
                    })
                ])
            ).start();
        }
    }, [step]);

    const createBookingMutation = useMutation({
        mutationFn: bookingsApi.create,
        onSuccess: (data) => {
            setBookingId(data.data.data.id);
            queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
            setStep(3);
        },
        onError: (error: any) => {
            Alert.alert(
                'Erreur de réservation',
                error?.response?.data?.message || 'Une erreur est survenue lors de la réservation. Veuillez réessayer.'
            );
        },
    });

    const handleConfirm = () => {
        createBookingMutation.mutate({
            trip_id: trip.id,
            num_seats: seats,
            payment_method: paymentMethod
        });
    };

    const renderSummary = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle" style={styles.pageTitle}>Résumé de réservation</Typography>
            <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                    <MapPin size={20} color={colors.primary} />

                    <View style={styles.summaryText}>
                        <Typography variant="bodyMedium">{trip.from?.city} → {trip.to?.city}</Typography>
                        <Typography variant="caption" color={colors.textSecondary}>Départ à {trip.departure?.time}</Typography>
                    </View>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                    <View style={styles.summaryDetail}>
                        <Typography variant="caption" color={colors.textSecondary}>Passager(s)</Typography>
                        <Typography variant="bodyMedium">{seats} places</Typography>
                    </View>
                    <View style={styles.summaryDetail}>
                        <Typography variant="caption" color={colors.textSecondary}>Total</Typography>
                        <Typography variant="bodyMedium" color={colors.primary}>{trip.pricing?.perSeat * seats} DZD</Typography>
                    </View>
                </View>
            </View>
            <Button
                title="Continuer au paiement"
                onPress={() => setStep(2)}
                style={styles.nextBtn}
                rightIcon={<ArrowRight size={20} color="white" />}
            />

        </View>
    );

    const renderPayment = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle" style={styles.pageTitle}>Moyen de paiement</Typography>

            <TouchableOpacity
                style={[styles.payCard, { backgroundColor: colors.surface, borderColor: 'transparent' }, paymentMethod === 'cash' && { borderColor: colors.primary, backgroundColor: isDark ? colors.surfaceElevated : '#F0FDF4' }]}
                onPress={() => setPaymentMethod('cash')}
            >

                <View style={[styles.payIconBox, { backgroundColor: isDark ? colors.surfaceElevated : '#F8FAFC' }]}>
                    <Banknote size={24} color={paymentMethod === 'cash' ? colors.primary : colors.textSecondary} />
                </View>

                <View style={styles.payInfo}>
                    <Typography variant="bodyMedium">En espèces</Typography>
                    <Typography variant="caption" color={colors.textSecondary}>Payer directement au chauffeur</Typography>
                </View>
                {paymentMethod === 'cash' && <CheckCircle2 size={24} color={colors.primary} />}
            </TouchableOpacity>

            <TouchableOpacity
                style={[styles.payCard, { backgroundColor: colors.surface, borderColor: 'transparent' }, paymentMethod === 'cib' && { borderColor: colors.primary, backgroundColor: isDark ? colors.surfaceElevated : '#F0FDF4' }]}
                onPress={() => setPaymentMethod('cib')}
            >

                <View style={[styles.payIconBox, { backgroundColor: isDark ? colors.surfaceElevated : '#F8FAFC' }]}>
                    <CreditCard size={24} color={paymentMethod === 'cib' ? colors.primary : colors.textSecondary} />
                </View>

                <View style={styles.payInfo}>
                    <Typography variant="bodyMedium">Carte CIB</Typography>
                    <Typography variant="caption" color={colors.textSecondary}>Paiement 100% sécurisé via SATIM</Typography>
                </View>
                {paymentMethod === 'cib' && <CheckCircle2 size={24} color={colors.primary} />}
            </TouchableOpacity>

            <TouchableOpacity
                style={[styles.payCard, { backgroundColor: colors.surface, borderColor: 'transparent' }, paymentMethod === 'edahabia' && { borderColor: colors.primary, backgroundColor: isDark ? colors.surfaceElevated : '#F0FDF4' }]}
                onPress={() => { setPaymentMethod('edahabia'); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            >

                <View style={[styles.payIconBox, { backgroundColor: isDark ? colors.surfaceElevated : '#F8FAFC' }]}>
                    <Smartphone size={24} color={paymentMethod === 'edahabia' ? colors.primary : colors.textSecondary} />
                </View>

                <View style={styles.payInfo}>
                    <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>Carte Edahabia</Typography>
                    <Typography variant="caption" color={colors.textSecondary}>Application BaridiMob / ECCP</Typography>
                </View>
                {paymentMethod === 'edahabia' && <CheckCircle2 size={24} color={colors.primary} />}
            </TouchableOpacity>

            <View style={{ marginTop: spacing.xl, marginBottom: spacing.md, paddingHorizontal: spacing.md, backgroundColor: isDark ? colors.surfaceElevated : '#F8FAFC', padding: spacing.md, borderRadius: radius.md }}>

                <Typography variant="caption" color={colors.textSecondary} align="center">
                    🔒 Les paiements en ligne sont traités de manière sécurisée. Annulation gratuite et remboursement intégral jusqu'à 24h avant le départ.
                </Typography>
            </View>

            <View style={styles.buttonRow}>
                <Button title="Retour" onPress={() => setStep(1)} variant="outline" style={styles.flex1} />
                <View style={{ width: 12 }} />
                <Button
                    title="Confirmer"
                    onPress={handleConfirm}
                    loading={createBookingMutation.isPending}
                    style={styles.flex2}
                />
            </View>
        </View>
    );

    const renderConfirmation = () => (
        <View style={styles.stepPage}>
            <View style={styles.successContainer}>
                <View style={{ alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xxl, height: 100, width: 100 }}>
                    <Animated.View
                        style={[
                            StyleSheet.absoluteFillObject,
                            {
                                backgroundColor: colors.success,
                                borderRadius: 100,
                                transform: [
                                    {
                                        scale: pulseAnim.interpolate({
                                            inputRange: [0, 1],
                                            outputRange: [1, 2]
                                        })
                                    }
                                ],
                                opacity: pulseAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0.5, 0]
                                })
                            }
                        ]}
                    />
                    <Animated.View style={{ transform: [{ scale: successScale }], zIndex: 10 }}>
                        <View style={[styles.successCircle, { backgroundColor: colors.success }]}>
                            <CheckCircle2 size={64} color="white" strokeWidth={3} />
                        </View>

                    </Animated.View>
                </View>

                <Typography variant="sectionTitle" style={styles.successTitle}>Réservation confirmée !</Typography>
                <Typography variant="body" color={colors.textSecondary} align="center" style={styles.successDesc}>
                    Votre voyage est réservé. Préparez vos bagages et profitez de la route !
                </Typography>

                <View style={styles.refCard}>
                    <Typography variant="caption" color={colors.textSecondary}>Référence de réservation</Typography>
                    <Typography variant="cardTitle" color={colors.primary}>#RW-{bookingId?.slice(-6).toUpperCase() || '12345'}</Typography>

                </View>

                <View style={styles.actionsContainer}>
                    <Button
                        title="Contacter le chauffeur"
                        onPress={() => navigation.navigate('ChatDetail', { otherUser: trip.driver })}
                        variant="outline"
                        leftIcon={<MessageSquare size={20} color={colors.primary} />}
                        style={styles.actionBtn}
                    />
                    <Button
                        title="Voir mon billet"
                        onPress={() => navigation.navigate('Ticket', { bookingId })}
                        leftIcon={<Ticket size={20} color="white" />}
                        style={styles.actionBtn}
                    />

                </View>

                <TouchableOpacity style={styles.homeLink} onPress={() => navigation.navigate('Home')}>
                    <Typography variant="bodyMedium" color={colors.textSecondary}>Retour à l'accueil</Typography>
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderHeader = () => (
        <View style={[styles.headerWrapper, { borderBottomColor: colors.border + '30' }]}>
            <BlurBox intensity={80} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />

            <View style={styles.headerTop}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ArrowLeft size={22} color={colors.textPrimary} strokeWidth={2.5} />
                </TouchableOpacity>
                <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Réservation</Typography>
                <View style={{ width: 44 }} />
            </View>
            <View style={[styles.progressContainer, { backgroundColor: colors.background }]}>
                <View style={[styles.progressBarBg, { backgroundColor: isDark ? colors.surfaceElevated : '#F1F5F9' }]}>

                    <Animated.View
                        style={[
                            styles.progressBarFill,
                            { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }
                        ]}
                    />
                </View>
                <View style={styles.stepIndicators}>
                    {[1, 2, 3].map((s) => (
                        <View key={s} style={[styles.stepDot, step >= s && styles.stepDotActive]} />
                    ))}
                </View>
            </View>
        </View>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>

            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.1 : 0.05 }]}
                contentFit="cover"
            />

            {renderHeader()}
            <Animated.View
                style={[
                    styles.pagesContainer,
                    { transform: [{ translateX: slideAnim }] }
                ]}
            >
                {renderSummary()}
                {renderPayment()}
                {renderConfirmation()}
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },

    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },

    progressContainer: {
        paddingVertical: spacing.md,
    },
    progressBarBg: {
        height: 4,
        backgroundColor: '#F1F5F9',
        borderRadius: 2,
    },
    progressBarFill: {
        height: '100%',
        backgroundColor: AppColors.primary,
        borderRadius: 2,
    },

    stepIndicators: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: -6,
    },
    stepDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#E2E8F0',
        borderWidth: 2,
    },

    stepDotActive: {
        backgroundColor: AppColors.primary,
    },

    pagesContainer: {
        flexDirection: 'row',
        width: width * 3,
        flex: 1,
    },
    stepPage: {
        width: width,
        padding: spacing.xl,
        flex: 1,
    },
    pageTitle: {
        marginBottom: spacing.xl,
    },
    summaryCard: {
        borderRadius: radius.xxxl,
        padding: spacing.xl,
        ...shadows.xl,
        transform: [{ perspective: 1000 }, { rotateX: '2deg' }],
        borderWidth: 1,
    },

    summaryRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    summaryText: {
        marginLeft: spacing.lg,
    },
    summaryDivider: {
        height: 1,
        marginVertical: spacing.lg,
    },

    summaryDetail: {
        flex: 1,
    },
    nextBtn: {
        marginTop: spacing.xxl,
    },
    payCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.md,
        borderWidth: 2,
        ...shadows.sm,
    },

    payCardActive: {
        borderColor: AppColors.primary,
        backgroundColor: '#F0FDF4',
    },
    payIconBox: {
        width: 48,
        height: 48,
        borderRadius: radius.md,
        justifyContent: 'center',
        alignItems: 'center',
    },

    payInfo: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    buttonRow: {
        flexDirection: 'row',
        marginTop: spacing.xl,
    },
    flex1: { flex: 1 },
    flex2: { flex: 2 },
    successContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 60,
    },
    successCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: AppColors.success,
        justifyContent: 'center',

        alignItems: 'center',
        ...shadows.primary,
    },
    successTitle: {
        marginBottom: spacing.md,
        fontWeight: '800',
    },
    successDesc: {
        marginBottom: spacing.xxxl,
        paddingHorizontal: spacing.lg,
    },
    refCard: {
        borderRadius: radius.xl,
        padding: spacing.lg,
        alignItems: 'center',
        width: '100%',
        marginBottom: spacing.xxxl,
        borderWidth: 1,
    },

    actionsContainer: {
        width: '100%',
        gap: spacing.md,
    },
    actionBtn: {
        width: '100%',
    },
    homeLink: {
        marginTop: spacing.xxl,
    },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },

});

export default BookingScreen;
