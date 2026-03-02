import React, { useState, useRef } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Dimensions,
    Alert,
    Platform,
    Animated,
} from 'react-native';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import {
    ArrowLeft,
    MapPin,
    Clock,
    Car,
    Users,
    Star,
    CheckCircle2,
    Music,
    Snowflake,
    Dog,
    ShieldAlert,
    ChevronRight,
    MessageCircle
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { LoadingState, ErrorState } from '../../components/common/States';
import { tripsApi, reviewsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const { width } = Dimensions.get('window');

const TripDetailsScreen = () => {
    const route = useRoute();
    const navigation = useNavigation<any>();
    const isAuthenticated = useAuthStore(state => state.isAuthenticated);
    const { tripId } = (route.params as { tripId: string }) || {};
    const [seats, setSeats] = useState(1);
    const scrollY = useRef(new Animated.Value(0)).current;

    const heroHeight = 340;

    const headerOpacity = scrollY.interpolate({
        inputRange: [0, heroHeight - 100],
        outputRange: [0, 1],
        extrapolate: 'clamp',
    });

    const imageScale = scrollY.interpolate({
        inputRange: [-100, 0, 100],
        outputRange: [1.2, 1, 1],
        extrapolate: 'clamp',
    });

    const imageTranslate = scrollY.interpolate({
        inputRange: [0, heroHeight],
        outputRange: [0, -heroHeight / 3],
        extrapolate: 'clamp',
    });


    const { data: trip, isLoading, isError, refetch } = useQuery({
        queryKey: ['trip-details', tripId],
        queryFn: async () => {
            const response = await tripsApi.getById(tripId);
            return response.data.data;
        },
        enabled: !!tripId,
    });

    const { data: reviews } = useQuery({
        queryKey: ['reviews', trip?.driverId],
        enabled: !!trip?.driverId,
        queryFn: async () => {
            const response = await reviewsApi.getByUser(trip.driverId);
            const data = response.data?.data || response.data;
            return Array.isArray(data) ? data : [];
        },
    });

    const formatFullDate = (dateString: string) => {
        if (!dateString) return '–';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return '–';
            return format(date, 'EEEE d MMMM', { locale: fr });
        } catch (e) {
            return '–';
        }
    };

    const formatDuration = (minutes: number) => {
        if (!minutes) return "–";
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
    };

    const handleBooking = () => {
        if (!isAuthenticated) {
            Alert.alert(
                'Connexion requise',
                'Veuillez vous connecter pour réserver votre trajet.',
                [{ text: 'Plus tard', style: 'cancel' }, { text: 'Se connecter', onPress: () => navigation.navigate('Login') }]
            );
            return;
        }
        navigation.navigate('Booking', { tripId, seats, trip });
    };

    if (isLoading) return <LoadingState message="Chargement du trajet..." />;
    if (isError || !trip) return <ErrorState message="Oups! Trajet introuvable." onRetry={refetch} />;

    return (
        <View style={styles.container}>
            {/* 0. Sticky Header */}
            <Animated.View style={[styles.stickyHeader, { opacity: headerOpacity }]}>
                <BlurBox intensity={Platform.OS === 'ios' ? 80 : 100} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.stickyHeaderContent}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtnSmall}>
                        <ArrowLeft size={20} color={colors.textPrimary} />
                    </TouchableOpacity>
                    <Typography variant="bodyMedium" style={{ fontWeight: '800' }}>
                        {trip.from?.city} → {trip.to?.city}
                    </Typography>
                    <TouchableOpacity style={styles.headerBtnSmall}>
                        <ShieldAlert size={20} color={colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </Animated.View>

            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                    { useNativeDriver: false }
                )}
                scrollEventThrottle={16}
            >
                {/* 1. Parallax Hero Area */}
                <View style={styles.heroContainer}>
                    <Animated.View style={{
                        transform: [
                            { scale: imageScale },
                            { translateY: imageTranslate }
                        ]
                    }}>
                        <Image
                            source={{ uri: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=1200' }}
                            style={styles.heroImage as any}
                        />
                    </Animated.View>
                    <LinearGradient
                        colors={['rgba(15,23,42,0.8)', 'transparent', 'rgba(15,23,42,1)']}
                        style={styles.heroOverlay}
                    />
                    <View style={styles.topControls}>
                        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
                            <ArrowLeft size={24} color={colors.textWhite} />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.headerBtn}>
                            <ShieldAlert size={24} color={colors.textWhite} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.heroBottom}>
                        <LinearGradient
                            colors={gradients.primary}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.glassBadge}
                        >
                            <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '900', letterSpacing: 1 }}>
                                {formatFullDate(trip.departure?.date).toUpperCase()}
                            </Typography>
                        </LinearGradient>
                        <Animated.Text style={[styles.heroTitle, { transform: [{ translateY: Animated.multiply(scrollY, 0.2) }] }]}>
                            {trip.from?.city} → {trip.to?.city}
                        </Animated.Text>
                    </View>
                </View>

                {/* 2. Content */}
                <View style={styles.content}>
                    <Image
                        source={require('../../Image/full_page_zellige_background_image.png')}
                        style={[StyleSheet.absoluteFill, { opacity: 0.03 }]}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                    />
                    {/* Driver Card */}
                    <TouchableOpacity
                        style={styles.driverCard3D}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            navigation.navigate('UserProfile', { userId: trip.driverId });
                        }}
                    >
                        <View style={styles.driverInfo}>
                            <View style={styles.avatarWrapper}>
                                <Image
                                    source={{ uri: trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.fullName}` }}
                                    style={styles.avatarImage as any}
                                />
                                <LinearGradient colors={gradients.primary} style={styles.verifiedIcon}>
                                    <CheckCircle2 size={10} color={colors.textWhite} />
                                </LinearGradient>
                            </View>
                            <View style={styles.driverText}>
                                <Typography variant="cardTitle" style={{ fontWeight: '800' }}>{trip.driver?.fullName}</Typography>
                                <View style={styles.ratingRow}>
                                    <Star size={14} color={colors.warning} fill={colors.warning} />
                                    <Typography variant="bodyMedium" style={{ marginLeft: 4, fontWeight: '900', color: colors.warning }}>
                                        {trip.driver?.rating || 'Nouveau'}
                                    </Typography>
                                    <Typography variant="caption" color={colors.textMuted} style={{ marginLeft: 6 }}>
                                        ({reviews?.length || 0} avis)
                                    </Typography>
                                </View>
                            </View>
                        </View>
                        <TouchableOpacity
                            style={styles.chatBtnPremium}
                            onPress={() => navigation.navigate('ChatDetail', { otherUser: trip.driver })}
                        >
                            <MessageCircle size={22} color={colors.textWhite} />
                        </TouchableOpacity>
                    </TouchableOpacity>

                    {/* Trip Itinerary summary */}
                    <View style={styles.itineraryCard}>
                        <View style={styles.routeContainer}>
                            <View style={styles.timeline}>
                                <View style={styles.timePoint}>
                                    <View style={{ alignItems: 'flex-end', marginRight: 15, minWidth: 90 }}>
                                        <Typography variant="bodyMedium" style={{ fontWeight: '900', color: colors.primary, fontSize: 18 }}>
                                            {trip.departure?.time ? (isNaN(new Date(trip.departure.time).getTime()) ? trip.departure.time : format(new Date(trip.departure.time), 'HH:mm')) : '00:00'}
                                        </Typography>
                                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700' }}>
                                            {trip.departure?.time && !isNaN(new Date(trip.departure.time).getTime()) ? format(new Date(trip.departure.time), 'd MMMM', { locale: fr }) : ''}
                                        </Typography>
                                    </View>
                                    <View style={styles.dot} />
                                </View>
                                <View style={styles.line} />
                                <View style={styles.timePoint}>
                                    <Typography variant="bodyMedium" style={{ fontWeight: '800', marginRight: 12, color: colors.textSecondary }}>
                                        ~ {formatDuration(trip.distance?.durationMinutes)}
                                    </Typography>
                                    <View style={[styles.dot, { backgroundColor: colors.info }]} />
                                </View>
                            </View>

                            <View style={styles.routeText}>
                                <View style={styles.locationBlock}>
                                    <Typography variant="bodyMedium" style={{ fontWeight: '800', fontSize: 18 }}>{trip.from?.city}</Typography>
                                    <Typography variant="caption" color={colors.textMuted}>{trip.from?.name_fr || 'Centre Ville'}</Typography>
                                </View>
                                <View style={styles.locationBlock}>
                                    <Typography variant="bodyMedium" style={{ fontWeight: '800', fontSize: 18 }}>{trip.to?.city}</Typography>
                                    <Typography variant="caption" color={colors.textMuted}>{trip.to?.name_fr || 'Destination'}</Typography>
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* Features & Details */}
                    <View style={styles.featuresSection}>
                        <Typography variant="bodyMedium" style={styles.sectionTitle}>Aujourd'hui dans ce voyage</Typography>
                        <View style={styles.featuresGrid}>
                            <View style={styles.featureItem}>
                                <View style={styles.featureIcon}>
                                    <Car size={20} color={colors.primary} />
                                </View>
                                <View>
                                    <Typography variant="caption" color={colors.textSecondary}>Véhicule</Typography>
                                    <Typography variant="micro" style={{ fontWeight: '700' }}>{trip.vehicle?.model || "Standard"}</Typography>
                                </View>
                            </View>
                            <View style={styles.featureItem}>
                                <View style={styles.featureIcon}>
                                    <Users size={20} color={colors.primary} />
                                </View>
                                <View>
                                    <Typography variant="caption" color={colors.textSecondary}>Places</Typography>
                                    <Typography variant="micro" style={{ fontWeight: '700' }}>{trip.seats?.available} libres</Typography>
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* Amenities chips */}
                    <View style={styles.amenitiesSection}>
                        <Typography variant="bodyMedium" style={styles.sectionTitle}>Équipements</Typography>
                        <View style={styles.amenities}>
                            <View style={styles.amenityChip}><Music size={16} color={colors.textPrimary} /><Typography variant="micro" style={{ marginLeft: 6 }}>Music</Typography></View>
                            <View style={styles.amenityChip}><Snowflake size={16} color={colors.textPrimary} /><Typography variant="micro" style={{ marginLeft: 6 }}>AC</Typography></View>
                            <View style={styles.amenityChip}><Dog size={16} color={colors.textPrimary} /><Typography variant="micro" style={{ marginLeft: 6 }}>Pets</Typography></View>
                        </View>
                    </View>

                    {/* Passenger count selector */}
                    <View style={styles.seatsSelector}>
                        <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>Nombre de places</Typography>
                        <View style={styles.counter}>
                            <TouchableOpacity
                                disabled={seats <= 1}
                                onPress={() => {
                                    setSeats(s => s - 1);
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                }}
                                style={[styles.counterBtn, seats <= 1 && { opacity: 0.3 }]}
                            >
                                <Typography variant="sectionTitle">−</Typography>
                            </TouchableOpacity>
                            <Typography variant="sectionTitle" style={styles.counterVal}>{seats}</Typography>
                            <TouchableOpacity
                                disabled={seats >= (trip.seats?.available || 1)}
                                onPress={() => {
                                    setSeats(s => s + 1);
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                }}
                                style={[styles.counterBtn, seats >= (trip.seats?.available || 1) && { opacity: 0.3 }]}
                            >
                                <Typography variant="sectionTitle">+</Typography>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Trust Banner */}
                    <View style={styles.policyBanner}>
                        <ShieldAlert size={20} color="#EA580C" />
                        <Typography variant="caption" style={{ flex: 1, marginLeft: 10, color: '#9A3412' }}>
                            Annulation gratuite 24h avant. Paiement sécurisé via RohWinBghit.
                        </Typography>
                    </View>
                </View>
            </Animated.ScrollView>

            {/* Bottom Booking Action */}
            <View style={styles.bottomAction}>
                <View style={styles.priceContainer}>
                    <Typography variant="micro" color={colors.textSecondary}>TOTAL ({seats} PLACES)</Typography>
                    <Typography variant="sectionTitle" color={colors.primary}>{trip.pricing?.perSeat * seats} DZD</Typography>
                </View>
                <Button
                    title="Réserver"
                    onPress={handleBooking}
                    style={styles.bookBtn}
                    size="lg"
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.backgroundLight,
    },
    scrollContent: {
        paddingBottom: 120,
    },
    heroContainer: {
        height: 320,
        position: 'relative',
    },
    heroImage: {
        width: '100%',
        height: '100%',
    },
    heroOverlay: {
        ...StyleSheet.absoluteFillObject,
    },
    topControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
    },
    headerBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(0,0,0,0.3)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    heroBottom: {
        position: 'absolute',
        bottom: spacing.xl,
        left: spacing.xl,
        right: spacing.xl,
    },
    dateBadge: {
        alignSelf: 'flex-start',
        backgroundColor: colors.textWhite,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: radius.sm,
        marginBottom: 8,
    },
    heroTitle: {
        fontSize: 34,
        fontWeight: '900',
        color: colors.textWhite,
        letterSpacing: -0.5,
    },
    glassBadge: {
        alignSelf: 'flex-start',
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: radius.full,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    stickyHeader: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: Platform.OS === 'ios' ? 100 : 80,
        zIndex: 1000,
        backgroundColor: 'rgba(255,255,255,0.8)',
    },
    stickyHeaderContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingTop: Platform.OS === 'ios' ? 40 : 20,
    },
    headerBtnSmall: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: colors.backgroundLight,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
    },
    content: {
        padding: spacing.xl,
        marginTop: -35,
        backgroundColor: colors.backgroundLight,
        borderTopLeftRadius: 35,
        borderTopRightRadius: 35,
        ...shadows.lg,
        overflow: 'hidden',
    },
    driverCard3D: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: colors.backgroundCard,
        padding: spacing.lg,
        borderRadius: radius.xxl,
        ...shadows.floating,
        marginBottom: spacing.xl,
        transform: [{ perspective: 1000 }, { rotateX: '-2deg' }],
    },
    avatarImage: {
        width: 60,
        height: 60,
        borderRadius: 30,
        borderWidth: 3,
        borderColor: colors.textWhite,
    },
    driverInfo: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatarWrapper: {
        position: 'relative',
    },
    avatar: {
        width: 56,
        height: 56,
        borderRadius: 28,
        borderWidth: 2,
        borderColor: colors.primaryLight + '40',
    },
    verifiedIcon: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: colors.primary,
        width: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    driverText: {
        marginLeft: spacing.lg,
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    chatBtnPremium: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.primary,
    },
    itineraryCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: colors.border,
    },
    routeContainer: {
        flexDirection: 'row',
    },
    timeline: {
        width: 80,
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 4,
    },
    timePoint: {
        alignItems: 'center',
    },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: colors.primary,
        marginTop: 4,
    },
    line: {
        flex: 1,
        width: 2,
        backgroundColor: colors.border,
        marginVertical: 6,
    },
    routeText: {
        flex: 1,
        marginLeft: spacing.lg,
        justifyContent: 'space-between',
    },
    locationBlock: {
        gap: 2,
    },
    featuresSection: {
        marginBottom: spacing.xl,
    },
    sectionTitle: {
        fontWeight: '700',
        marginBottom: spacing.lg,
    },
    featuresGrid: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    featureItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
    },
    featureIcon: {
        marginRight: spacing.md,
    },
    amenitiesSection: {
        marginBottom: spacing.xl,
    },
    amenities: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    amenityChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.border + '30',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: radius.full,
    },
    seatsSelector: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: spacing.lg,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.xl,
    },
    counter: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xl,
    },
    counterBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.backgroundLight,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
    },
    counterVal: {
        width: 30,
        textAlign: 'center',
    },
    policyBanner: {
        flexDirection: 'row',
        backgroundColor: '#FFF7ED',
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: '#FFEDD5',
    },
    bottomAction: {
        position: 'absolute',
        bottom: 0,
        width: '100%',
        backgroundColor: colors.backgroundCard,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.lg,
        paddingBottom: Platform.OS === 'ios' ? 40 : spacing.xl,
        ...shadows.xl,
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    priceContainer: {
        flex: 1,
    },
    bookBtn: {
        flex: 1.5,
    },
});

export default TripDetailsScreen;

