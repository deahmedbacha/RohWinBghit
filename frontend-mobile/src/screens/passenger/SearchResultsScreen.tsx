import React, { useEffect, useRef } from 'react';
import {
    StyleSheet,
    View,
    FlatList,
    TouchableOpacity,
    Animated,
    Platform,
    ScrollView,
    Dimensions
} from 'react-native';
import { Image } from 'expo-image';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import {
    SlidersHorizontal, ChevronLeft, ArrowRight,
    Calendar, Users, Sparkles, Megaphone, BellRing, Plus
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { TripCard } from '../../components/trips/TripCard';
import { ErrorState } from '../../components/common/States';
import { tripsApi } from '../../services/api';

const { width } = Dimensions.get('window');

// --- SKELETON LOADER ---
const SkeletonCard = () => {
    const animatedValue = useRef(new Animated.Value(0.3)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(animatedValue, { toValue: 1, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(animatedValue, { toValue: 0.3, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
            ])
        ).start();
    }, []);

    return (
        <Animated.View style={[styles.skeletonCard, { opacity: animatedValue }]}>
            <View style={styles.skeletonHeader}>
                <View style={styles.skeletonAvatar} />
                <View style={styles.skeletonTextSmall} />
            </View>
            <View style={styles.skeletonLine} />
            <View style={styles.skeletonFooter}>
                <View style={styles.skeletonTextLong} />
                <View style={styles.skeletonTextSmall} />
            </View>
        </Animated.View>
    );
};

// --- NOUVEAU COMPOSANT : TRIP REQUEST CARD ---
const TripRequestCard = ({ params, onPublish }: { params: any, onPublish: () => void }) => {
    return (
        <View style={styles.requestCardContainer}>
            {/* Arrière-plan Zellige subtil */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.08 }]}
                contentFit="cover"
            />

            <LinearGradient
                colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.85)']}
                style={styles.requestGradient}
            >
                <View style={styles.requestIconContainer}>
                    <View style={styles.pulseCircle} />
                    <Megaphone size={32} color={colors.primary} style={{ transform: [{ rotate: '-15deg' }] }} />
                </View>

                <Typography variant="sectionTitle" style={styles.requestTitle}>
                    Ouvrez la route !
                </Typography>

                <Typography variant="bodyMedium" color={colors.textSecondary} style={styles.requestSubtitle}>
                    Aucun conducteur ne propose ce trajet pour le moment. Publiez une demande et nous alerterons la communauté.
                </Typography>

                <View style={styles.routeSummary}>
                    <Typography variant="micro" style={{ fontWeight: '800', color: colors.primary }}>
                        {params.from?.name || "Départ"} <ArrowRight size={10} color={colors.primary} /> {params.to?.name || "Arrivée"}
                    </Typography>
                </View>

                <TouchableOpacity
                    style={styles.publishButton}
                    onPress={onPublish}
                    activeOpacity={0.8}
                >
                    <LinearGradient
                        colors={[colors.primary, '#A01B44']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.publishButtonGradient}
                    >
                        <Plus size={20} color="#FFF" />
                        <Typography variant="bodyMedium" style={styles.publishBtnText}>Publier une demande</Typography>
                    </LinearGradient>
                </TouchableOpacity>

                <View style={styles.trustBadge}>
                    <BellRing size={12} color={colors.textSecondary} />
                    <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '600' }}>
                        Gratuit • Notification instantanée
                    </Typography>
                </View>
            </LinearGradient>
        </View>
    );
};

