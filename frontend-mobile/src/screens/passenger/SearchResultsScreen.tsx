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
    ChevronLeft, ArrowRight, Calendar, MapPin,
    Megaphone, BellRing, Plus, Clock, Search
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { format, addDays, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import { spacing, radius, shadows, fontWeights } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { Card, Button, TripCardV2 } from '../../components/index';
import { ErrorState } from '../../components/common/States';
import { tripsApi } from '../../services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WILAYAS } from '../../constants/wilayas';

const { width } = Dimensions.get('window');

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


// --- NEARBY DATE TRIP CARD (compact) ---
const NearbyTripCard = ({ trip, onPress, colors, isDark }: any) => {
    const depTime = trip.departure?.time || trip.departure_time;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const onPressIn = () => Animated.timing(scaleAnim, { toValue: 0.97, duration: 100, useNativeDriver: true }).start();
    const onPressOut = () => Animated.timing(scaleAnim, { toValue: 1, duration: 150, useNativeDriver: true }).start();

    return (
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            <TouchableOpacity
                activeOpacity={0.85}
                onPress={onPress}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                style={[styles.nearbyCard, {
                    backgroundColor: isDark ? '#2A2A2E' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#E0E0E0',
                }]}
            >
                <View style={styles.nearbyCardTop}>
                    <View style={[styles.nearbyDateBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F5F5F5' }]}>
                        <Calendar size={13} color={colors.primary} />
                        <Typography variant="micro" style={{ color: '#FFFFFF', fontWeight: '800' }}>
                            {depTime ? format(new Date(depTime), 'd MMM', { locale: fr }) : '—'}
                        </Typography>
                    </View>
                    <ArrowRight size={14} color={isDark ? 'rgba(255,255,255,0.4)' : '#999'} />
                </View>

                <Typography variant="h3" style={{ color: colors.primary, fontWeight: '900', fontSize: 20, marginTop: 6, marginBottom: 8 }}>
                    {trip.pricing?.perSeat || trip.price_per_seat} DA
                </Typography>

                <View style={styles.nearbyCardBottom}>
                    <View style={styles.nearbyTimeRow}>
                        <Clock size={14} color={isDark ? '#AAAAAA' : '#777'} />
                        <Typography variant="caption" style={{ color: isDark ? '#CCCCCC' : '#555', fontWeight: '700' }}>
                            {depTime ? format(new Date(depTime), 'HH:mm') : '—'}
                        </Typography>
                    </View>
                    <Typography variant="micro" style={{ color: isDark ? '#AAAAAA' : '#888', fontWeight: '700' }}>
                        {trip.seats?.available ?? trip.available_seats ?? '?'} places
                    </Typography>
                </View>
            </TouchableOpacity>
        </Animated.View>
    );
};


// --- EMPTY STATE WITH DEMAND + NEARBY DATES ---
const EmptyStateWithAlternatives = ({
    params,
    onPublish,
    nearbyTrips,
    onTripPress,
    colors,
    isDark,
}: any) => {
    const fromWilaya = WILAYAS.find(w => parseInt(w.code) === params.from?.code);
    const toWilaya = WILAYAS.find(w => parseInt(w.code) === params.to?.code);
    const fromTitle = fromWilaya ? fromWilaya.name : (params.from?.name || 'Départ');
    const toTitle = toWilaya ? toWilaya.name : (params.to?.name || 'Arrivée');

    return (
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
            {/* Demand Card */}
            <View style={[styles.demandCard, {
                backgroundColor: isDark ? '#1E1E22' : '#FFFFFF',
                borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E0E0E0',
            }]}>
                <View style={[styles.demandIconWrap, { backgroundColor: colors.primary }]}>
                    <Megaphone size={22} color="#FFFFFF" style={{ transform: [{ rotate: '-12deg' }] }} />
                </View>

                <Typography variant="h2" style={{ color: isDark ? '#FFFFFF' : colors.textPrimary, fontWeight: '800', textAlign: 'center', marginTop: spacing.md, fontSize: 26 }}>
                    Aucun trajet disponible
                </Typography>
                <Typography variant="caption" style={{ color: isDark ? '#CCCCCC' : '#666666', textAlign: 'center', marginTop: spacing.xs, lineHeight: 20, paddingHorizontal: spacing.sm }}>
                    Publiez une demande et les conducteurs seront notifiés instantanément
                </Typography>

                {/* Route badge */}
                <View style={[styles.routeBadge, { backgroundColor: isDark ? 'rgba(46,139,74,0.08)' : '#F0FBF4', borderColor: colors.primary + '50' }]}>
                    <MapPin size={13} color={colors.primary} />
                    <Typography variant="caption" style={{ color: isDark ? '#FFFFFF' : colors.textPrimary, fontWeight: '800' }}>
                        {fromTitle}
                    </Typography>
                    <ArrowRight size={12} color={colors.primary} />
                    <Typography variant="caption" style={{ color: isDark ? '#FFFFFF' : colors.textPrimary, fontWeight: '800' }}>
                        {toTitle}
                    </Typography>
                </View>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={onPublish}
                    style={[styles.publishBtn, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
                >
                    <Plus size={18} color="#FFF" />
                    <Typography variant="bodyBold" style={{ color: '#FFF', fontWeight: '800' }}>
                        Publier une demande
                    </Typography>
                </TouchableOpacity>

                <View style={styles.freeNotice}>
                    <BellRing size={12} color={colors.primary} />
                    <Typography variant="micro" style={{ color: '#AAAAAA' }}>
                        Gratuit • Notification instantanée
                    </Typography>
                </View>
            </View>

            {/* Nearby Date Trips */}
            {nearbyTrips && nearbyTrips.length > 0 && (
                <View style={{ marginTop: 32 }}>
                    <View style={styles.sectionHeader}>
                        <View style={[styles.sectionIconWrap, { backgroundColor: colors.primary + '15' }]}>
                            <Calendar size={16} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Typography variant="bodyBold" style={{ color: isDark ? '#FFFFFF' : colors.textPrimary, fontWeight: '900', fontSize: 16 }}>
                                Même trajet, autres dates
                            </Typography>
                            <Typography variant="micro" style={{ color: colors.primary, fontWeight: '700' }}>
                                {nearbyTrips.length} trajet{nearbyTrips.length > 1 ? 's' : ''} trouvé{nearbyTrips.length > 1 ? 's' : ''}
                            </Typography>
                        </View>
                    </View>

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 12, paddingVertical: spacing.sm }}
                    >
                        {nearbyTrips.slice(0, 8).map((trip: any, i: number) => (
                            <NearbyTripCard
                                key={trip.id || i}
                                trip={trip}
                                onPress={() => onTripPress(trip)}
                                colors={colors}
                                isDark={isDark}
                            />
                        ))}
                    </ScrollView>
                </View>
            )}
        </View>
    );
};


const SearchResultsScreen = () => {
    const route = useRoute();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const params = route.params as any || {};

    // Primary search — exact date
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

    // Secondary search — same route, no date filter (for nearby alternatives)
    const { data: nearbyTrips = [] } = useQuery({
        queryKey: ['trips-nearby', params.from?.code, params.to?.code],
        enabled: !isLoading && trips.length === 0,
        queryFn: async () => {
            const response = await tripsApi.search({
                fromWilayaId: params.from?.code,
                toWilayaId: params.to?.code,
                seats: params.seats,
                limit: 10,
            });
            const data = response.data?.data || response.data;
            return Array.isArray(data) ? data : [];
        },
    });

    const handlePublishRequest = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const rootNav = navigation.getParent() || navigation;
        rootNav.navigate('CreateTripRequest', {
            initialFrom: params.from,
            initialTo: params.to,
            initialDate: params.date,
            initialSeats: params.seats
        });
    };

    const fromWilaya = WILAYAS.find(w => parseInt(w.code) === params.from?.code);
    const toWilaya = WILAYAS.find(w => parseInt(w.code) === params.to?.code);
    const fromTitle = fromWilaya ? fromWilaya.name : (params.from?.name || 'Départ');
    const toTitle = toWilaya ? toWilaya.name : (params.to?.name || 'Arrivée');

    const renderHeader = () => (
        <View style={[styles.headerContainer, { paddingTop: insets.top + 8 }]}>
            {/* Top row */}
            <View style={styles.headerTop}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={[styles.backBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.surface }]}
                >
                    <ChevronLeft size={22} color={colors.textPrimary} />
                </TouchableOpacity>

                <View style={styles.headerInfo}>
                    <Typography variant="bodyBold" style={{ color: colors.textPrimary, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 }}>
                        {fromTitle} → {toTitle}
                    </Typography>
                    <Typography variant="caption" style={{ color: isDark ? '#BBBBBB' : '#666', fontWeight: '600', marginTop: 3, fontSize: 13 }}>
                        {params.date ? format(new Date(params.date), 'EEEE d MMMM', { locale: fr }) : "Aujourd'hui"}
                        {params.seats ? ` • ${params.seats} place${params.seats > 1 ? 's' : ''}` : ''}
                    </Typography>
                </View>
                <View style={{ width: 44 }} />
            </View>

            {/* Results count bar */}
            {!isLoading && trips.length > 0 && (
                <View style={[styles.resultsBar, { borderTopColor: colors.border }]}>
                    <View style={[styles.resultsBadge, { backgroundColor: colors.primary }]}>
                        <Search size={12} color="#FFFFFF" />
                        <Typography variant="micro" style={{ color: '#FFFFFF', fontWeight: '800' }}>
                            {trips.length} trajet{trips.length > 1 ? 's' : ''} trouvé{trips.length > 1 ? 's' : ''}
                        </Typography>
                    </View>
                </View>
            )}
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

            {/* Background zellige */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.04 : 0.03 }]}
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
                            <TripCardV2
                                trip={item}
                                onPress={() => navigation.navigate('TripDetails', {
                                    tripId: item.id,
                                    searchFromCity: params.from?.name
                                })}
                                searchFromCity={params.from?.name}
                            />
                        )}
                        ListEmptyComponent={
                            <EmptyStateWithAlternatives
                                params={params}
                                onPublish={handlePublishRequest}
                                nearbyTrips={nearbyTrips}
                                onTripPress={(trip: any) => navigation.navigate('TripDetails', {
                                    tripId: trip.id,
                                    searchFromCity: params.from?.name
                                })}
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
    container: { flex: 1 },
    headerContainer: { zIndex: 100 },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.sp6,
        paddingBottom: spacing.md,
    },
    headerInfo: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.sm },
    backBtn: {
        width: 42,
        height: 42,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 14,
        ...shadows.sm,
    },
    resultsBar: {
        paddingHorizontal: spacing.sp6,
        paddingBottom: spacing.sm,
    },
    resultsBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    content: { flex: 1, backgroundColor: 'transparent' },
    list: { padding: spacing.lg, paddingBottom: spacing.huge },

    // Demand Card
    demandCard: {
        borderRadius: 24,
        padding: spacing.xl,
        alignItems: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        ...shadows.md,
    },
    demandIconWrap: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    routeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1.5,
        marginTop: spacing.lg,
    },
    publishBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        width: '100%',
        paddingVertical: 16,
        borderRadius: 16,
        marginTop: spacing.lg,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
        elevation: 8,
    },
    freeNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: spacing.md,
    },

    // Section header
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: spacing.sm,
    },
    sectionIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Nearby card
    nearbyCard: {
        width: 160,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1.5,
        ...shadows.md,
    },
    nearbyCardTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    nearbyDateBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    nearbyCardBottom: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    nearbyTimeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    nearbySeats: {},

    // Skeleton
    skeletonCard: { height: 140, borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.lg, borderWidth: 1 },
    skeletonHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
    skeletonAvatar: { width: 40, height: 40, borderRadius: 20 },
    skeletonTextSmall: { width: 80, height: 10, marginLeft: spacing.md, borderRadius: radius.sm },
    skeletonLine: { height: 10, marginBottom: spacing.md, borderRadius: radius.sm, width: '100%' },
    skeletonFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
    skeletonTextLong: { width: 140, height: 10, borderRadius: radius.sm },
});

export default SearchResultsScreen;
