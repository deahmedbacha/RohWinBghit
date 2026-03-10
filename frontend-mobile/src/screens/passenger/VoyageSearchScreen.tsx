/**
 * VoyageSearchScreen.tsx
 * Inter-wilaya search screen migrated to "Nature Green" (Light Mode).
 */

import React, { useState, useRef, useMemo } from 'react';
import {
    StyleSheet,
    View,
    TouchableOpacity,
    ScrollView,
    Animated,
    Dimensions,
    Platform,
    Modal,
    TextInput,
    FlatList,
    StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
    Menu,
    Search,
    MapPin,
    Calendar,
    Star,
    X,
    Minus,
    Plus,
    User,
    Users,
    ArrowUpDown,
    Circle,
    ArrowRight,
    ChevronRight,
    Bus,
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDateDDMonth } from '../../utils/date';
import { wilayasApi, tripsApi } from '../../services/api';
import { LoadingState } from '../../components/common/States';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { VerificationBanner } from '../../components/shared/VerificationBanner';

const { width, height } = Dimensions.get('window');

// ── Palette (Nature Green - Light) ──────────────────────────────────────────

const C = {
    bg: '#F2F2F2',
    white: '#FFFFFF',
    primary: '#46C96B',
    secondary: '#D0F2DA',
    slate: '#8E8E8E',
    slateLight: '#8E8E8E',
    dark: '#232323',
    navy: '#232323',
    border: '#D0F2DA',
    inputBg: '#FFFFFF',
    teal: '#46C96B',
    aceTeal: '#46C96B',
};