const SearchResultsScreen = () => {
    const route = useRoute();
    const navigation = useNavigation<any>();
    const params = route.params as any || {};

    const { data: trips = [], isLoading, isError, refetch } = useQuery({
        queryKey: ['trips-search', params],
        queryFn: async () => {
            const response = await tripsApi.search({
                fromWilayaId: params.from?.code,
                toWilayaId: params.to?.code,
                date: params.date,
                seats: params.seats
            });
            console.log('Search API params:', params);
            console.log('Search API response data:', response.data);
            return response.data.data || response.data || [];
        },
    });

    const handlePublishRequest = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        // On navigue vers l'écran de création de demande avec les paramètres pré-remplis
        const rootNav = navigation.getParent() || navigation;
        rootNav.navigate('CreateTripRequest', {
            initialFrom: params.from,
            initialTo: params.to,
            initialDate: params.date,
            initialSeats: params.seats
        });
    };

    const renderHeader = () => (
        <View style={styles.headerContainer}>
            <BlurBox intensity={Platform.OS === 'ios' ? 80 : 100} tint="light" style={StyleSheet.absoluteFill} />
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.backBtn}
                >
                    <ChevronLeft size={28} color={colors.textPrimary} />
                </TouchableOpacity>
                <View style={styles.headerInfo}>
                    <View style={styles.badgeRow}>
                        <View style={styles.premiumBadge}>
                            <Sparkles size={10} color={colors.primary} fill={colors.primary} />
                            <Typography variant="micro" color={colors.primary} style={{ fontWeight: '900', marginLeft: 4 }}>
                                {isLoading ? 'RECHERCHE...' : `${trips?.length || 0} RÉSULTAT(S)`}
                            </Typography>
                        </View>
                    </View>
                    <Typography variant="bodyMedium" style={styles.tripPath} numberOfLines={1}>
                        {params.from?.name || 'Départ'} <ArrowRight size={14} color={colors.primary} /> {params.to?.name || 'Arrivée'}
                    </Typography>
                </View>
                <TouchableOpacity
                    style={styles.filterBtn}
                    onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
                >
                    <SlidersHorizontal size={20} color={colors.textPrimary} />
                </TouchableOpacity>
            </View>

            {/* Context Summary Bar */}
            <View style={styles.summaryBar}>
                <View style={styles.summaryItem}>
                    <Calendar size={12} color={colors.textSecondary} />
                    <Typography variant="micro" color={colors.textSecondary} style={styles.summaryText}>
                        {params.date ? format(new Date(params.date), 'd MMM', { locale: fr }) : "Aujourd'hui"}
                    </Typography>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                    <Users size={12} color={colors.textSecondary} />
                    <Typography variant="micro" color={colors.textSecondary} style={styles.summaryText}>
                        {params.seats || 1} Passager(s)
                    </Typography>
                </View>
            </View>
        </View>
    );

    const renderSortBar = () => (
        <View style={styles.sortBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortScroll}>
                <TouchableOpacity style={[styles.sortTab, styles.activeSortTab]}>
                    <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '800' }}>PERTINENCE</Typography>
                </TouchableOpacity>
                {['PRIX BAS', 'DURÉE', 'AUTO MATIQUE'].map((label) => (
                    <TouchableOpacity
                        key={label}
                        style={styles.sortTab}
                        onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                    >
                        <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '800' }}>{label}</Typography>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>
    );

    if (isError) return (
        <Container padding="xl">
            <ErrorState message="Oups! Une erreur est survenue lors de la recherche." onRetry={refetch} />
        </Container>
    );

    return (
        <View style={styles.container}>
            {/* Background global très léger */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.03 }]}
                contentFit="cover"
            />

            {renderHeader()}

            <View style={styles.content}>
                {(!isLoading && trips?.length > 0) && renderSortBar()}

                {isLoading ? (
                    <View style={styles.list}>
                        <SkeletonCard />
                        <SkeletonCard />
                        <SkeletonCard />
                    </View>
                ) : (
                    <FlatList
                        data={trips}
                        keyExtractor={(item, index) => (item?.id || index).toString()}
                        contentContainerStyle={styles.list}
                        showsVerticalScrollIndicator={false}
                        renderItem={({ item }) => (
                            <TripCard
                                trip={item}
                                onPress={() => navigation.navigate('TripDetails', { tripId: item.id })}
                            />
                        )}
                        // C'est ICI que la magie opère : remplacement de l'EmptyState générique
                        ListEmptyComponent={
                            <TripRequestCard
                                params={params}
                                onPublish={handlePublishRequest}
                            />
                        }
                    />
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FCFCFC',
    },
    headerContainer: {
        backgroundColor: 'rgba(255, 255, 255, 0.8)',
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 100,
        borderBottomWidth: 1,
        borderColor: colors.border + '30',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.sm,
    },
    backBtn: {
        width: 44,
        height: 44,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerInfo: {
        flex: 1,
        paddingHorizontal: spacing.sm,
    },
    badgeRow: { marginBottom: 2 },
    premiumBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.primary + '15',
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.full,
    },
    tripPath: {
        fontWeight: '900',
        fontSize: 22,
        letterSpacing: -0.5,
        color: colors.textPrimary,
    },
    filterBtn: {
        width: 44,
        height: 44,
        borderRadius: radius.xl,
        backgroundColor: colors.backgroundLight,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
    },
    summaryBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.md,
        gap: spacing.lg,
    },
    summaryItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    summaryDivider: { width: 1, height: 12, backgroundColor: colors.border },
    summaryText: { fontWeight: '700' },
    content: { flex: 1 },
    sortBar: { paddingTop: spacing.lg, paddingBottom: spacing.sm },
    sortScroll: { paddingHorizontal: spacing.xl, gap: spacing.sm },
    sortTab: {
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.sm,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.backgroundCard,
        borderWidth: 1,
        borderColor: colors.border,
        minHeight: 36,
    },
    activeSortTab: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        ...shadows.lg,
    },
    list: { padding: spacing.xl, paddingBottom: spacing.huge },

    // --- STYLES TRIP REQUEST CARD ---
    requestCardContainer: {
        marginTop: spacing.xl,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.primary + '20',
        ...shadows.lg,
        minHeight: 300,
    },
    requestGradient: {
        padding: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
    },
    requestIconContainer: {
        width: 80,
        height: 80,
        backgroundColor: colors.primary + '10', // Rouge très pâle
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.lg,
        borderWidth: 1,
        borderColor: colors.primary + '30',
    },
    pulseCircle: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 40,
        borderWidth: 1,
        borderColor: colors.primary + '20',
        transform: [{ scale: 1.2 }], // Pourrait être animé
    },
    requestTitle: {
        textAlign: 'center',
        marginBottom: spacing.xs,
        color: colors.textPrimary,
        fontWeight: '900',
        fontSize: 24,
        letterSpacing: -0.5,
    },
    requestSubtitle: {
        textAlign: 'center',
        marginBottom: spacing.lg,
        paddingHorizontal: spacing.sm,
        lineHeight: 22,
        fontWeight: '600',
    },
    routeSummary: {
        backgroundColor: colors.backgroundLight,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.sm,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: colors.border,
    },
    publishButton: {
        width: '100%',
        height: 54,
        borderRadius: radius.xl,
        ...shadows.md,
        marginBottom: spacing.lg,
    },
    publishButtonGradient: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        borderRadius: radius.xl,
    },
    publishBtnText: {
        color: '#FFF',
        fontWeight: '800',
        fontSize: 16,
    },
    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        opacity: 0.8,
    },

    // --- STYLES SKELETON ---
    skeletonCard: {
        height: 140,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.lg,
        marginBottom: spacing.lg,
        ...shadows.sm,
        borderWidth: 1,
        borderColor: colors.border,
    },
    skeletonHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
    skeletonAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.border },
    skeletonTextSmall: { width: 80, height: 10, backgroundColor: '#F1F5F9', marginLeft: spacing.md, borderRadius: radius.sm },
    skeletonLine: { height: 10, backgroundColor: '#F1F5F9', marginBottom: spacing.md, borderRadius: radius.sm, width: '100%' },
    skeletonFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
    skeletonTextLong: { width: 140, height: 10, backgroundColor: '#F1F5F9', borderRadius: radius.sm },
});

export default SearchResultsScreen;
