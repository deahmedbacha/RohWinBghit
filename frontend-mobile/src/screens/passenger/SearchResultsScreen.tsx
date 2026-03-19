import React, { useEffect, useRef } from 'react';
import {
    StyleSheet,
    View,
    FlatList,
    TouchableOpacity,
    Animated,
    Platform,
    ScrollView,
    Dimensions,
    StatusBar,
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
import { colors as AppColors, spacing, radius, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { TripCard } from '../../components/trips/TripCard';
import { ErrorState } from '../../components/common/States';
import { tripsApi } from '../../services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WILAYAS } from '../../constants/wilayas';

const { width } = Dimensions.get('window');

// DS v3.0 palette — aligned with design-system.html tokens
const C = {
    bg: '#F1F2F4',
    white: '#FFFFFF',
    primary: '#2E8B4A',        // --p
    secondary: '#D0F2DA',      // --p-l
    slate: '#71717A',          // --n500
    slateLight: '#A1A1AA',     // --n400
    dark: '#18181B',           // --n900
    navy: '#18181B',
    border: '#E4E4E7',         // --n200
    inputBg: '#FFFFFF',
    teal: '#2E8B4A',           // --p
};


// --- SKELETON LOADER ---
const SkeletonCard = ({ isDark, colors }: { isDark: boolean, colors: any }) => {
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
        <Animated.View style={[styles.skeletonCard, { opacity: animatedValue, backgroundColor: isDark ? colors.surfaceElevated : '#FFF' }]}>
            <View style={styles.skeletonHeader}>
                <View style={[styles.skeletonAvatar, { backgroundColor: isDark ? colors.border : '#EEE' }]} />
                <View style={[styles.skeletonTextSmall, { backgroundColor: isDark ? colors.border : '#EEE' }]} />
            </View>
            <View style={[styles.skeletonLine, { backgroundColor: isDark ? colors.border : '#EEE' }]} />
            <View style={styles.skeletonFooter}>
                <View style={[styles.skeletonTextLong, { backgroundColor: isDark ? colors.border : '#EEE' }]} />
                <View style={[styles.skeletonTextSmall, { backgroundColor: isDark ? colors.border : '#EEE' }]} />
            </View>
        </Animated.View>
    );
};


// --- NOUVEAU COMPOSANT : TRIP REQUEST CARD ---
const TripRequestCard = ({ params, onPublish, colors, isDark }: { params: any, onPublish: () => void, colors: any, isDark: boolean }) => {

    return (
        <View style={[styles.requestCardContainer, { borderColor: colors.primary + '20' }]}>

            {/* Arrière-plan Zellige subtil */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.08 }]}
                contentFit="cover"
            />

            <LinearGradient
                colors={isDark ? ['rgba(30, 41, 59, 0.95)', 'rgba(15, 23, 42, 0.85)'] : ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.85)']}
                style={styles.requestGradient}
            >

                <View style={[styles.requestIconContainer, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30' }]}>
                    <View style={[styles.pulseCircle, { borderColor: colors.primary }]} />
                    <Megaphone size={32} color={colors.primary} style={{ transform: [{ rotate: '-15deg' }] }} />
                </View>


                <Typography variant="sectionTitle" style={styles.requestTitle}>
                    Ouvrez la route !
                </Typography>

                <Typography variant="bodyMedium" color={colors.textSecondary} style={styles.requestSubtitle}>
                    Aucun conducteur ne propose ce trajet pour le moment. Publiez une demande et nous alerterons la communauté.
                </Typography>

                <View style={[styles.routeSummary, { backgroundColor: colors.background, borderColor: colors.border }]}>

                    {(() => {
                        const fromWilaya = WILAYAS.find(w => parseInt(w.code) === params.from?.code);
                        const toWilaya = WILAYAS.find(w => parseInt(w.code) === params.to?.code);
                        
                        const fromTitle = fromWilaya ? fromWilaya.name : (params.from?.name || "Départ");
                        const toTitle = toWilaya ? toWilaya.name : (params.to?.name || "Arrivée");
                        
                        const fromPrecise = params.from?.name;
                        const toPrecise = params.to?.name;
                        
                        const showFromSub = fromPrecise && fromPrecise.toLowerCase() !== fromTitle.toLowerCase();
                        const showToSub = toPrecise && toPrecise.toLowerCase() !== toTitle.toLowerCase();

                        return (
                            <Typography variant="micro" style={{ fontWeight: '800', color: colors.primary }}>
                                {fromTitle}{showFromSub ? ` (${fromPrecise})` : ''} <ArrowRight size={10} color={colors.primary} /> {toTitle}{showToSub ? ` (${toPrecise})` : ''}
                            </Typography>
                        );
                    })()}
                </View>

                <TouchableOpacity
                    style={styles.publishButton}
                    onPress={onPublish}
                    activeOpacity={0.8}
                >
                    <LinearGradient
                        colors={[colors.primary, '#32A855']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.publishButtonGradient}
                    >

                        <Plus size={20} color="#FFF" />
                        <Typography variant="bodyMedium" style={styles.publishBtnText}>Publier une demande</Typography>
                    </LinearGradient>
                </TouchableOpacity>

                <View style={[styles.trustBadge, { opacity: 0.8 }]}>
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
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const params = route.params as any || {};


    const { data: trips = [], isLoading, isError, refetch } = useQuery({
        queryKey: ['trips-search', params],
        queryFn: async () => {
            const response = await tripsApi.search({
                fromWilayaId: params.from?.code,
                toWilayaId: params.to?.code,
                from_city: params.from?.name,
                to_city: params.to?.name,
                date: params.date,
                seats: params.seats
            });
            const data = response.data?.data || response.data;
            return Array.isArray(data) ? data : [];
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
        <View style={[styles.headerContainer, { paddingTop: insets.top + 10, backgroundColor: colors.surface }]}>

            <View style={styles.headerTop}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={[styles.backBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#F1F5F9' }]}
                >
                    <ChevronLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>

                <View style={styles.headerInfo}>
                    {(() => {
                        const fromWilaya = WILAYAS.find(w => parseInt(w.code) === params.from?.code);
                        const toWilaya = WILAYAS.find(w => parseInt(w.code) === params.to?.code);
                        
                        const fromTitle = fromWilaya ? fromWilaya.name : (params.from?.name || "Départ");
                        const toTitle = toWilaya ? toWilaya.name : (params.to?.name || "Arrivée");

                        return (
                            <Typography variant="bodyBold" style={{ color: colors.textPrimary, fontSize: 18, letterSpacing: -0.5 }}>
                                {fromTitle} → {toTitle}
                            </Typography>

                        );
                    })()}
                    <Typography variant="micro" style={{ color: colors.textSecondary, fontWeight: '600' }}>
                        {params.date ? format(new Date(params.date), 'd MMMM yyyy', { locale: fr }) : "Aujourd'hui"}
                    </Typography>

                </View>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterScroll}
                style={styles.filterBar}
            >
                <View style={[styles.filterChipActive, { backgroundColor: colors.primary }]}>
                    <Typography variant="micro" style={{ fontWeight: '800', color: '#FFF' }}>
                        Recommandé <Typography variant="micro" style={{ fontWeight: '500', color: 'rgba(255,255,255,0.8)' }}>{trips?.length || 0} trajets</Typography>
                    </Typography>
                </View>

                <View style={[styles.filterChip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '600' }}>
                        Moins cher <Typography variant="micro" style={{ fontWeight: '700', color: colors.primary }}>
                            {Math.min(...(trips || []).map((t: any) => t.pricing?.perSeat || 1000), 1200)} DA
                        </Typography>
                    </Typography>
                </View>

                <View style={[styles.filterChip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '600' }}>
                        Rapide <Typography variant="micro" style={{ fontWeight: '700', color: colors.primary }}>4h 20m</Typography>
                    </Typography>
                </View>

            </ScrollView>
        </View>
    );

    if (isError) return (
        <Container padding="xl">
            <ErrorState message="Oups! Une erreur est survenue lors de la recherche." onRetry={refetch} />
        </Container>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

            {/* Background global très léger */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.1 : 0.05 }]}
                contentFit="cover"
            />


            {renderHeader()}

            <View style={styles.content}>
                {isLoading ? (
                    <View style={{ padding: spacing.xl }}>
                        <SkeletonCard isDark={isDark} colors={colors} />
                        <SkeletonCard isDark={isDark} colors={colors} />
                        <SkeletonCard isDark={isDark} colors={colors} />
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
                                searchFromCity={params.from?.name}
                                // on peut aussi forcer des styles ici si besoin
                            />

                        )}
                        // C'est ICI que la magie opère : remplacement de l'EmptyState générique
                        ListEmptyComponent={
                            <TripRequestCard
                                params={params}
                                onPublish={handlePublishRequest}
                                colors={colors}
                                isDark={isDark}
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
    },
    headerContainer: {
        paddingTop: 10,
        zIndex: 100,
    },

    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingBottom: spacing.sm,
    },
    headerInfo: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: spacing.sm,
    },
    backBtn: {
        width: 44,
        height: 44,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radius.xl,
        backgroundColor: '#F1F5F9',
    },
    filterBar: {
        marginTop: 10,
        paddingBottom: 15,
    },
    filterScroll: {
        paddingHorizontal: 24,
        gap: 10,
    },
    filterChip: {
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: radius.full,
    },

    filterChipActive: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: radius.full,
        ...shadows.md,
    },

    content: {
        flex: 1,
        backgroundColor: 'transparent',
    },
    sortBar: { paddingTop: spacing.lg, paddingBottom: spacing.sm },
    sortScroll: { paddingHorizontal: spacing.xl, gap: spacing.sm },
    sortTab: {
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.sm,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radius.full,
        borderWidth: 1,
        minHeight: 36,
    },
    activeSortTab: {
        ...shadows.lg,
    },

    list: { padding: spacing.xl, paddingBottom: spacing.huge },

    // --- STYLES TRIP REQUEST CARD ---
    requestCardContainer: {
        marginTop: spacing.xl,
        borderRadius: radius.xxl,
        overflow: 'hidden',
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
        backgroundColor: C.secondary,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.lg,
        borderWidth: 1,
        borderColor: C.border,
    },
    pulseCircle: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 40,
        borderWidth: 1,
        opacity: 0.2,
        transform: [{ scale: 1.2 }],
    },

    requestTitle: {
        textAlign: 'center',
        marginBottom: spacing.xs,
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
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.sm,
        marginBottom: spacing.xl,
        borderWidth: 1,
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
    },


    // --- STYLES SKELETON ---
    skeletonCard: {
        height: 140,
        backgroundColor: 'transparent', // Will be set by SkeletonCard component based on theme
        borderRadius: radius.xl,
        padding: spacing.xl,
        marginBottom: spacing.lg,
        ...shadows.sm,
        borderWidth: 1,
        borderColor: 'transparent', // Will be set by SkeletonCard component based on theme
    },
    skeletonHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
    skeletonAvatar: { width: 40, height: 40, borderRadius: 20 },
    skeletonTextSmall: { width: 80, height: 10, marginLeft: spacing.md, borderRadius: radius.sm },
    skeletonLine: { height: 10, marginBottom: spacing.md, borderRadius: radius.sm, width: '100%' },
    skeletonFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
    skeletonTextLong: { width: 140, height: 10, borderRadius: radius.sm },

});

export default SearchResultsScreen;
