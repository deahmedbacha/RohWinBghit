import React, { useState, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    FlatList,
    Animated,
    Platform,
    RefreshControl,
    Dimensions
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useQuery } from '@tanstack/react-query';
import {
    Calendar,
    Clock,
    Plus,
    Users,
    ArrowRight,
    CheckCircle2,
    XCircle,
    ChevronRight,
    History,
    MoreVertical,
    Navigation as NavIcon
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigation } from '@react-navigation/native';
import { spacing, radius, shadows } from '../../constants/theme';
import { Typography, Card, Badge, Button } from '../../components/index';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { useTheme } from '../../context/ThemeContext';
import { tripsApi } from '../../services/api';
import Mapbox, { isMapboxAvailable } from '../../services/mapbox';
import { WILAYAS } from '../../constants/wilayas';

const { width } = Dimensions.get('window');
const TABS = ['Actifs', 'Terminés', 'Annulés'];
const TAB_KEYS: Record<number, string> = { 0: 'active', 1: 'completed', 2: 'cancelled' };

const DriverTripsScreen = () => {
    const { colors, isDark } = useTheme();
    const [activeTab, setActiveTab] = useState(0);
    const navigation = useNavigation<any>();
    const [refreshing, setRefreshing] = useState(false);

    const { data: trips, isLoading, refetch } = useQuery({
        queryKey: ['driver-trips', activeTab],
        queryFn: async () => {
            const res = await tripsApi.getMyTrips({ status: TAB_KEYS[activeTab] });
            return Array.isArray(res.data.data) ? res.data.data : [];
        },
    });

    const onRefresh = React.useCallback(async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    }, [refetch]);

    const TripTicket = ({ item }: { item: any }) => {
        const isPast = activeTab !== 0;
        const departureDate = item.departure?.time ? new Date(item.departure.time) : new Date();
        const seatsTotal = item.seats?.total || item.total_seats || 0;
        const seatsAvailable = item.seats?.available || item.available_seats || 0;
        const seatsBooked = seatsTotal - seatsAvailable;

        const statusLabel = {
            active: 'ACTIF',
            scheduled: 'À VENIR',
            pending: 'À VENIR',
            in_progress: 'EN COURS',
            cancelled: 'ANNULÉ',
            completed: 'TERMINÉ',
        }[item.status as string] || 'STATUT';

        const statusVariant = {
            active: 'success',
            scheduled: 'warning',
            pending: 'warning',
            in_progress: 'info',
            cancelled: 'danger',
            completed: 'default',
        }[item.status as string] as any || 'default';

        return (
            <Card 
                variant="elevated" 
                onPress={() => navigation.navigate('TripManage', { tripId: item.id })}
                style={{ marginBottom: spacing.lg, opacity: isPast ? 0.8 : 1 }}
            >
                {/* Header: Date + Status */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary + '15', paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.full }}>
                        <Calendar size={14} color={colors.primary} />
                        <Typography variant="captionBold" color={colors.primary} style={{ marginLeft: 6 }}>
                            {format(departureDate, 'EEE d MMM', { locale: fr }).toUpperCase()}
                        </Typography>
                    </View>
                    <Badge label={statusLabel} variant={statusVariant} />
                </View>

                {/* Body: Route */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xl }}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="h2" style={{ fontWeight: '900' }}>
                            {format(departureDate, 'HH:mm')}
                        </Typography>
                        <Typography variant="bodyBold" numberOfLines={1}>{item.from?.city || item.from_wilaya_name || 'Départ'}</Typography>
                    </View>

                    <View style={{ width: 40, alignItems: 'center', marginHorizontal: spacing.md }}>
                        <ArrowRight size={20} color={colors.border} />
                    </View>

                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Typography variant="h2" style={{ fontWeight: '900' }}>
                            {(() => {
                                if (item.arrival?.time) return format(new Date(item.arrival.time), 'HH:mm');
                                if (item.departure?.time && (item.distance?.durationMinutes || item.duration_minutes)) {
                                    const duration = item.distance?.durationMinutes || item.duration_minutes;
                                    const arr = new Date(new Date(item.departure.time).getTime() + duration * 60 * 1000);
                                    return format(arr, 'HH:mm');
                                }
                                return '--:--';
                            })()}
                        </Typography>
                        <Typography variant="bodyBold" align="right" numberOfLines={1}>{item.to?.city || item.to_wilaya_name || 'Arrivée'}</Typography>
                    </View>
                </View>

                {/* Divider Line */}
                <View style={{ height: 1, backgroundColor: colors.border, opacity: 0.3, marginBottom: spacing.lg }} />

                {/* Footer: Stats */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Users size={16} color={colors.textSecondary} />
                            <Typography variant="captionBold" style={{ marginLeft: 6 }}>
                                {seatsBooked} / {seatsTotal}
                            </Typography>
                        </View>
                        <Typography variant="caption" color={colors.textSecondary}>passagers</Typography>
                    </View>
                    
                    <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                        <Typography variant="h4" color={colors.primary} style={{ fontWeight: '800' }}>
                            {item.pricing?.perSeat || item.price || 0}
                        </Typography>
                        <Typography variant="micro" color={colors.primary} style={{ marginLeft: 2 }}>DA</Typography>
                    </View>
                </View>
            </Card>
        );
    };

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            {/* Fond Global */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {/* Header Fixe */}
            <View style={{ 
                paddingTop: Platform.OS === 'ios' ? 50 : 30,
                zIndex: 10,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
            }}>
                <BlurBox intensity={90} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
                <View style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingHorizontal: spacing.xl,
                    paddingBottom: spacing.md,
                }}>
                    <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Mes Trajets</Typography>
                    <TouchableOpacity
                        style={{
                            width: 40, height: 40, borderRadius: 12,
                            backgroundColor: colors.primary,
                            justifyContent: 'center', alignItems: 'center',
                            ...shadows.md,
                        }}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            navigation.navigate('PublishTrip');
                        }}
                    >
                        <Plus size={24} color="#FFF" />
                    </TouchableOpacity>
                </View>

                {/* Tabs */}
                <View style={{ flexDirection: 'row', paddingHorizontal: spacing.xl }}>
                    {TABS.map((tab, index) => (
                        <TouchableOpacity
                            key={tab}
                            style={{ paddingRight: spacing.xl, paddingVertical: spacing.md, position: 'relative' }}
                            onPress={() => {
                                setActiveTab(index);
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            }}
                        >
                            <Typography
                                variant="bodyMedium"
                                style={{ fontWeight: activeTab === index ? '800' : '600' }}
                                color={activeTab === index ? colors.primary : colors.textSecondary}
                            >
                                {tab}
                            </Typography>
                            {activeTab === index && (
                                <View style={{
                                    position: 'absolute', bottom: 0, left: 0, right: spacing.xl,
                                    height: 3, backgroundColor: colors.primary, borderRadius: 2
                                }} />
                            )}
                        </TouchableOpacity>
                    ))}
                </View>
            </View>

            <Container padding={0} style={{ flex: 1 }}>
                {isLoading ? (
                    <LoadingState />
                ) : (
                    <FlatList
                        data={trips}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item }) => <TripTicket item={item} />}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ padding: spacing.xl, paddingBottom: 120 }}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                        }
                        ListEmptyComponent={
                            <View style={{ marginTop: 60 }}>
                                <EmptyState
                                    title={activeTab === 0 ? "Aucun trajet actif" : "Historique vide"}
                                    subtitle="Publiez un nouveau trajet pour commencer à gagner."
                                    actionLabel="Publier un trajet"
                                    onAction={() => navigation.navigate('PublishTrip')}
                                />
                            </View>
                        }
                    />
                )}
            </Container>
        </View>
    );
};

const styles = StyleSheet.create({});

export default DriverTripsScreen;