const VoyageSearchScreen = () => {
    const navigation = useNavigation<any>();
    const user = useAuthStore((state) => state.user);
    const insets = useSafeAreaInsets();

    const [from, setFrom] = useState<any>(null);
    const [to, setTo] = useState<any>(null);
    const [date, setDate] = useState(new Date());
    const [seats, setSeats] = useState(1);
    const [modalVisible, setModalVisible] = useState(false);
    const [selectionType, setSelectionType] = useState<'from' | 'to'>('from');
    const [searchQuery, setSearchQuery] = useState('');
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [seatsModalVisible, setSeatsModalVisible] = useState(false);

    const scrollY = useRef(new Animated.Value(0)).current;

    const { data: recentTrips } = useQuery({
        queryKey: ['recent-trips'],
        queryFn: async () => {
            const res = await tripsApi.search({ limit: 3 });
            const data = res.data?.data || res.data;
            return Array.isArray(data) ? data : [];
        }
    });

    const { data: wilayasData, isLoading: leadsWilayas } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => {
            const res = await wilayasApi.getAll();
            const data = res.data?.data || res.data;
            return Array.isArray(data) ? data : [];
        },
    });

    const filteredWilayas = useMemo(() => {
        if (!wilayasData) return [];
        return wilayasData.filter((w: any) =>
            w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            w.name_ar?.includes(searchQuery)
        );
    }, [wilayasData, searchQuery]);

    const selectWilaya = (wilaya: any) => {
        if (selectionType === 'from') setFrom(wilaya);
        else setTo(wilaya);
        setModalVisible(false);
        setSearchQuery('');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const handleSearch = () => {
        if (!from || !to) {
            setModalVisible(true);
            return;
        }
        navigation.navigate('SearchResults', { from, to, date: format(date, 'yyyy-MM-dd'), seats });
    };

    const popularRoutes = [
        { from: 'Alger', to: 'Oran', price: '2500', image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400' },
        { from: 'Alger', to: 'Annaba', price: '2800', image: 'https://images.unsplash.com/photo-1540339832862-4745199bb41f?w=400' },
        { from: 'Oran', to: 'Setif', price: '2200', image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400' },
    ];

    return (
        <View style={styles.mainContainer}>
            <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

            {/* ── PREMIUM BACKGROUND LAYERS ── */}
            <View style={StyleSheet.absoluteFill}>
                <View style={[StyleSheet.absoluteFill, { backgroundColor: '#F8FAF9' }]} />
                <Image
                    source={require('../../Image/background.png')}
                    style={[StyleSheet.absoluteFill, { opacity: 0.25 }]}
                    contentFit="cover"
                />
                <LinearGradient
                    colors={['rgba(248,250,249,0)', 'rgba(242,242,242,0.5)']}
                    style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 250 }}
                />
            </View>

            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
                scrollEventThrottle={16}
            >
                <View style={[styles.newHeader, { paddingTop: insets.top + 10 }]}>
                    <View style={styles.headerBrand}>
                        <View style={styles.logoBox}>
                            <Bus size={22} color="white" strokeWidth={3} />
                        </View>
                        <View>
                            <Typography variant="h3" style={{ color: C.dark, fontWeight: '900', lineHeight: 22 }}>RohWinBghit</Typography>
                            <Typography variant="micro" style={{ color: C.slateLight, fontWeight: '600' }}>Voyagez intelligemment</Typography>
                        </View>
                    </View>
                    <TouchableOpacity style={styles.profileBtn}>
                        <Image
                            source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.firstName}&background=da0b2e&color=fff` }}
                            style={styles.avatarImg}
                        />
                    </TouchableOpacity>
                </View>

                {/* --- VERIFICATION BANNER --- */}
                <VerificationBanner />

                {/* --- SEARCH CARD --- */}

                <View style={styles.searchCardContainer}>
                    <View style={styles.premiumCard}>


                        <View style={styles.inputStack}>
                            {/* FROM */}
                            <View style={styles.locationRow}>
                                <View style={styles.iconColumn}>
                                    <Circle size={18} color={C.primary} strokeWidth={3} />
                                    <View style={styles.verticalLine} />
                                </View>
                                <TouchableOpacity
                                    style={styles.locationTextContainer}
                                    onPress={() => { setSelectionType('from'); setModalVisible(true); }}
                                >
                                    <Typography variant="micro" style={styles.inputLabel}>POINT DE DÉPART</Typography>
                                    <Typography variant="bodyBold" style={[styles.valTextLarge, !from && { color: C.slateLight }]}>
                                        {from ? from.name : "D'où partez-vous ?"}
                                    </Typography>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.floatSwapBtn}
                                    onPress={() => {
                                        const temp = from;
                                        setFrom(to);
                                        setTo(temp);
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                    }}
                                >
                                    <ArrowUpDown size={20} color="white" />
                                </TouchableOpacity>
                            </View>

                            {/* TO */}
                            <View style={styles.locationRow}>
                                <View style={styles.iconColumn}>
                                    <MapPin size={22} color={C.primary} strokeWidth={2.5} />
                                </View>
                                <TouchableOpacity
                                    style={styles.locationTextContainer}
                                    onPress={() => { setSelectionType('to'); setModalVisible(true); }}
                                >
                                    <Typography variant="micro" style={styles.inputLabel}>DESTINATION</Typography>
                                    <Typography variant="bodyBold" style={[styles.valTextLarge, !to && { color: C.slateLight }]}>
                                        {to ? to.name : "Où allez-vous ?"}
                                    </Typography>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.dividerLarge} />

                            {/* DATE & SEATS */}
                            <View style={styles.bottomInputsRow}>
                                <TouchableOpacity style={styles.bottomInput} onPress={() => setShowDatePicker(true)}>
                                    <Calendar size={22} color={C.primary} style={styles.bottomIcon} />
                                    <Typography variant="bodyBold" style={styles.bottomValText}>
                                        {format(date, 'd MMM', { locale: fr })}
                                    </Typography>
                                </TouchableOpacity>

                                <View style={styles.verticalDivider} />

                                <TouchableOpacity style={styles.bottomInput} onPress={() => setSeatsModalVisible(true)}>
                                    <Users size={22} color={C.primary} style={styles.bottomIcon} />
                                    <Typography variant="bodyBold" style={styles.bottomValText}>
                                        {seats} {seats > 1 ? 'pers.' : 'pers.'}
                                    </Typography>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <TouchableOpacity style={styles.natureSearchBtn} onPress={handleSearch}>
                            <Search size={22} color="white" style={{ marginRight: 10 }} />
                            <Typography variant="bodyBold" color="white" style={{ fontSize: 18 }}>Rechercher</Typography>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* --- ECONOMIC TICKETS TEASER --- */}
                <View style={styles.sectionWrap}>
                    <View style={{ paddingHorizontal: 24, marginBottom: 16 }}>
                        <Typography variant="cardTitle" style={{ color: C.dark, fontWeight: '900' }}>Billets de bus économiques</Typography>
                        <Typography variant="micro" style={{ color: C.slateLight, fontWeight: '600' }}>De {from?.name || 'Alger'} à {to?.name || 'Oran'}</Typography>
                    </View>

                    <View style={styles.ticketTeaserCard}>
                        <View style={styles.ticketLeft}>
                            <Typography variant="micro" style={styles.teaserLabel}>MOINS CHER</Typography>
                            <View style={styles.priceRow}>
                                <Typography variant="h2" style={{ color: C.dark, fontWeight: '900' }}>1,200</Typography>
                                <Typography variant="captionBold" style={{ color: C.dark, marginTop: 10 }}>DA</Typography>
                            </View>
                            <View style={styles.tealAction}>
                                <Typography variant="micro" style={{ color: C.teal, fontWeight: '800' }}>Trouver billet</Typography>
                            </View>
                        </View>
                        <View style={styles.ticketDivider} />
                        <View style={styles.ticketRight}>
                            <Typography variant="micro" style={styles.teaserLabel}>MOYENNE</Typography>
                            <View style={styles.priceRow}>
                                <Typography variant="h2" style={{ color: C.slateLight, fontWeight: '900' }}>1,450</Typography>
                                <Typography variant="captionBold" style={{ color: C.slateLight, marginTop: 10 }}>DA</Typography>
                            </View>
                            <Typography variant="micro" style={{ color: C.slateLight, opacity: 0.7 }}>Réservez en avance pour un meilleur tarif</Typography>
                        </View>
                    </View>
                </View>

                {/* --- LIVE FEED --- */}
                <View style={styles.sectionWrap}>
                    <View style={styles.liveHeaderRow}>
                        <Typography variant="bodyBold" style={{ color: C.navy, fontSize: 18 }}>Départs imminents</Typography>
                        <TouchableOpacity>
                            <Typography variant="micro" style={{ color: C.primary, fontWeight: '800' }}>Voir tout</Typography>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.liveFeed}>
                        {(recentTrips || []).map((trip: any) => (
                            <TouchableOpacity
                                key={trip.id}
                                activeOpacity={0.9}
                                onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })}
                                style={styles.premiumLiveCard}
                            >
                                {/* Premium Badge with Price */}
                                {(() => {
                                    const price = trip.price ?? trip.pricing?.perSeat;
                                    const isCancelled = trip.status === 'cancelled';
                                    const isDisabled = ((trip.available_seats ?? trip.seats?.available ?? 0) <= 0) || trip.status === 'completed' || isCancelled;

                                    return (
                                        <View style={[
                                            styles.premiumBadge,
                                            isDisabled && { backgroundColor: isCancelled ? '#FEE2E2' : '#F1F5F9' }
                                        ]}>
                                            <Typography variant="captionBold" style={[
                                                styles.premiumBadgeText,
                                                { color: isCancelled ? '#EF4444' : isDisabled ? C.slate : '#46C96B' }
                                            ]}>
                                                {isCancelled ? 'ANNULÉ' : isDisabled ? 'COMPLET' : `${Number(price || 0).toFixed(2)} DA`}
                                            </Typography>
                                        </View>
                                    );
                                })()}

                                {/* Driver Info */}
                                <View style={styles.driverSection}>
                                    <View style={styles.driverAvatarSquare}>
                                        <Image
                                            source={{ uri: trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.firstName}` }}
                                            style={styles.fullImage}
                                        />
                                    </View>
                                    <View>
                                        <Typography variant="bodyBold" style={{ color: C.navy }}>{trip.driver?.firstName} {trip.driver?.lastName?.charAt(0) || ''}.</Typography>
                                        <View style={styles.ratingRow}>
                                            <Star size={14} fill="#FACC15" color="#FACC15" />
                                            <Typography variant="micro" style={styles.ratingText}>4.9 • {trip.vehicle?.model || 'Hyundai Tucson'}</Typography>
                                        </View>
                                    </View>
                                </View>

                                {/* Route Visualization */}
                                <View style={styles.routeVizRow}>
                                    <View style={styles.routePoint}>
                                        <View style={styles.dateBadge}>
                                            <Typography variant="micro" style={styles.dateBadgeText}>
                                                {formatDateDDMonth(trip.departure_time || trip.departure?.time)}
                                            </Typography>
                                        </View>
                                        <Typography variant="h3" style={styles.timeText}>
                                            {(() => {
                                                const raw = trip.departure?.time || trip.departure_time;
                                                try { return raw ? format(new Date(raw), 'HH:mm') : '--:--'; } catch { return '--:--'; }
                                            })()}
                                        </Typography>
                                        <Typography variant="micro" style={styles.cityText}>
                                            {trip.from?.city || trip.from_city || 'Départ'}
                                        </Typography>
                                    </View>

                                    <View style={styles.timelineContainer}>
                                        <View style={styles.durationBadge}>
                                            <Typography variant="micro" style={styles.durationText}>
                                                {(() => {
                                                    const mins = trip.distance?.durationMinutes || trip.durationMinutes;
                                                    if (!mins) return 'Trajet';
                                                    const h = Math.floor(mins / 60);
                                                    const m = mins % 60;
                                                    return h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ''}` : `${m}m`;
                                                })()}
                                            </Typography>
                                        </View>
                                        <View style={styles.timelineLine}>
                                            <View style={styles.timelineDotLeft} />
                                            <View style={styles.timelineDotRight} />
                                        </View>
                                    </View>

                                    <View style={styles.routePoint}>
                                        <Typography variant="h3" style={styles.timeText}>
                                            {(() => {
                                                const arrRaw = trip.arrival?.time || trip.estimatedArrival;
                                                if (arrRaw) {
                                                    try { return format(new Date(arrRaw), 'HH:mm'); } catch { }
                                                }
                                                // Auto-compute from departure + duration
                                                const depRaw = trip.departure?.time || trip.departure_time;
                                                const mins = trip.distance?.durationMinutes || trip.durationMinutes;
                                                if (depRaw && mins) {
                                                    try {
                                                        const arr = new Date(new Date(depRaw).getTime() + mins * 60000);
                                                        return format(arr, 'HH:mm');
                                                    } catch { }
                                                }
                                                return '--:--';
                                            })()}
                                        </Typography>
                                        <Typography variant="micro" style={[styles.cityText, { textAlign: 'right' }]}>
                                            {trip.to?.city || trip.to_city || 'Arrivée'}
                                        </Typography>
                                    </View>
                                </View>

                                {/* Footer: Seats and Price */}
                                <View style={styles.cardFooterPremium}>
                                    <View style={styles.seatsRow}>
                                        <View style={[
                                            styles.seatIndicatorActive,
                                            ((trip.available_seats ?? trip.seats?.available ?? 0) <= 0 || trip.status === 'completed' || trip.status === 'cancelled') && { backgroundColor: trip.status === 'cancelled' ? '#FEE2E2' : C.slateLight }
                                        ]}>
                                            <Typography variant="micro" style={[styles.seatCountText, trip.status === 'cancelled' && { color: '#EF4444' }]}>
                                                {trip.status === 'cancelled' ? '!' : (trip.available_seats ?? trip.seats?.available ?? 0)}
                                            </Typography>
                                        </View>
                                        <Typography variant="micro" style={{
                                            color: trip.status === 'cancelled' ? '#EF4444' : ((trip.available_seats ?? trip.seats?.available ?? 0) <= 0 || trip.status === 'completed') ? C.slateLight : C.slate,
                                            marginLeft: 4,
                                            fontWeight: trip.status === 'cancelled' ? 'bold' : 'normal'
                                        }}>
                                            {trip.status === 'cancelled' ? 'Annulé' : ((trip.available_seats ?? trip.seats?.available ?? 0) <= 0 || trip.status === 'completed') ? 'Complet' : 'places dispo.'}
                                        </Typography>
                                    </View>

                                    <TouchableOpacity
                                        style={[
                                            styles.reserveBtnHtml,
                                            ((trip.available_seats ?? trip.seats?.available ?? 0) <= 0 || trip.status === 'completed' || trip.status === 'cancelled') && { backgroundColor: trip.status === 'cancelled' ? '#FEE2E2' : '#CBD5E1' }
                                        ]}
                                        disabled={(trip.available_seats ?? trip.seats?.available ?? 0) <= 0 || trip.status === 'completed' || trip.status === 'cancelled'}
                                        onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })}
                                    >
                                        <Typography variant="micro" style={[styles.reserveBtnText, trip.status === 'cancelled' && { color: '#EF4444' }]}>
                                            {trip.status === 'cancelled' ? 'Annulé' : ((trip.available_seats ?? trip.seats?.available ?? 0) <= 0 || trip.status === 'completed') ? 'Complet' : 'Réserver'}
                                        </Typography>
                                    </TouchableOpacity>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View style={styles.footerSpace} />
            </Animated.ScrollView>

            {/* MODALS */}
            <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
                <View style={styles.modalContainer}>
                    <View style={styles.modalHeader}>
                        <Typography variant="h3" style={{ fontWeight: '800' }}>{selectionType === 'from' ? 'Départ' : 'Destination'}</Typography>
                        <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                            <X size={24} color={C.dark} />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.modalSearch}>
                        <Search size={20} color={C.slate} />
                        <TextInput style={styles.modalInput} placeholder="Chercher une wilaya..." value={searchQuery} onChangeText={setSearchQuery} autoFocus />
                    </View>
                    {leadsWilayas ? <LoadingState /> : (
                        <FlatList
                            data={filteredWilayas}
                            keyExtractor={(item) => item.code}
                            contentContainerStyle={styles.wilayaList}
                            renderItem={({ item }) => (
                                <TouchableOpacity style={styles.wilayaItem} onPress={() => selectWilaya(item)}>
                                    <View style={styles.wilayaIcon}><Typography variant="bodyBold" color={C.primary}>{item.code}</Typography></View>
                                    <View style={styles.wilayaNames}><Typography variant="bodyBold">{item.name}</Typography><Typography variant="caption" color={C.slate}>{item.name_ar}</Typography></View>
                                    <ChevronRight size={20} color={colors.border} />
                                </TouchableOpacity>
                            )}
                        />
                    )}
                </View>
            </Modal>

            <Modal visible={seatsModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <BlurView intensity={20} style={StyleSheet.absoluteFill} tint="dark" />
                    <View style={styles.seatsModal}>
                        <View style={styles.seatsHeader}>
                            <Typography variant="cardTitle" style={{ fontWeight: '800' }}>Nombre de places</Typography>
                            <TouchableOpacity onPress={() => setSeatsModalVisible(false)} style={styles.closeBtnSmall}>
                                <X size={20} color={C.slate} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.seatsCounter}>
                            <TouchableOpacity style={[styles.counterBtn, seats <= 1 && styles.counterBtnDisabled]} onPress={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1}>
                                <Minus size={24} color={seats <= 1 ? C.border : C.primary} />
                            </TouchableOpacity>
                            <View style={styles.seatsDisplay}>
                                <Typography variant="hero" color={C.primary} style={{ fontSize: 48, fontWeight: '900' }}>{seats}</Typography>
                                <Typography variant="caption" color={C.slate} style={{ fontWeight: '700' }}>passager(s)</Typography>
                            </View>
                            <TouchableOpacity style={[styles.counterBtn, seats >= 8 && styles.counterBtnDisabled]} onPress={() => setSeats(Math.min(8, seats + 1))} disabled={seats >= 8}>
                                <Plus size={24} color={seats >= 8 ? C.border : C.primary} />
                            </TouchableOpacity>
                        </View>
                        <Button title="Valider" onPress={() => setSeatsModalVisible(false)} style={{ height: 56 }} variant="primary" />
                    </View>
                </View>
            </Modal>

            {showDatePicker && (
                <DateTimePicker
                    value={date}
                    mode="date"
                    display="default"
                    onChange={(event, selectedDate) => {
                        setShowDatePicker(false);
                        if (selectedDate) setDate(selectedDate);
                    }}
                    minimumDate={new Date()}
                />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    mainContainer: { flex: 1, backgroundColor: C.bg },
    scrollContent: { paddingBottom: 120 },

    // Header
    newHeader: {
        paddingHorizontal: 24,
        paddingBottom: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    logoBox: {
        width: 44, height: 44,
        backgroundColor: C.primary,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm
    },
    profileBtn: {
        width: 44, height: 44,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: '#FFF',
        ...shadows.sm,
        overflow: 'hidden'
    },
    avatarImg: { width: '100%', height: '100%' },

    // Search Card
    searchCardContainer: { paddingHorizontal: 24, marginTop: 10 },
    premiumCard: {
        backgroundColor: '#FFF',
        borderRadius: 32,
        padding: 24,
        ...shadows.lg,
        shadowColor: '#000',
        shadowOpacity: 0.05,
    },
    inputStack: { gap: 12 },
    natureSearchBtn: {
        backgroundColor: C.primary,
        height: 64,
        borderRadius: 32,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 32,
        ...shadows.md,
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        position: 'relative',
        minHeight: 70,
    },
    iconColumn: {
        width: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    verticalLine: {
        position: 'absolute',
        top: 45,
        bottom: -25,
        width: 1,
        backgroundColor: C.border,
        left: 19.5,
    },
    locationTextContainer: {
        flex: 1,
        marginLeft: 10,
        justifyContent: 'center',
    },
    inputLabel: {
        color: C.primary,
        fontWeight: '800',
        letterSpacing: 1,
        marginBottom: 4,
    },
    valTextLarge: {
        fontSize: 20,
        color: C.dark,
        fontWeight: '700',
    },
    floatSwapBtn: {
        position: 'absolute',
        right: 0,
        top: '50%',
        marginTop: 15,
        width: 54,
        height: 54,
        borderRadius: 27,
        backgroundColor: C.primary,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.md,
        borderWidth: 4,
        borderColor: '#FFF',
        zIndex: 10,
    },
    dividerLarge: {
        height: 1,
        backgroundColor: C.border,
        marginVertical: 24,
    },
    bottomInputsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 8,
    },
    bottomInput: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    bottomIcon: {
        marginRight: 12,
    },
    bottomValText: {
        fontSize: 18,
        color: C.dark,
        fontWeight: '800',
    },
    verticalDivider: {
        width: 1,
        height: 30,
        backgroundColor: C.border,
        marginHorizontal: 16,
    },

    // Ticket Teaser
    ticketTeaserCard: {
        marginHorizontal: 24,
        backgroundColor: '#FFF',
        borderRadius: 32,
        flexDirection: 'row',
        padding: 4,
        borderWidth: 1,
        borderColor: C.border,
        ...shadows.sm,
    },
    ticketLeft: { flex: 1, padding: 20 },
    ticketRight: { flex: 1, padding: 20 },
    ticketDivider: { width: 1, backgroundColor: C.border, marginVertical: 15 },
    teaserLabel: { color: C.slateLight, fontWeight: '800', marginBottom: 4 },
    priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 12 },
    tealAction: {
        backgroundColor: 'rgba(137, 212, 161, 0.1)',
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(137, 212, 161, 0.2)',
    },

    // Section Styles
    sectionWrap: { marginTop: 32 },
    liveHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        marginBottom: 16,
    },
    liveFeed: { gap: 16, paddingHorizontal: 24 },

    // Premium Live Card Styles
    premiumLiveCard: {
        backgroundColor: '#FFF',
        borderRadius: 24,
        padding: 20,
        borderWidth: 1,
        borderColor: '#F1F5F9', // border-slate-100
        ...shadows.md,
        overflow: 'hidden',
        position: 'relative',
    },
    premiumBadge: {
        position: 'absolute',
        top: 0,
        right: 0,
        backgroundColor: '#D0F2DA',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderBottomLeftRadius: 24,
        zIndex: 10,
    },
    premiumBadgeText: {
        color: '#166534', // Darker green
        fontWeight: '900',
        fontSize: 16,
    },
    driverSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginBottom: 24,
    },
    driverAvatarSquare: {
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: '#F1F5F9',
        overflow: 'hidden',
    },
    fullImage: {
        width: '100%',
        height: '100%',
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 4,
    },
    ratingText: {
        color: C.slate,
        fontSize: 11,
        fontWeight: '600',
    },
    routeVizRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    routePoint: {
        alignItems: 'center',
    },
    timeText: {
        color: C.navy,
        fontWeight: '900',
        fontSize: 18,
    },
    cityText: {
        color: C.slate,
        fontWeight: '700',
        fontSize: 10,
        textTransform: 'uppercase',
        marginTop: 4,
    },
    timelineContainer: {
        flex: 1,
        paddingHorizontal: 16,
        alignItems: 'center',
    },
    durationBadge: {
        backgroundColor: '#D0F2DA',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 100,
        marginBottom: 8,
    },
    durationText: {
        color: '#46C96B',
        fontWeight: '800',
        fontSize: 10,
    },
    timelineLine: {
        width: '100%',
        height: 2,
        backgroundColor: C.secondary,
        position: 'relative',
    },
    timelineDotLeft: {
        position: 'absolute',
        left: -4,
        top: -3,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: C.navy,
    },
    timelineDotRight: {
        position: 'absolute',
        right: -4,
        top: -3,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#FFF',
        borderWidth: 2,
        borderColor: C.navy,
    },
    cardFooterPremium: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#F8FAFC',
    },
    seatsRow: {
        flexDirection: 'row',
        gap: 4,
    },
    seatIndicatorActive: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: C.navy,
        justifyContent: 'center',
        alignItems: 'center',
    },
    seatIndicatorEmpty: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: C.secondary,
        justifyContent: 'center',
        alignItems: 'center',
    },
    seatCountText: {
        color: '#FFF',
        fontWeight: '800',
        fontSize: 10,
    },
    priceActionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    priceItalic: {
        color: C.navy,
        fontWeight: '900',
        fontStyle: 'italic',
        fontSize: 20,
    },
    reserveBtnHtml: {
        backgroundColor: C.navy,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 12,
    },
    reserveBtnText: {
        color: '#FFF',
        fontWeight: '800',
    },

    // Modal Styles
    modalContainer: { flex: 1, backgroundColor: C.bg },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24 },
    closeBtn: { padding: 8, backgroundColor: '#FFF', borderRadius: 14, ...shadows.sm },
    modalSearch: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', marginHorizontal: 24, padding: 14, borderRadius: 16, ...shadows.sm },
    modalInput: { flex: 1, marginLeft: 10, fontSize: 16, color: C.navy, fontWeight: '600' },
    wilayaList: { padding: 24 },
    wilayaItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
    wilayaIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.secondary, justifyContent: 'center', alignItems: 'center' },
    wilayaNames: { flex: 1, marginLeft: 16 },
    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    seatsModal: { backgroundColor: '#FFF', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
    seatsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    closeBtnSmall: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' },
    seatsCounter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 32 },
    counterBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(0,0,0,0.03)', justifyContent: 'center', alignItems: 'center' },
    counterBtnDisabled: { opacity: 0.2 },
    seatsDisplay: { alignItems: 'center' },
    footerSpace: { height: 120 },
    dateBadge: {
        backgroundColor: '#F1F5F9',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        marginBottom: 4,
        alignSelf: 'flex-start',
    },
    dateBadgeText: {
        color: '#64748B',
        fontWeight: '600',
        textTransform: 'capitalize',
    },
});

export default VoyageSearchScreen;
