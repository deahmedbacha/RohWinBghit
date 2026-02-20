import React, { useEffect, useRef } from 'react';
import {
    StyleSheet,
    View,
    FlatList,
    TouchableOpacity,
    Animated,
    Platform,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, SlidersHorizontal, ArrowUpDown } from 'lucide-react-native';
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { TripCard } from '../../components/trips/TripCard';
import { EmptyState, ErrorState } from '../../components/common/States';
import { tripsApi } from '../../services/api';

const SkeletonCard = () => {
    const animatedValue = useRef(new Animated.Value(0.3)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(animatedValue, {
                    toValue: 1,
                    duration: 800,
                    useNativeDriver: Platform.OS !== 'web',
                }),
                Animated.timing(animatedValue, {
                    toValue: 0.3,
                    duration: 800,
                    useNativeDriver: Platform.OS !== 'web',
                }),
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

const SearchResultsScreen = () => {
    const route = useRoute();
    const navigation = useNavigation<any>();
    const params = route.params as any || {};

    const { data: trips, isLoading, isError, refetch } = useQuery({
        queryKey: ['trips-search', params],
        queryFn: async () => {
            const response = await tripsApi.search({
                fromWilayaId: params.from?.id,
                toWilayaId: params.to?.id,
                date: params.date,
                seats: params.seats
            });
            return response.data.data;
        },
    });

    const renderHeader = () => (
        <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                <ArrowLeft size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
                <Typography variant="bodyMedium">
                    {params.from?.name || 'Départ'} → {params.to?.name || 'Destination'}
                </Typography>
                <Typography variant="caption" color={colors.textSecondary}>
                    {params.seats || 1} passager(s) • {params.date && isToday(new Date(params.date)) ? "Aujourd'hui" : (params.date ? format(new Date(params.date), 'd MMM yyyy', { locale: fr }) : "Aujourd'hui")}
                </Typography>
            </View>
            <TouchableOpacity style={styles.filterBtn}>
                <SlidersHorizontal size={20} color={colors.primary} />
            </TouchableOpacity>
        </View>
    );

    const renderSortBar = () => (
        <View style={styles.sortBar}>
            <TouchableOpacity style={[styles.sortTab, styles.activeSortTab]}>
                <Typography variant="micro" color={colors.textWhite} style={styles.bold}>Prix</Typography>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sortTab}>
                <Typography variant="micro" color={colors.textSecondary}>Durée</Typography>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sortTab}>
                <Typography variant="micro" color={colors.textSecondary}>Départ</Typography>
            </TouchableOpacity>
            <View style={styles.resultsCount}>
                <ArrowUpDown size={14} color={colors.textMuted} />
            </View>
        </View>
    );

    if (isError) return (
        <Container padding="xl">
            <ErrorState message="Impossible de charger les trajets" onRetry={refetch} />
        </Container>
    );

    return (
        <View style={styles.container}>
            {renderHeader()}
            <View style={styles.content}>
                {renderSortBar()}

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
                        ListEmptyComponent={
                            <EmptyState
                                title="Aucun trajet trouvé"
                                subtitle="Nous n'avons trouvé aucun trajet correspondant à vos critères."
                                actionLabel="Modifier la recherche"
                                onAction={() => navigation.goBack()}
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
        backgroundColor: colors.backgroundLight,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.xxxl,
        paddingBottom: spacing.md,
        backgroundColor: colors.backgroundCard,
        ...shadows.sm,
    },
    backBtn: {
        padding: spacing.xs,
    },
    headerContent: {
        flex: 1,
        marginLeft: spacing.md,
    },
    filterBtn: {
        width: 40,
        height: 40,
        borderRadius: radius.md,
        backgroundColor: '#F0FDF4',
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        flex: 1,
        paddingHorizontal: spacing.lg,
    },
    sortBar: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: spacing.lg,
        gap: spacing.sm,
    },
    sortTab: {
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: radius.full,
        backgroundColor: colors.backgroundCard,
        borderWidth: 1,
        borderColor: colors.border,
    },
    activeSortTab: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    bold: {
        fontWeight: '700',
    },
    resultsCount: {
        marginLeft: 'auto',
    },
    list: {
        paddingBottom: spacing.xxxl,
    },
    skeletonCard: {
        height: 160,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.lg,
        ...shadows.sm,
    },
    skeletonHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    skeletonAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.border,
    },
    skeletonTextSmall: {
        width: 80,
        height: 12,
        backgroundColor: colors.border,
        marginLeft: spacing.md,
        borderRadius: radius.sm,
    },
    skeletonLine: {
        height: 12,
        backgroundColor: colors.border,
        marginBottom: spacing.md,
        borderRadius: radius.sm,
        width: '100%',
    },
    skeletonFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: spacing.sm,
    },
    skeletonTextLong: {
        width: 140,
        height: 12,
        backgroundColor: colors.border,
        borderRadius: radius.sm,
    },
});

export default SearchResultsScreen;
