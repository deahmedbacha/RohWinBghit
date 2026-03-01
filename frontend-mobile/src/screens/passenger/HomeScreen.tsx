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
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Search,
  MapPin,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Star,
  X,
  Minus,
  Plus,
  User,
  Clock,
  ArrowRight,
  ChevronRight,
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Imports de tes services et composants existants
import { wilayasApi, tripsApi } from '../../services/api';
import { LoadingState } from '../../components/common/States';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';

const { width } = Dimensions.get('window');

const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const user = useAuthStore((state) => state.user);
  const insets = useSafeAreaInsets();

  // --- States ---
  const [from, setFrom] = useState<any>(null);
  const [to, setTo] = useState<any>(null);
  const [date, setDate] = useState(new Date());
  const [seats, setSeats] = useState(1);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectionType, setSelectionType] = useState<'from' | 'to'>('from');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [seatsModalVisible, setSeatsModalVisible] = useState(false);

  // --- Animation ---
  const scrollY = useRef(new Animated.Value(0)).current;

  // --- Data Fetching ---
  const { data: recentTrips } = useQuery({
    queryKey: ['recent-trips'],
    queryFn: async () => {
      const res = await tripsApi.search({ limit: 3 });
      return res.data.data;
    }
  });

  const { data: wilayasData, isLoading: leadsWilayas } = useQuery({
    queryKey: ['wilayas'],
    queryFn: async () => {
      const res = await wilayasApi.getAll();
      return res.data.data;
    },
  });

  const filteredWilayas = useMemo(() => {
    if (!wilayasData) return [];
    return wilayasData.filter((w: any) =>
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.name_ar?.includes(searchQuery)
    );
  }, [wilayasData, searchQuery]);

  // --- Handlers ---
  const selectWilaya = (wilaya: any) => {
    if (selectionType === 'from') setFrom(wilaya);
    else setTo(wilaya);
    setModalVisible(false);
    setSearchQuery('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleSearch = () => {
    if (!from || !to) {
      // Tu peux ajouter une animation de secousse ici si vide
      setModalVisible(true);
      return;
    }
    navigation.navigate('SearchResults', { from, to, date: format(date, 'yyyy-MM-dd'), seats });
  };

  // --- Interpolations ---
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const headerTranslate = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [-20, 0],
    extrapolate: 'clamp',
  });

  const popularRoutes = [
    { from: 'Alger', to: 'Oran', price: '2500', duration: '2h 30min', rating: '4.8', image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400' },
    { from: 'Alger', to: 'Annaba', price: '2500', duration: '5h 15min', rating: '4.7', image: 'https://images.unsplash.com/photo-1540339832862-4745199bb41f?w=400' },
    { from: 'Oran', to: 'Constantine', price: '1800', duration: '5h 00min', rating: '4.9', image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400' },
  ];

  return (
    <View style={styles.mainContainer}>
      {/* Background Layer */}
      <View style={StyleSheet.absoluteFill}>
        <Image
          source={require('../../Image/full_page_zellige_background_image.png')}
          style={styles.fullPageBackground}
          contentFit="cover"
        />
      </View>

      {/* Sticky Header */}
      <Animated.View style={[styles.stickyHeader, { height: insets.top + 60, opacity: headerOpacity, transform: [{ translateY: headerTranslate }] }]}>
        <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
        <View style={[styles.stickyHeaderContent, { paddingTop: insets.top }]}>
          <Typography variant="cardTitle" style={{ fontWeight: '800', color: colors.primary }}>RohWinBghit</Typography>
          <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
            <View style={styles.stickyAvatar}>
              <Image source={{ uri: user?.avatarUrl }} style={styles.fullImage as any} />
            </View>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
      >
        {/* Hero Illustration */}
        <View style={styles.heroIllustrationContainer}>
          <Image
            source={{ uri: 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?q=80&w=2070&auto=format&fit=crop' }}
            style={styles.heroIllustration}
            contentFit="cover"
            transition={1000}
          />
          {/* CORRECTION ICI */}
          <LinearGradient
            // On utilise 3 couleurs : transparent au début, transparent au milieu, et la couleur de fond à la fin
            colors={['transparent', 'transparent', '#F8FAFC']}

            // On définit les points d'arrêt :
            // 0 = Haut, 0.7 = 70% de la hauteur, 1 = Bas
            // Cela signifie : "Reste transparent du haut jusqu'à 70% de l'écran, puis deviens blanc."
            locations={[0, 0.7, 1]}

            style={StyleSheet.absoluteFill}
          />
        </View>

        {/* --- SEARCH CARD (Redesigned) --- */}
        <View style={styles.searchCardContainer}>
          <BlurBox intensity={60} tint="light" style={styles.glassCard}>

            {/* Départ */}
            <TouchableOpacity style={styles.inputRow} onPress={() => { setSelectionType('from'); setModalVisible(true); }}>
              <View style={[styles.iconBox, { backgroundColor: '#E0F2FE' }]}>
                <MapPin size={20} color="#0284C7" strokeWidth={2.5} />
              </View>
              <View style={styles.inputTextContainer}>
                <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700', marginBottom: 2 }}>DÉPART</Typography>
                <Typography variant="bodyMedium" style={[styles.inputValue, !from && { color: colors.textMuted }]}>
                  {from ? from.name : "D'où partez-vous ?"}
                </Typography>
              </View>
            </TouchableOpacity>

            <View style={styles.dividerContainer}>
              <View style={styles.dashedLine} />
            </View>

            {/* Arrivée */}
            <TouchableOpacity style={styles.inputRow} onPress={() => { setSelectionType('to'); setModalVisible(true); }}>
              <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                <MapPin size={20} color="#16A34A" strokeWidth={2.5} />
              </View>
              <View style={styles.inputTextContainer}>
                <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700', marginBottom: 2 }}>DESTINATION</Typography>
                <Typography variant="bodyMedium" style={[styles.inputValue, !to && { color: colors.textMuted }]}>
                  {to ? to.name : "Où allez-vous ?"}
                </Typography>
              </View>
            </TouchableOpacity>

            <View style={styles.hDivider} />

            {/* Date & Passagers */}
            <View style={styles.optionsRow}>
              <TouchableOpacity style={styles.optionItem} onPress={() => setShowDatePicker(true)}>
                <Calendar size={18} color={colors.textPrimary} style={{ marginRight: 8 }} />
                <View>
                  <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700' }}>DATE</Typography>
                  <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>{format(date, 'd MMM', { locale: fr })}</Typography>
                </View>
              </TouchableOpacity>

              <View style={styles.vDivider} />

              <TouchableOpacity style={styles.optionItem} onPress={() => setSeatsModalVisible(true)}>
                <User size={18} color={colors.textPrimary} style={{ marginRight: 8 }} />
                <View>
                  <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700' }}>PLACES</Typography>
                  <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>{seats} passager{seats > 1 ? 's' : ''}</Typography>
                </View>
              </TouchableOpacity>
            </View>

            {/* BOUTON RECHERCHER (Large) */}
            <TouchableOpacity style={styles.searchButtonLarge} onPress={handleSearch}>
              <LinearGradient
                colors={[colors.primary, '#BE123C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.searchGradient}
              >
                <Typography variant="bodyMedium" color="white" style={{ fontWeight: '800', marginRight: 8 }}>RECHERCHER</Typography>
                <ArrowRight size={20} color="white" strokeWidth={2.5} />
              </LinearGradient>
            </TouchableOpacity>

          </BlurBox>
        </View>

        {/* --- POPULAR ROUTES --- */}
        <View style={styles.sectionWrap}>
          <Typography variant="cardTitle" style={styles.sectionTitle}>Populaires cette semaine</Typography>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.popularScroll}>
            {popularRoutes.map((route, idx) => (
              <TouchableOpacity key={idx} style={styles.popularCardContainer} activeOpacity={0.9}>
                <Image source={{ uri: route.image }} style={styles.popularImg} contentFit="cover" />
                <LinearGradient
                  colors={['transparent', 'rgba(15,23,42,0.6)', 'rgba(15,23,42,0.95)']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.popularDetailsOverlay}>
                  <Typography variant="bodyMedium" style={{ fontWeight: '900', color: 'white', letterSpacing: -0.5, fontSize: 18 }}>{route.from} → {route.to}</Typography>
                  <View style={styles.popularRowBottom}>
                    <View style={styles.starsRow}>
                      <Star size={14} color="#EAB308" fill="#EAB308" />
                      <Typography variant="caption" style={{ fontWeight: '800', marginLeft: 4, color: 'rgba(255,255,255,0.9)' }}>{route.rating}</Typography>
                    </View>
                    <View style={styles.priceTag}>
                      <Typography variant="caption" style={{ fontWeight: '900', color: colors.primary }}>{route.price} DA</Typography>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* --- LIVE FEED (Départs imminents) --- */}
        <View style={styles.sectionWrap}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: spacing.xl, marginBottom: 16 }}>
            <Typography variant="cardTitle" style={styles.sectionTitle}>Départs imminents</Typography>
            {/* Petit indicateur Pulse rouge pour le Live */}
            <View style={styles.liveIndicator}>
              <View style={styles.pulseDot} />
              <Typography variant="micro" style={{ color: '#e11d48', fontWeight: '800' }}>LIVE</Typography>
            </View>
          </View>

          <View style={styles.liveFeed}>
            {recentTrips?.map((trip: any) => (
              <TouchableOpacity
                key={trip.id}
                activeOpacity={0.9}
                onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })}
                style={styles.liveCardContainer}
              >
                {/* 1. Fond Glassmorphism + Zellige */}
                <View style={styles.liveCardBg} />
                <Image
                  source={require('../../Image/full_page_zellige_background_image.png')}
                  style={styles.zelligeOverlay}
                  contentFit="cover"
                />

                <View style={styles.liveCardContent}>

                  {/* A. HEADER : Chauffeur & Prix */}
                  <View style={styles.liveHeader}>
                    <View style={styles.liveDriver}>
                      <Image
                        source={{ uri: trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.firstName}` }}
                        style={styles.liveAvatar}
                      />
                      <View style={{ marginLeft: 10 }}>
                        <Typography variant="bodyMedium" style={{ fontWeight: '800', color: colors.textPrimary }}>
                          {trip.driver?.firstName} {trip.driver?.lastName?.[0]}.
                        </Typography>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                          <Star size={12} fill="#EAB308" color="#EAB308" />
                          <Typography variant="micro" style={{ fontWeight: '700', color: '#64748B', marginLeft: 4 }}>4.9</Typography>
                        </View>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Typography variant="h3" style={{ color: colors.primary, fontWeight: '900' }}>
                        {trip.price || 1200} <Typography variant="micro" style={{ fontWeight: '700', color: colors.primary }}>DA</Typography>
                      </Typography>
                    </View>
                  </View>

                  {/* B. ROUTE (Horizontale / Wide) */}
                  <View style={styles.liveRouteBox}>
                    {/* Départ */}
                    <View style={{ alignItems: 'flex-start', minWidth: 60 }}>
                      <Typography variant="bodyBold" style={{ fontSize: 16 }}>
                        {trip.departure?.time ? format(new Date(trip.departure.time), 'HH:mm') : '08:00'}
                      </Typography>
                      <Typography variant="micro" color={colors.textMuted} numberOfLines={1} style={{ maxWidth: 70 }}>
                        {trip.from?.city || 'Alger'}
                      </Typography>
                    </View>

                    {/* Connecteur Graphique */}
                    <View style={styles.liveConnector}>
                      <Typography variant="micro" style={{ fontSize: 10, fontWeight: '700', color: '#94A3B8', marginBottom: 4 }}>
                        {trip.duration || '2h 30'}
                      </Typography>
                      <View style={styles.liveLineContainer}>
                        <View style={styles.liveDotStart} />
                        <View style={styles.liveLine} />
                        <View style={styles.liveDotEnd} />
                      </View>
                    </View>

                    {/* Arrivée */}
                    <View style={{ alignItems: 'flex-end', minWidth: 60 }}>
                      <Typography variant="bodyBold" style={{ fontSize: 16 }}>
                        {trip.arrival?.time ? format(new Date(trip.arrival.time), 'HH:mm') : '10:30'}
                      </Typography>
                      <Typography variant="micro" color={colors.textMuted} numberOfLines={1} style={{ maxWidth: 70 }}>
                        {trip.to?.city || 'Oran'}
                      </Typography>
                    </View>
                  </View>

                  {/* C. FOOTER : Véhicule & Action */}
                  <View style={styles.liveFooter}>
                    {/* Badge Véhicule */}
                    <View style={styles.vehicleBadge}>
                      <Typography variant="caption" style={{ fontWeight: '700', color: '#475569' }}>
                        {trip.vehicle?.model || 'Golf 7'}
                      </Typography>
                    </View>

                    {/* Bouton Réserver */}
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Typography variant="captionBold" color={colors.primary} style={{ marginRight: 4 }}>Réserver</Typography>
                      <ArrowRight size={16} color={colors.primary} />
                    </View>
                  </View>

                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.footerSpace} />
      </Animated.ScrollView>

      {/* --- MODALS (Wilaya & Seats) --- */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>
              {selectionType === 'from' ? 'Lieu de départ' : 'Destination'}
            </Typography>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
              <X size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalSearch}>
            <Search size={20} color={colors.textMuted} />
            <TextInput
              style={styles.modalInput}
              placeholder="Chercher une wilaya..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
              placeholderTextColor={colors.textMuted}
            />
          </View>

          {leadsWilayas ? (
            <LoadingState />
          ) : (
            <FlatList
              data={filteredWilayas}
              keyExtractor={(item, index) => (item?.id || index).toString()}
              contentContainerStyle={styles.wilayaList}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.wilayaItem} onPress={() => selectWilaya(item)}>
                  <View style={styles.wilayaIcon}>
                    <Typography variant="bodyMedium" color={colors.primary} style={{ fontWeight: '800' }}>{item.code}</Typography>
                  </View>
                  <View style={styles.wilayaNames}>
                    <Typography variant="bodyMedium" style={{ fontWeight: '600' }}>{item.name}</Typography>
                    <Typography variant="caption" color={colors.textMuted}>{item.name_ar}</Typography>
                  </View>
                  <ChevronRight size={20} color={colors.border} />
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </Modal>

      <Modal visible={seatsModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <BlurBox intensity={20} style={StyleSheet.absoluteFill} tint="dark" />
          <View style={styles.seatsModal}>
            <View style={styles.seatsHeader}>
              <Typography variant="cardTitle" style={{ fontWeight: '800' }}>Nombre de places</Typography>
              <TouchableOpacity onPress={() => setSeatsModalVisible(false)} style={styles.closeBtnSmall}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.seatsCounter}>
              <TouchableOpacity
                style={[styles.counterBtnSmall, seats <= 1 && styles.counterBtnDisabled]}
                onPress={() => { setSeats(Math.max(1, seats - 1)); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                disabled={seats <= 1}
              >
                <Minus size={24} color={seats <= 1 ? colors.border : colors.primary} />
              </TouchableOpacity>

              <View style={styles.seatsDisplay}>
                <Typography variant="hero" color={colors.primary} style={{ fontSize: 48, fontWeight: '900' }}>{seats}</Typography>
                <Typography variant="caption" color={colors.textSecondary} style={{ fontWeight: '700' }}>passager(s)</Typography>
              </View>

              <TouchableOpacity
                style={[styles.counterBtnSmall, seats >= 8 && styles.counterBtnDisabled]}
                onPress={() => { setSeats(Math.min(8, seats + 1)); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                disabled={seats >= 8}
              >
                <Plus size={24} color={seats >= 8 ? colors.border : colors.primary} />
              </TouchableOpacity>
            </View>

            <Button
              title="Valider"
              onPress={() => setSeatsModalVisible(false)}
              style={{ marginTop: spacing.xl, height: 56, borderRadius: radius.xl }}
              variant="primary"
            />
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
  mainContainer: { flex: 1, backgroundColor: 'transparent' },
  fullPageBackground: { ...StyleSheet.absoluteFillObject, opacity: 0.05 },
  scrollContent: { paddingBottom: 100 },

  // Header
  stickyHeader: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1000,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.5)'
  },
  stickyHeaderContent: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
  stickyAvatar: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: colors.primary },
  fullImage: { width: '100%', height: '100%' },

  // Hero
  heroIllustrationContainer: {
    height: 620,
    width: '100%',
    position: 'absolute',
    top: 0,
    zIndex: 0,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderBottomLeftRadius: 45,
    borderBottomRightRadius: 45,
    overflow: 'hidden',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  heroIllustration: { width: '100%', height: '100%' },

  // Search Card
  searchCardContainer: { paddingHorizontal: spacing.xl, marginTop: 470, zIndex: 10 },
  glassCard: {
    padding: 16, borderRadius: 20, overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    borderWidth: 1, borderColor: 'white',
    ...shadows.lg,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  iconBox: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  inputTextContainer: { flex: 1 },
  inputValue: { fontWeight: '700', color: colors.textPrimary, fontSize: 14 },
  dividerContainer: { paddingLeft: 42 },
  dashedLine: { height: 1, width: '100%', borderBottomWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  hDivider: { height: 1, backgroundColor: colors.border + '40', marginVertical: 8 },
  optionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  optionItem: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  vDivider: { width: 1, height: 30, backgroundColor: colors.border + '40', marginHorizontal: 16 },

  // Big Search Button
  searchButtonLarge: { marginTop: 16, borderRadius: 16, overflow: 'hidden', ...shadows.md },
  searchGradient: { paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },

  // Popular
  sectionWrap: { marginTop: 32 },
  sectionTitle: { fontWeight: '800', fontSize: 20, marginBottom: 16, paddingHorizontal: spacing.xl, color: '#1E293B', letterSpacing: -0.5 },
  popularScroll: { paddingHorizontal: spacing.xl, gap: 16, paddingBottom: 20 },
  popularCardContainer: { width: 220, height: 160, borderRadius: 24, overflow: 'hidden', ...shadows.md, borderWidth: 1, borderColor: colors.border },
  popularImg: { ...StyleSheet.absoluteFillObject },
  popularDetailsOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, gap: 8 },
  popularRowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceTag: { backgroundColor: 'white', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  starsRow: { flexDirection: 'row', alignItems: 'center' },

  // --- LIVE FEED STYLES (NEW) ---
  liveIndicator: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffe4e6',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12
  },
  pulseDot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: '#e11d48', marginRight: 6
  },
  liveFeed: {
    paddingHorizontal: spacing.xl,
    gap: 16,
  },
  liveCardContainer: {
    borderRadius: 24,
    marginBottom: 4,
    ...shadows.md, // Ombre douce
    backgroundColor: 'transparent',
    overflow: 'hidden', // Important pour le border radius
  },
  liveCardBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.92)', // Fond blanc quasi opaque
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 1)',
    borderRadius: 24,
  },
  zelligeOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.08, // Très subtil
  },
  liveCardContent: {
    padding: 16,
  },

  // Header
  liveHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16
  },
  liveDriver: {
    flexDirection: 'row', alignItems: 'center'
  },
  liveAvatar: {
    width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: '#FFF',
    backgroundColor: '#F1F5F9'
  },

  // Route Box (Gris clair)
  liveRouteBox: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#F8FAFC', // Fond gris clair du HTML
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 12,
  },
  liveConnector: {
    flex: 1, alignItems: 'center', paddingHorizontal: 10
  },
  liveLineContainer: {
    width: '100%', height: 2, backgroundColor: '#E2E8F0', position: 'relative', borderRadius: 1
  },
  liveLine: {
    height: 2, backgroundColor: colors.primary, borderRadius: 1
  },
  liveDotStart: {
    position: 'absolute', left: 0, top: -3, width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#FFF', borderWidth: 2, borderColor: '#CBD5E1'
  },
  liveDotEnd: {
    position: 'absolute', right: 0, top: -3, width: 8, height: 8, borderRadius: 4,
    backgroundColor: colors.primary, borderWidth: 2, borderColor: '#FFF'
  },

  // Footer
  liveFooter: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4
  },
  vehicleBadge: {
    backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    borderWidth: 1, borderColor: '#E2E8F0'
  },

  // Modals
  modalContainer: { flex: 1, backgroundColor: 'white' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.xl },
  closeBtn: { padding: 8, backgroundColor: '#F1F5F9', borderRadius: 20 },
  modalSearch: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F5F9', marginHorizontal: spacing.xl, padding: 12, borderRadius: 12 },
  modalInput: { flex: 1, marginLeft: 10, fontSize: 16, color: '#0F172A', fontWeight: '600' },
  wilayaList: { padding: spacing.xl },
  wilayaItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  wilayaIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#E0F2FE', justifyContent: 'center', alignItems: 'center' },
  wilayaNames: { flex: 1, marginLeft: 16 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  seatsModal: { backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  seatsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeBtnSmall: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  seatsCounter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 32 },
  counterBtnSmall: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  counterBtnDisabled: { opacity: 0.3 },
  seatsDisplay: { alignItems: 'center' },
  footerSpace: { height: 100 },
});

export default HomeScreen;