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
    ArrowRight,
    ChevronRight,
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { wilayasApi, tripsApi } from '../../services/api';
import { LoadingState } from '../../components/common/States';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';

const { width } = Dimensions.get('window');

// ── Palette (Nature Green - Light) ──────────────────────────────────────────

const C = {
    bg: '#F2F2F2',
    white: '#FFFFFF',
    primary: '#46C96B',
    primaryDim: 'rgba(70, 201, 107, 0.1)',
    ink: '#232323',
    sub: '#8E8E8E',
    border: 'rgba(0,0,0,0.05)',
    shadow: 'rgba(70, 201, 107, 0.2)',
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

            <View style={StyleSheet.absoluteFill}>
                <Image
                    source={require('../../Image/background.png')}
                    style={[styles.fullPageBackground, { opacity: 0.1 }]}
                    contentFit="cover"
                />
            </View>

            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
                scrollEventThrottle={16}
            >
                <View style={[styles.simpleHeader, { paddingTop: insets.top + 20 }]}>
                    <TouchableOpacity onPress={() => (navigation as any).openDrawer?.()} style={styles.menuBtn}>
                        <Menu size={24} color={C.ink} />
                    </TouchableOpacity>
                    <View style={styles.brandBadgeHeader}>
                        <Typography variant="h2" style={{ fontWeight: '900', color: C.ink }}>Voyage</Typography>
                        <Typography variant="caption" color={C.sub}>Wilaya (Inter-wilayas)</Typography>
                    </View>
                </View>

                {/* --- SEARCH CARD --- */}
                <View style={styles.searchCardContainer}>
                    <View style={styles.glassCard}>
                        <TouchableOpacity style={styles.inputRow} onPress={() => { setSelectionType('from'); setModalVisible(true); }}>
                            <View style={[styles.iconBox, { backgroundColor: 'rgba(56, 189, 248, 0.1)' }]}>
                                <MapPin size={20} color="#0EA5E9" strokeWidth={2.5} />
                            </View>
                            <View style={styles.inputTextContainer}>
                                <Typography variant="micro" color={C.sub} style={{ fontWeight: '700', marginBottom: 2 }}>DÉPART</Typography>
                                <Typography variant="bodyMedium" style={[styles.inputValue, !from && { color: C.sub }]}>
                                    {from ? from.name : "D'où partez-vous ?"}
                                </Typography>
                            </View>
                        </TouchableOpacity>

                        <View style={styles.dividerContainer}>
                            <View style={styles.dashedLine} />
                        </View>

                        <TouchableOpacity style={styles.inputRow} onPress={() => { setSelectionType('to'); setModalVisible(true); }}>
                            <View style={[styles.iconBox, { backgroundColor: 'rgba(74, 222, 128, 0.1)' }]}>
                                <MapPin size={20} color={C.primary} strokeWidth={2.5} />
                            </View>
                            <View style={styles.inputTextContainer}>
                                <Typography variant="micro" color={C.sub} style={{ fontWeight: '700', marginBottom: 2 }}>DESTINATION</Typography>
                                <Typography variant="bodyMedium" style={[styles.inputValue, !to && { color: C.sub }]}>
                                    {to ? to.name : "Où allez-vous ?"}
                                </Typography>
                            </View>
                        </TouchableOpacity>

                        <View style={styles.hDivider} />

                        <View style={styles.optionsRow}>
                            <TouchableOpacity style={styles.optionItem} onPress={() => setShowDatePicker(true)}>
                                <Calendar size={18} color={C.ink} style={{ marginRight: 8 }} />
                                <View>
                                    <Typography variant="micro" color={C.sub} style={{ fontWeight: '700' }}>DATE</Typography>
                                    <Typography variant="bodyMedium" style={{ fontWeight: '700', color: C.ink }}>{format(date, 'd MMM', { locale: fr })}</Typography>
                                </View>
                            </TouchableOpacity>

                            <View style={styles.vDivider} />

                            <TouchableOpacity style={styles.optionItem} onPress={() => setSeatsModalVisible(true)}>
                                <User size={18} color={C.ink} style={{ marginRight: 8 }} />
                                <View>
                                    <Typography variant="micro" color={C.sub} style={{ fontWeight: '700' }}>PLACES</Typography>
                                    <Typography variant="bodyMedium" style={{ fontWeight: '700', color: C.ink }}>{seats} passager{seats > 1 ? 's' : ''}</Typography>
                                </View>
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity style={styles.searchButtonLarge} onPress={handleSearch}>
                            <LinearGradient colors={[C.primary, '#3AB05C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.searchGradient}>
                                <Typography variant="bodyMedium" color="white" style={{ fontWeight: '800', marginRight: 8 }}>RECHERCHER</Typography>
                                <ArrowRight size={20} color="white" strokeWidth={2.5} />
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* --- POPULAR ROUTES --- */}
                <View style={styles.sectionWrap}>
                    <Typography variant="cardTitle" style={styles.sectionTitle}>Populaires</Typography>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.popularScroll}>
                        {(popularRoutes || []).map((route, idx) => (
                            <TouchableOpacity key={idx} style={styles.popularCardContainer} activeOpacity={0.9}>
                                <Image source={{ uri: route.image }} style={styles.popularImg} contentFit="cover" />
                                <LinearGradient colors={['transparent', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} />
                                <View style={styles.popularDetailsOverlay}>
                                    <Typography variant="bodyMedium" style={{ fontWeight: '900', color: 'white' }}>{route.from} → {route.to}</Typography>
                                    <View style={styles.priceTag}>
                                        <Typography variant="micro" style={{ fontWeight: '900', color: C.primary }}>DÈS {route.price} DA</Typography>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {/* --- LIVE FEED --- */}
                <View style={styles.sectionWrap}>
                    <View style={styles.liveHeaderRow}>
                        <Typography variant="cardTitle" style={styles.sectionTitle}>Départs imminents</Typography>
                        <View style={styles.liveIndicator}>
                            <View style={styles.pulseDot} />
                            <Typography variant="micro" style={{ color: colors.danger, fontWeight: '800' }}>LIVE</Typography>
                        </View>
                    </View>

                    <View style={styles.liveFeed}>
                        {(recentTrips || []).map((trip: any) => (
                            <TouchableOpacity key={trip.id} activeOpacity={0.9} onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })} style={styles.liveCardWrap}>
                                <View style={styles.liveCardContent}>
                                    <View style={styles.liveTop}>
                                        <View style={styles.liveDriver}>
                                            <Image source={{ uri: trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.firstName}` }} style={styles.liveAvatar} />
                                            <View style={{ marginLeft: 10 }}>
                                                <Typography variant="bodyBold" color={C.ink}>{trip.driver?.firstName}</Typography>
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <Star size={12} fill={colors.warning} color={colors.warning} />
                                                    <Typography variant="micro" color={C.sub} style={{ marginLeft: 4 }}>4.9</Typography>
                                                </View>
                                            </View>
                                        </View>
                                        <Typography variant="h3" style={{ color: C.primary, fontWeight: '900' }}>{trip.price} <Typography variant="micro" color={C.primary}>DA</Typography></Typography>
                                    </View>

                                    <View style={styles.liveRoute}>
                                        <View style={{ flex: 1 }}>
                                            <Typography variant="bodyBold">{trip.from?.city || 'Alger'}</Typography>
                                            <Typography variant="micro" color={C.sub}>Départ</Typography>
                                        </View>
                                        <ArrowRight size={16} color={C.primary} style={{ marginHorizontal: 12 }} />
                                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                            <Typography variant="bodyBold" align="right">{trip.to?.city || 'Oran'}</Typography>
                                            <Typography variant="micro" color={C.sub} align="right">Arrivée</Typography>
                                        </View>
                                    </View>

                                    <View style={styles.liveFooter}>
                                        <View style={styles.vehicleChip}>
                                            <Typography variant="micro" style={{ fontWeight: '700', color: C.sub }}>{trip.vehicle?.model || 'Berline'}</Typography>
                                        </View>
                                        <View style={styles.reserveAction}>
                                            <Typography variant="captionBold" color={C.primary} style={{ marginRight: 4 }}>Réserver</Typography>
                                            <ChevronRight size={16} color={C.primary} />
                                        </View>
                                    </View>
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
                            <X size={24} color={C.ink} />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.modalSearch}>
                        <Search size={20} color={C.sub} />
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
                                    <View style={styles.wilayaNames}><Typography variant="bodyBold">{item.name}</Typography><Typography variant="caption" color={C.sub}>{item.name_ar}</Typography></View>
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
                                <X size={20} color={C.sub} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.seatsCounter}>
                            <TouchableOpacity style={[styles.counterBtn, seats <= 1 && styles.counterBtnDisabled]} onPress={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1}>
                                <Minus size={24} color={seats <= 1 ? C.border : C.primary} />
                            </TouchableOpacity>
                            <View style={styles.seatsDisplay}>
                                <Typography variant="hero" color={C.primary} style={{ fontSize: 48, fontWeight: '900' }}>{seats}</Typography>
                                <Typography variant="caption" color={C.sub} style={{ fontWeight: '700' }}>passager(s)</Typography>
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
    fullPageBackground: { ...StyleSheet.absoluteFillObject, opacity: 0.05 },
    scrollContent: { paddingBottom: 100 },
    simpleHeader: { paddingHorizontal: 24, marginBottom: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
    brandBadgeHeader: { flex: 1 },
    menuBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.white, justifyContent: 'center', alignItems: 'center', ...shadows.sm },
    searchCardContainer: { paddingHorizontal: 24 },
    glassCard: {
        padding: 20, borderRadius: 24, backgroundColor: C.white,
        borderWidth: 1, borderColor: '#fff',
        ...shadows.lg, shadowColor: C.primary, shadowOpacity: 0.1
    },
    inputRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
    iconBox: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    inputTextContainer: { flex: 1 },
    inputValue: { fontWeight: '700', color: C.ink, fontSize: 16 },
    dividerContainer: { paddingLeft: 48 },
    dashedLine: { height: 1.5, width: '100%', borderBottomWidth: 1.5, borderColor: 'rgba(0,0,0,0.05)', borderStyle: 'dashed' },
    hDivider: { height: 1, backgroundColor: 'rgba(0,0,0,0.05)', marginVertical: 12 },
    optionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
    optionItem: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    vDivider: { width: 1, height: 36, backgroundColor: 'rgba(0,0,0,0.05)', marginHorizontal: 20 },
    searchButtonLarge: { marginTop: 20, borderRadius: 18, overflow: 'hidden', ...shadows.md },
    searchGradient: { paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
    sectionWrap: { marginTop: 32 },
    sectionTitle: { fontWeight: '800', fontSize: 22, paddingHorizontal: 24, color: C.ink, marginBottom: 16 },
    popularScroll: { paddingHorizontal: 24, gap: 16, paddingBottom: 10 },
    popularCardContainer: { width: 200, height: 140, borderRadius: 24, overflow: 'hidden', ...shadows.md },
    popularImg: { ...StyleSheet.absoluteFillObject },
    popularDetailsOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, gap: 4 },
    priceTag: { backgroundColor: C.white, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    liveHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 24 },
    liveIndicator: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(225, 29, 72, 0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    pulseDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger, marginRight: 6 },
    liveFeed: { paddingHorizontal: 24, gap: 12 },
    liveCardWrap: { backgroundColor: C.white, borderRadius: 24, borderWidth: 1, borderColor: '#fff', ...shadows.md },
    liveCardContent: { padding: 16 },
    liveTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    liveDriver: { flexDirection: 'row', alignItems: 'center' },
    liveAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg },
    liveRoute: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.02)', padding: 12, borderRadius: 16, marginBottom: 16 },
    liveFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    vehicleChip: { backgroundColor: 'rgba(0,0,0,0.04)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
    reserveAction: { flexDirection: 'row', alignItems: 'center' },
    modalContainer: { flex: 1, backgroundColor: C.bg },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24 },
    closeBtn: { padding: 8, backgroundColor: C.white, borderRadius: 14, ...shadows.sm },
    modalSearch: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, marginHorizontal: 24, padding: 14, borderRadius: 16, ...shadows.sm },
    modalInput: { flex: 1, marginLeft: 10, fontSize: 16, color: C.ink, fontWeight: '600' },
    wilayaList: { padding: 24 },
    wilayaItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
    wilayaIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center' },
    wilayaNames: { flex: 1, marginLeft: 16 },
    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    seatsModal: { backgroundColor: C.white, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
    seatsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    closeBtnSmall: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' },
    seatsCounter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 32 },
    counterBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(0,0,0,0.03)', justifyContent: 'center', alignItems: 'center' },
    counterBtnDisabled: { opacity: 0.2 },
    seatsDisplay: { alignItems: 'center' },
    footerSpace: { height: 120 },
});

export default VoyageSearchScreen;
