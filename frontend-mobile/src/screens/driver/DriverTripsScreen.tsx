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
import { spacing, radius, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { useTheme } from '../../context/ThemeContext';
import { tripsApi } from '../../services/api';
import Mapbox, { MapboxCameraRef, reverseGeocode, isMapboxAvailable } from '../../services/mapbox';
import { WILAYAS } from '../../constants/wilayas';

const { width } = Dimensions.get('window');
const TABS = ['Actifs', 'Terminés', 'Annulés'];
const TAB_KEYS: Record<number, string> = { 0: 'active', 1: 'completed', 2: 'cancelled' };

const DriverTripsScreen = () => {
    const { colors, isDark } = useTheme();
    const [activeTab, setActiveTab] = useState(0);
    const navigation = useNavigation<any>();
    const [refreshing, setRefreshing] = useState(false);

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        footer: colors.surfaceElevated,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        dim: colors.primary + '15',
        shadow: isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.05)',
        notch: colors.background,
        white: '#FFFFFF',
    }), [colors, isDark]);

    const styles = useMemo(() => getStyles(D, isDark), [D, isDark]);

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
        // Couleurs selon statut
        let statusColor: string = colors.success;
        let StatusIcon = CheckCircle2;
        let statusLabel = "ACTIF";

        if (item.status === 'pending') { statusColor = colors.warning; StatusIcon = Clock; statusLabel = "À VENIR"; }
        else if (item.status === 'cancelled') { statusColor = colors.danger; StatusIcon = XCircle; statusLabel = "ANNULÉ"; }
        else if (item.status === 'completed') { statusColor = D.muted; StatusIcon = History; statusLabel = "TERMINÉ"; }

        const isPast = activeTab !== 0;

        return (
            <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => navigation.navigate('TripManage', { tripId: item.id })}
                style={[styles.ticketContainer, isPast && { opacity: 0.8 }]}
            >
                {/* --- PARTIE HAUTE (TRAJET) --- */}
                <View style={styles.ticketTop}>
                    <View style={styles.ticketHeader}>
                        <View style={styles.dateBadge}>
                            <Calendar size={14} color={D.primary} />
                            <Typography variant="captionBold" color={D.primary} style={{ marginLeft: 6 }}>
                                {item.departure?.time ? format(new Date(item.departure.time), 'EEE d MMM', { locale: fr }).toUpperCase() : 'DATE INC.'}
                            </Typography>
                        </View>

                        <View style={[styles.statusBadge, { backgroundColor: statusColor + '15', borderColor: statusColor + '30' }]}>
                            <StatusIcon size={12} color={statusColor} />
                            <Typography variant="micro" color={statusColor} style={{ fontWeight: '800', marginLeft: 4 }}>
                                {statusLabel}
                            </Typography>
                        </View>
                    </View>

                    <View style={styles.ticketBody}>
                        <View style={styles.ticketColumnLeft}>
                            <Typography variant="h2" style={styles.bigTime}>
                                {item.departure?.time ? format(new Date(item.departure.time), 'HH:mm') : '--:--'}
                            </Typography>
                            {(() => {
                                const fromLoc = item.from || { city: item.from_city, wilayaId: item.from_wilaya_id };
                                const segments = (item.from_address || item.from_city || '').split(',');
                                let detectedCode = (fromLoc.wilayaId || item.from_wilaya_id)?.toString();
                                if (segments.length > 1) {
                                    const afterComma = segments.slice(1).join(' ').toLowerCase();
                                    const matched = WILAYAS.find(w => afterComma.includes(w.name.toLowerCase()));
                                    if (matched) detectedCode = matched.code.toString();
                                }

                                const wilaya = WILAYAS.find(w => parseInt(w.code) === parseInt(detectedCode || ''));
                                const wilayaName = wilaya ? wilaya.name : (fromLoc.city === 'Ma position actuelle' ? 'Position' : fromLoc.city);
                                const rawCity = fromLoc.city || item.from_city;
                                
                                // Precise name is shown only if it's different from wilaya name
                                const preciseName = (rawCity === 'Ma position actuelle' || !rawCity) ? null : rawCity;
                                const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                                
                                return (
                                    <View style={{ flex: 1 }}>
                                        <Typography variant="bodyBold" color={D.text}>{wilayaName}</Typography>
                                        {showsPrecise && (
                                            <Typography variant="micro" color={D.muted} style={{ marginTop: -2 }}>
                                                ({preciseName})
                                            </Typography>
                                        )}
                                    </View>
                                );
                            })()}
                        </View>

                        <View style={styles.connector}>
                            <NavIcon size={14} color={D.primary} style={{ marginBottom: 4 }} />
                            <View style={styles.line}>
                                <View style={styles.dotStart} />
                                <View style={styles.dotEnd} />
                            </View>
                            <ArrowRight size={14} color={D.border} style={{ marginTop: 4 }} />
                        </View>
                        
                        <View style={styles.ticketColumnRight}>
                            <Typography variant="h2" style={[styles.bigTime, { textAlign: 'right' }]}>
                                {(() => {
                                    if (item.arrival?.time) return format(new Date(item.arrival.time), 'HH:mm');
                                    if (item.departure?.time && item.distance?.durationMinutes) {
                                        const arr = new Date(new Date(item.departure.time).getTime() + item.distance.durationMinutes * 60 * 1000);
                                        return format(arr, 'HH:mm');
                                    }
                                    return '--:--';
                                })()}
                            </Typography>
                            {(() => {
                                const toLoc = item.to || { city: item.to_city, wilayaId: item.to_wilaya_id };
                                const segments = (item.to_address || item.to_city || '').split(',');
                                let detectedCode = (toLoc.wilayaId || item.to_wilaya_id)?.toString();
                                if (segments.length > 1) {
                                    const afterComma = segments.slice(1).join(' ').toLowerCase();
                                    const matched = WILAYAS.find(w => afterComma.includes(w.name.toLowerCase()));
                                    if (matched) detectedCode = matched.code.toString();
                                }

                                const wilaya = WILAYAS.find(w => parseInt(w.code) === parseInt(detectedCode || ''));
                                const wilayaName = wilaya ? wilaya.name : (toLoc.city === 'Ma position actuelle' ? 'Position' : toLoc.city);
                                const rawCity = toLoc.city || item.to_city;
                                
                                const preciseName = (rawCity === 'Ma position actuelle' || !rawCity) ? null : rawCity;
                                const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                                
                                return (
                                    <View style={{ alignItems: 'flex-end', flex: 1 }}>
                                        <Typography variant="bodyBold" color={D.text} align="right">{wilayaName}</Typography>
                                        {showsPrecise && (
                                            <Typography variant="micro" color={D.muted} align="right" style={{ marginTop: -2 }}>
                                                ({preciseName})
                                            </Typography>
                                        )}
                                    </View>
                                );
                            })()}
                        </View>
                    </View>
                </View>

                {/* --- SEPARATEUR --- */}
                <View style={styles.separatorContainer}>
                    <View style={styles.notchLeft} />
                    <View style={styles.dashedLine} />
                    <View style={styles.notchRight} />
                </View>

                {/* --- PARTIE BASSE (STATS & ACTIONS) --- */}
                <View style={styles.ticketBottom}>
                    <View style={styles.detailsSection}>
                        <View style={styles.statBox}>
                            <Users size={18} color={D.muted} />
                            <Typography variant="captionBold" style={{ marginLeft: 6 }} color={D.text}>
                                {item.seats?.total - (item.seats?.available || 0)} / {item.seats?.total} passagers
                            </Typography>
                        </View>
                        <Typography variant="bodyBold" color={D.primary}>{item.pricing?.perSeat || item.price} DA</Typography>
                    </View>

                    <TouchableOpacity
                        style={styles.manageBtn}
                        onPress={() => navigation.navigate('TripManage', { tripId: item.id })}
                    >
                        <Typography variant="captionBold" color="#FFF">Gérer</Typography>
                        <ChevronRight size={16} color="#FFF" />
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.container}>
            {/* Fond Global */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {/* Header Fixe */}
            <View style={styles.headerWrapper}>
                <BlurBox intensity={90} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Mes Trajets</Typography>
                    <TouchableOpacity
                        style={styles.addBtn}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            navigation.navigate('PublishTrip');
                        }}
                    >
                        <Plus size={24} color="#FFF" />
                    </TouchableOpacity>
                </View>

                {/* Tabs */}
                <View style={styles.tabContainer}>
                    {TABS.map((tab, index) => (
                        <TouchableOpacity
                            key={tab}
                            style={[styles.tab]}
                            onPress={() => {
                                setActiveTab(index);
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            }}
                        >
                            <Typography
                                variant="bodyMedium"
                                style={{ fontWeight: activeTab === index ? '800' : '600' }}
                                color={activeTab === index ? D.primary : D.muted}
                            >
                                {tab}
                            </Typography>
                            {activeTab === index && (
                                <View style={styles.indicator} />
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
                        contentContainerStyle={styles.list}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={D.primary} />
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

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: D.bg,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: D.border,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.md,
    },
    addBtn: {
        width: 40, height: 40, borderRadius: 12,
        backgroundColor: D.primary,
        justifyContent: 'center', alignItems: 'center',
        ...shadows.md,
    },
    tabContainer: { flexDirection: 'row', paddingHorizontal: spacing.xl },
    tab: { paddingRight: spacing.xl, paddingVertical: spacing.md, position: 'relative' },
    indicator: {
        position: 'absolute', bottom: 0, left: 0, right: spacing.xl,
        height: 3, backgroundColor: D.primary, borderRadius: 2
    },
    list: { padding: spacing.xl, paddingBottom: 120 },

    ticketContainer: {
        backgroundColor: D.card,
        borderRadius: radius.xl,
        marginBottom: spacing.lg,
        ...shadows.lg,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: D.border,
    },
    ticketTop: {
        padding: spacing.lg,
    },
    ticketHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    dateBadge: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: D.dim,
        paddingHorizontal: 10, paddingVertical: 4,
        borderRadius: radius.full,
    },
    statusBadge: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 8, paddingVertical: 4,
        borderRadius: radius.full, borderWidth: 1,
    },
    ticketBody: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
    },
    ticketColumnLeft: {
        flex: 1.2,
        alignItems: 'flex-start',
    },
    ticketColumnRight: {
        flex: 1.2,
        alignItems: 'flex-end',
    },
    bigTime: {
        fontSize: 28,
        fontWeight: '900',
        color: D.text,
        lineHeight: 32,
    },
    connector: {
        alignItems: 'center',
        width: 60,
    },
    line: {
        width: '100%', height: 2, backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
        position: 'relative', borderRadius: 1,
    },
    dotStart: {
        position: 'absolute', left: 0, top: -3,
        width: 8, height: 8, borderRadius: 4,
        backgroundColor: D.card, borderWidth: 2, borderColor: isDark ? 'rgba(255,255,255,0.2)' : '#CBD5E1'
    },
    dotEnd: {
        position: 'absolute', right: 0, top: -3,
        width: 8, height: 8, borderRadius: 4,
        backgroundColor: D.primary, borderWidth: 2, borderColor: D.card
    },
    separatorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'relative',
        height: 20,
        backgroundColor: D.card,
        overflow: 'hidden',
    },
    notchLeft: {
        width: 20, height: 20, borderRadius: 10,
        backgroundColor: D.notch,
        position: 'absolute', left: -10,
    },
    notchRight: {
        width: 20, height: 20, borderRadius: 10,
        backgroundColor: D.notch,
        position: 'absolute', right: -10,
    },
    dashedLine: {
        flex: 1, height: 1,
        borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
        borderStyle: 'dashed', borderRadius: 1,
        marginHorizontal: 16,
    },
    ticketBottom: {
        padding: spacing.md,
        paddingHorizontal: spacing.lg,
        backgroundColor: D.footer,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    detailsSection: {
        flex: 1,
    },
    statBox: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 2,
    },
    manageBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.primary,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: radius.full,
        ...shadows.md,
    },
});

export default DriverTripsScreen;
