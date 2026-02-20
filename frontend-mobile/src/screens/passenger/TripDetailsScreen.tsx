import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Image,
    Dimensions,
    Alert,
} from 'react-native';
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
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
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
            return response.data.data;
        },
    });

    const formatFullDate = (dateString: string) => {
        if (!dateString) return 'Date non spécifiée';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return 'Date invalide';
            return format(date, 'EEEE d MMMM', { locale: fr });
        } catch (e) {
            return 'Date invalide';
        }
    };

    const formatDuration = (minutes: number) => {
        if (!minutes) return "Non précisé";
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return m > 0 ? `${h}h ${m}min` : `${h}h`;
    };

    const handleBooking = () => {
        if (!isAuthenticated) {
            Alert.alert(
                'Connexion requise',
                'Veuillez vous connecter pour réserver.',
                [{ text: 'Annuler', style: 'cancel' }, { text: 'Connexion', onPress: () => navigation.navigate('Login') }]
            );
            return;
        }
        navigation.navigate('Booking', { tripId, seats, trip });
    };

    if (isLoading) return <LoadingState message="Chargement du trajet..." />;
    if (isError || !trip) return <ErrorState message="Trajet introuvable" onRetry={refetch} />;

    return (
        <View style={styles.container}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* Hero Section */}
                <View style={styles.hero}>
                    <Image
                        source={{ uri: 'https://images.unsplash.com/photo-1541675154750-0444c7d51e8e?w=1200' }}
                        style={styles.heroImage}
                    />
                    <LinearGradient
                        colors={['rgba(0,0,0,0.6)', 'transparent']}
                        style={styles.heroOverlay}
                    />
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                        <ArrowLeft size={24} color={colors.textWhite} />
                    </TouchableOpacity>
                    <View style={styles.heroContent}>
                        <Typography variant="hero" color={colors.textWhite}>
                            {trip.from?.city} → {trip.to?.city}
                        </Typography>
                        <Typography variant="body" color={colors.textWhite}>
                            {formatFullDate(trip.departure?.date)}
                        </Typography>
                    </View>
                </View>

                <View style={styles.content}>
                    {/* Driver Section */}
                    <View style={styles.driverSection}>
                        <View style={styles.driverMain}>
                            <View style={styles.avatarWrapper}>
                                <Image
                                    source={{ uri: trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.fullName}` }}
                                    style={styles.avatar}
                                />
                                <View style={styles.verifiedBadge}>
                                    <CheckCircle2 size={16} color={colors.textWhite} />
                                </View>
                            </View>
                            <View style={styles.driverText}>
                                <Typography variant="cardTitle">{trip.driver?.fullName}</Typography>
                                <View style={styles.ratingRow}>
                                    <Star size={16} color="#FBBF24" fill="#FBBF24" />
                                    <Typography variant="bodyMedium" style={{ marginLeft: 4 }}>
                                        {trip.driver?.rating ? trip.driver.rating.toString() : 'Nouveau'}
                                    </Typography>
                                    <Typography variant="body" color={colors.textSecondary} style={{ marginLeft: 4 }}>
                                        ({reviews?.length || 0} avis)
                                    </Typography>
                                </View>
                            </View>
                            <TouchableOpacity style={styles.chatBtn} onPress={() => navigation.navigate('ChatDetail', { otherUser: trip.driver })}>
                                <MessageCircle size={24} color={colors.primary} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Trip Info Section */}
                    <View style={styles.infoCard}>
                        <View style={styles.infoRow}>
                            <View style={styles.infoItem}>
                                <Clock size={20} color={colors.primary} />
                                <View style={styles.infoText}>
                                    <Typography variant="caption" color={colors.textSecondary}>Départ</Typography>
                                    <Typography variant="bodyMedium">{trip.departure?.time}</Typography>
                                </View>
                            </View>
                            <View style={styles.infoItem}>
                                <Car size={20} color={colors.primary} />
                                <View style={styles.infoText}>
                                    <Typography variant="caption" color={colors.textSecondary}>Véhicule</Typography>
                                    <Typography variant="bodyMedium">
                                        {trip.vehicle?.make && trip.vehicle?.model ? `${trip.vehicle.make} ${trip.vehicle.model}` : (trip.vehicle?.model || "Véhicule")}
                                    </Typography>
                                </View>
                            </View>
                        </View>
                        <View style={styles.infoRow}>
                            <View style={styles.infoItem}>
                                <Users size={20} color={colors.primary} />
                                <View style={styles.infoText}>
                                    <Typography variant="caption" color={colors.textSecondary}>Places</Typography>
                                    <Typography variant="bodyMedium">{trip.seats?.available} disponibles</Typography>
                                </View>
                            </View>
                            <View style={styles.infoItem}>
                                <MapPin size={20} color={colors.primary} />
                                <View style={styles.infoText}>
                                    <Typography variant="caption" color={colors.textSecondary}>Durée</Typography>
                                    <Typography variant="bodyMedium">
                                        {trip.distance?.durationMinutes ? formatDuration(trip.distance.durationMinutes) : 'Non précisé'}
                                    </Typography>
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* Amenities Section */}
                    <Typography variant="bodyMedium" style={styles.sectionTitle}>Services à bord</Typography>
                    <View style={styles.amenities}>
                        <View style={styles.amenityChip}>
                            <Music size={16} color={colors.primary} />
                            <Typography variant="captionBold" style={{ marginLeft: 6 }}>Musique</Typography>
                        </View>
                        <View style={styles.amenityChip}>
                            <Snowflake size={16} color={colors.primary} />
                            <Typography variant="captionBold" style={{ marginLeft: 6 }}>Clim</Typography>
                        </View>
                        <View style={styles.amenityChip}>
                            <Dog size={16} color={colors.primary} />
                            <Typography variant="captionBold" style={{ marginLeft: 6 }}>Animaux</Typography>
                        </View>
                    </View>

                    {/* Cancellation Policy */}
                    <View style={styles.policyCard}>
                        <ShieldAlert size={20} color={colors.warning} />
                        <View style={styles.policyText}>
                            <Typography variant="bodyMedium">Politique d'annulation</Typography>
                            <Typography variant="caption" color={colors.textSecondary}>
                                Remboursement intégral jusqu'à 24h avant le départ.
                            </Typography>
                        </View>
                    </View>

                    {/* Reviews Section */}
                    <View style={styles.sectionHeader}>
                        <Typography variant="bodyMedium">Avis passagers</Typography>
                        <TouchableOpacity style={styles.seeAll}>
                            <Typography variant="captionBold" color={colors.primary}>Voir tout</Typography>
                            <ChevronRight size={16} color={colors.primary} />
                        </TouchableOpacity>
                    </View>
                    {reviews?.slice(0, 2).map((review: any) => (
                        <View key={review.id} style={styles.reviewCard}>
                            <View style={styles.reviewHeader}>
                                <Typography variant="bodyMedium">{review.authorName}</Typography>
                                <View style={styles.ratingRow}>
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} size={12} color={i < review.rating ? '#FBBF24' : colors.border} fill={i < review.rating ? '#FBBF24' : 'transparent'} />
                                    ))}
                                </View>
                            </View>
                            <Typography variant="body" color={colors.textSecondary}>{review.content}</Typography>
                        </View>
                    ))}
                </View>
            </ScrollView>

            {/* Sticky Bottom */}
            <View style={styles.stickyBottom}>
                <View style={styles.priceInfo}>
                    <Typography variant="caption" color={colors.textSecondary}>Prix par place</Typography>
                    <Typography variant="sectionTitle" color={colors.primary}>{trip.pricing?.perSeat} DZD</Typography>
                </View>
                <Button
                    title="Réserver maintenant"
                    onPress={handleBooking}
                    style={styles.bookBtn}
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
    hero: {
        height: 300,
        width: '100%',
        position: 'relative',
    },
    heroImage: {
        width: '100%',
        height: '100%',
    },
    heroOverlay: {
        ...StyleSheet.absoluteFillObject,
    },
    backBtn: {
        position: 'absolute',
        top: 50,
        left: 20,
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(0,0,0,0.3)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    heroContent: {
        position: 'absolute',
        bottom: 30,
        left: 20,
    },
    content: {
        padding: spacing.xl,
        marginTop: -20,
        backgroundColor: colors.backgroundLight,
        borderTopLeftRadius: radius.xxl,
        borderTopRightRadius: radius.xxl,
    },
    driverSection: {
        marginBottom: spacing.xl,
    },
    driverMain: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatarWrapper: {
        position: 'relative',
    },
    avatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        borderWidth: 2,
        borderColor: colors.primaryLight,
    },
    verifiedBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: colors.primary,
        borderRadius: 10,
        padding: 2,
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    driverText: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    chatBtn: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colors.backgroundCard,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    infoCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.sm,
        marginBottom: spacing.xl,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    infoItem: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    infoText: {
        marginLeft: spacing.md,
    },
    sectionTitle: {
        marginBottom: spacing.md,
    },
    amenities: {
        flexDirection: 'row',
        gap: spacing.sm,
        marginBottom: spacing.xl,
    },
    amenityChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: radius.full,
        ...shadows.sm,
    },
    policyCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF7ED',
        padding: spacing.lg,
        borderRadius: radius.xl,
        marginBottom: spacing.xxl,
    },
    policyText: {
        marginLeft: spacing.md,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    seeAll: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    reviewCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.md,
        ...shadows.sm,
    },
    reviewHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: spacing.xs,
    },
    stickyBottom: {
        position: 'absolute',
        bottom: 0,
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.xl,
        paddingBottom: 40,
        backgroundColor: colors.backgroundCard,
        ...shadows.lg,
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    priceInfo: {
        flex: 1,
    },
    bookBtn: {
        flex: 1.5,
    },
});

export default TripDetailsScreen;

