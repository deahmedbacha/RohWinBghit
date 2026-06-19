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
import { ArrowLeft, CheckCircle2, CreditCard, Banknote, Wallet, ArrowRight, MapPin, MessageSquare, Ticket, Lock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { colors as AppColors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useTheme } from '../../context/ThemeContext';
import { Card, Button, ListItem } from '../../components/index';
import BlurBox from '../../components/common/BlurBox';
import { bookingsApi } from '../../services/api';
import { paymentsApi } from '../../services/payments.service';
import { runChargilyCheckout } from '../../services/chargily-flow';

const { width } = Dimensions.get('window');

const BookingScreen = () => {
    const { colors, isDark } = useTheme();
    const route = useRoute();
    const navigation = useNavigation<any>();

    const { trip, seats = 1, boardingWaypointId } = route.params as any || {};
    const [step, setStep] = useState(1);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [bookingId, setBookingId] = useState<string | null>(null);
    const [chargilyLoading, setChargilyLoading] = useState(false);
    const queryClient = useQueryClient();

    const totalPrice = (trip?.pricing?.perSeat || 0) * seats;

    // Live wallet balance for the "Mon portefeuille" payment option
    const { data: wallet } = useQuery({
        queryKey: ['wallet'],
        queryFn: async () => (await paymentsApi.getWallet()).data.data,
    });
    const walletBalance = Number(wallet?.balance ?? 0);
    const walletSufficient = walletBalance >= totalPrice;

    const slideAnim = useRef(new Animated.Value(0)).current;
    const progressAnim = useRef(new Animated.Value(step / 3)).current;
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
            // wallet payment debits the balance immediately
            queryClient.invalidateQueries({ queryKey: ['wallet'] });
            queryClient.invalidateQueries({ queryKey: ['wallet-history'] });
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
        if (paymentMethod === 'edahabia' || paymentMethod === 'cib') {
            return handleChargilyConfirm();
        }
        createBookingMutation.mutate({
            trip_id: trip.id,
            num_seats: seats,
            payment_method: paymentMethod,
            boarding_waypoint_id: boardingWaypointId
        });
    };

    // Paiement en ligne Edahabia / CIB via Chargily Pay V2 :
    // on crée d'abord la réservation (statut "en attente de paiement"), puis on
    // ouvre la page Chargily ; au retour, le statut est réconcilié côté serveur.
    const handleChargilyConfirm = async () => {
        setChargilyLoading(true);
        try {
            let newBookingId: string;
            try {
                const created = await bookingsApi.create({
                    trip_id: trip.id,
                    num_seats: seats,
                    payment_method: paymentMethod,
                    boarding_waypoint_id: boardingWaypointId,
                });
                newBookingId = created.data.data.id;
            } catch (createErr) {
                // Une réservation existe déjà pour ce trajet (tentative précédente
                // restée impayée) → on la réutilise pour relancer le paiement au
                // lieu d'en créer une seconde (contrainte d'unicité passager/trajet).
                const list = (await bookingsApi.getMyBookings()).data?.data || [];
                const existing = (Array.isArray(list) ? list : []).find((b: any) =>
                    String(b?.trip?.id) === String(trip.id) &&
                    (b.paymentStatus ?? b.payment_status) !== 'paid' &&
                    b.status !== 'cancelled'
                );
                if (existing?.id) {
                    newBookingId = existing.id;
                } else {
                    throw createErr;
                }
            }
            setBookingId(newBookingId);

            const { status } = await runChargilyCheckout({
                purpose: 'booking',
                paymentMethod: paymentMethod as 'edahabia' | 'cib',
                bookingId: newBookingId,
            });

            queryClient.invalidateQueries({ queryKey: ['my-bookings'] });

            if (status === 'paid') {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                setStep(3);
            } else {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                Alert.alert(
                    'Paiement non confirmé',
                    "Votre place est réservée mais le paiement n'a pas encore été confirmé. Vous pouvez réessayer le paiement depuis « Mes trajets ».",
                    [{ text: 'OK', onPress: () => navigation.goBack() }]
                );
            }
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(
                'Paiement impossible',
                error?.response?.data?.message || "Le paiement par carte n'a pas pu être initié. Réessayez ou choisissez un autre moyen."
            );
        } finally {
            setChargilyLoading(false);
        }
    };

    const renderSummary = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle" style={styles.pageTitle}>Résumé de réservation</Typography>
            <Card variant="elevated" style={{ padding: spacing.xl, borderRadius: radius.xxxl }}>
                <ListItem
                    left={<View style={{ backgroundColor: colors.primary + '15', padding: 10, borderRadius: 12 }}><MapPin size={20} color={colors.primary} /></View>}
                    title={`${trip.from?.city} → ${trip.to?.city}`}
                    subtitle={`Départ à ${trip.departure?.time || trip.departure_time}`}
                    borderBottom
                />
                
                <View style={{ flexDirection: 'row', paddingTop: spacing.lg }}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="caption" color={colors.textSecondary}>Passager(s)</Typography>
                        <Typography variant="bodyBold">{seats} places</Typography>
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Typography variant="caption" color={colors.textSecondary}>Total</Typography>
                        <Typography variant="h3" color={colors.primary} style={{ fontWeight: '800' }}>{trip.pricing?.perSeat * seats} DZD</Typography>
                    </View>
                </View>
            </Card>
            <Button
                label="Continuer au paiement"
                onPress={() => setStep(2)}
                style={{ marginTop: spacing.xxl }}
                size="lg"
                rightIcon={<ArrowRight size={20} color="white" />}
            />
        </View>
    );

    const renderPayment = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle" style={styles.pageTitle}>Moyen de paiement</Typography>

            {/* Espèces */}
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => { setPaymentMethod('cash'); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                style={{ marginBottom: spacing.md }}
            >
                <Card
                    variant={paymentMethod === 'cash' ? 'elevated' : 'outlined'}
                    style={{
                        flexDirection: 'row', alignItems: 'center', padding: spacing.lg,
                        borderColor: paymentMethod === 'cash' ? colors.primary : colors.border,
                        borderWidth: paymentMethod === 'cash' ? 2 : 1
                    }}
                >
                    <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: paymentMethod === 'cash' ? colors.primary + '15' : colors.surfaceElevated, justifyContent: 'center', alignItems: 'center' }}>
                        <Banknote size={24} color={paymentMethod === 'cash' ? colors.primary : colors.textSecondary} />
                    </View>
                    <View style={{ flex: 1, marginLeft: spacing.lg }}>
                        <Typography variant="bodyBold">En espèces</Typography>
                        <Typography variant="caption" color={colors.textSecondary}>Payer directement au chauffeur</Typography>
                    </View>
                    {paymentMethod === 'cash' && <CheckCircle2 size={24} color={colors.primary} />}
                </Card>
            </TouchableOpacity>

            {/* Mon portefeuille — instant payment, booking auto-confirmed */}
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                    if (!walletSufficient) {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                        Alert.alert(
                            'Solde insuffisant',
                            `Votre solde (${walletBalance.toLocaleString('fr-FR')} DZD) ne couvre pas le total de ${totalPrice.toLocaleString('fr-FR')} DZD. Rechargez votre portefeuille depuis votre profil.`
                        );
                        return;
                    }
                    setPaymentMethod('wallet');
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                style={{ marginBottom: spacing.md, opacity: walletSufficient ? 1 : 0.55 }}
            >
                <Card
                    variant={paymentMethod === 'wallet' ? 'elevated' : 'outlined'}
                    style={{
                        flexDirection: 'row', alignItems: 'center', padding: spacing.lg,
                        borderColor: paymentMethod === 'wallet' ? colors.primary : colors.border,
                        borderWidth: paymentMethod === 'wallet' ? 2 : 1
                    }}
                >
                    <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: paymentMethod === 'wallet' ? colors.primary + '15' : colors.surfaceElevated, justifyContent: 'center', alignItems: 'center' }}>
                        <Wallet size={24} color={paymentMethod === 'wallet' ? colors.primary : colors.textSecondary} />
                    </View>
                    <View style={{ flex: 1, marginLeft: spacing.lg }}>
                        <Typography variant="bodyBold">Mon portefeuille</Typography>
                        <Typography variant="caption" color={walletSufficient ? colors.textSecondary : colors.danger}>
                            {walletSufficient
                                ? `Solde : ${walletBalance.toLocaleString('fr-FR')} DZD • confirmation immédiate`
                                : `Solde insuffisant (${walletBalance.toLocaleString('fr-FR')} DZD)`}
                        </Typography>
                    </View>
                    {paymentMethod === 'wallet' && <CheckCircle2 size={24} color={colors.primary} />}
                </Card>
            </TouchableOpacity>

            {/* Dahabiya / CIB — paiement en ligne via Chargily Pay V2 */}
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                    setPaymentMethod('edahabia');
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                style={{ marginBottom: spacing.md }}
            >
                <Card
                    variant={paymentMethod === 'edahabia' ? 'elevated' : 'outlined'}
                    style={{
                        flexDirection: 'row', alignItems: 'center', padding: spacing.lg,
                        borderColor: paymentMethod === 'edahabia' ? colors.primary : colors.border,
                        borderWidth: paymentMethod === 'edahabia' ? 2 : 1,
                    }}
                >
                    <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: paymentMethod === 'edahabia' ? colors.primary + '15' : colors.surfaceElevated, justifyContent: 'center', alignItems: 'center' }}>
                        <CreditCard size={24} color={paymentMethod === 'edahabia' ? colors.primary : colors.textSecondary} />
                    </View>
                    <View style={{ flex: 1, marginLeft: spacing.lg }}>
                        <Typography variant="bodyBold">Carte Dahabiya / CIB</Typography>
                        <Typography variant="caption" color={colors.textSecondary}>Paiement en ligne sécurisé</Typography>
                    </View>
                    {paymentMethod === 'edahabia' && <CheckCircle2 size={24} color={colors.primary} />}
                </Card>
            </TouchableOpacity>

            <View style={{ marginTop: spacing.xl, padding: spacing.lg, backgroundColor: colors.surfaceElevated, borderRadius: radius.lg, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Lock size={16} color={colors.textSecondary} />
                <Typography variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
                    {paymentMethod === 'wallet'
                        ? `${totalPrice.toLocaleString('fr-FR')} DZD seront débités de votre portefeuille. Remboursement automatique en cas d'annulation.`
                        : paymentMethod === 'edahabia'
                            ? `Vous serez redirigé vers la page de paiement sécurisée Chargily pour régler ${totalPrice.toLocaleString('fr-FR')} DZD par carte Edahabia ou CIB.`
                            : 'Les paiements en ligne sont chiffrés et sécurisés. Annulation gratuite jusqu\'à 24h.'}
                </Typography>
            </View>

            <View style={{ flexDirection: 'row', marginTop: spacing.xxl, gap: 12 }}>
                <Button label="Retour" onPress={() => setStep(1)} variant="outline" style={{ flex: 1 }} />
                <Button
                    label={paymentMethod === 'edahabia' ? 'Payer en ligne' : 'Confirmer'}
                    onPress={handleConfirm}
                    loading={createBookingMutation.isPending || chargilyLoading}
                    style={{ flex: 2 }}
                    size="lg"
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
                <Typography variant="bodyMedium" color={colors.textSecondary} align="center" style={{ marginBottom: spacing.xxl, paddingHorizontal: spacing.xl }}>
                    Votre voyage est réservé. Préparez vos bagages et profitez de la route !
                </Typography>

                <Card variant="outlined" style={{ padding: spacing.lg, alignItems: 'center', width: '100%', marginBottom: spacing.xxl, borderRadius: radius.xl }}>
                    <Typography variant="label" color={colors.textSecondary}>Référence de réservation</Typography>
                    <Typography variant="h3" color={colors.primary} style={{ fontWeight: '900', marginTop: 4 }}>#RW-{bookingId?.slice(-6).toUpperCase() || '12345'}</Typography>
                </Card>

                <View style={{ width: '100%', gap: spacing.md }}>
                    <Button
                        label="Voir mon billet"
                        onPress={() => navigation.navigate('Ticket', { bookingId })}
                        leftIcon={<Ticket size={20} color="white" />}
                        size="lg"
                    />
                    <Button
                        label="Contacter le chauffeur"
                        onPress={() => navigation.navigate('ChatDetail', { 
                            receiverId: trip.driverId || trip.driver?.id,
                            tripId: trip.id,
                            otherUser: trip.driver 
                        })}
                        variant="outline"
                        leftIcon={<MessageSquare size={20} color={colors.primary} />}
                    />
                </View>

                <TouchableOpacity style={{ marginTop: spacing.xxl }} onPress={() => navigation.navigate('Home')}>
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
    container: { flex: 1 },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
    backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    progressContainer: { paddingVertical: spacing.md },
    progressBarBg: { height: 4, borderRadius: 2, backgroundColor: '#F1F5F9', overflow: 'hidden' },
    progressBarFill: { height: '100%', backgroundColor: AppColors.primary, borderRadius: 2 },
    stepIndicators: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 },
    stepDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E2E8F0', borderWidth: 2 },
    stepDotActive: { backgroundColor: AppColors.primary },
    pagesContainer: { flexDirection: 'row', width: width * 3, flex: 1 },
    stepPage: { width: width, padding: spacing.xl, flex: 1 },
    pageTitle: { marginBottom: spacing.xl },
    successContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60, paddingHorizontal: spacing.xl },
    successCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.primary,
    },
    successTitle: { marginBottom: spacing.md, fontWeight: '800' },
});

export default BookingScreen;
