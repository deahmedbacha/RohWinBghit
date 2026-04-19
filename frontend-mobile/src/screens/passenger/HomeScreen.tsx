/**
 * HomeScreen.tsx
 * Premium "Midnight Rideshare" Home — glassmorphism, green glow, layered depth.
 */

import React, { useState, useRef, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Animated,
  FlatList,
  StatusBar,
  Dimensions,
  Platform,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Search,
  MapPin,
  Calendar,
  Users,
  ChevronRight,
  Sun,
  Moon,
  CloudSun,
  Cloud,
  CloudRain,
  CloudLightning,
  Snowflake,
  CloudFog,
  ArrowRight,
  Minus,
  Plus,
  BellRing,
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { wilayasApi, tripsApi } from '../../services/api';
import { LoadingState } from '../../components/common/States';
import {
  spacing,
  radius,
  shadows,
  typography,
  fontFamilies,
  fontWeights,
  gradients,
} from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Modal, Button, Input, Avatar } from '../../components/index';
import CalendarPicker from '../../components/datetime/CalendarPicker';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { VerificationBanner } from '../../components/shared/VerificationBanner';
import { TripCardV2 } from '../../components/cards/TripCardV2';
import { Wilaya } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import BlurBox from '../../components/common/BlurBox';
import { useWeather } from '../../hooks/useWeather';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Weather icon component
const WeatherIcon = ({ icon, size = 14 }: { icon: string; size?: number }) => {
  const iconColor = '#F59E0B';
  switch (icon) {
    case 'sun': return <Sun size={size} color={iconColor} />;
    case 'cloud-sun': return <CloudSun size={size} color={iconColor} />;
    case 'cloud': return <Cloud size={size} color="#94A3B8" />;
    case 'rain': return <CloudRain size={size} color="#60A5FA" />;
    case 'storm': return <CloudLightning size={size} color="#FBBF24" />;
    case 'snow': return <Snowflake size={size} color="#E0F2FE" />;
    case 'fog': return <CloudFog size={size} color="#94A3B8" />;
    default: return <Sun size={size} color={iconColor} />;
  }
};

const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const user = useAuthStore((state) => state.user);
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const { weather, loading: weatherLoading } = useWeather();

  const [from, setFrom] = useState<Wilaya | null>(null);
  const [to, setTo] = useState<Wilaya | null>(null);
  const [date, setDate] = useState(new Date());
  const [seats, setSeats] = useState(1);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectionType, setSelectionType] = useState<'from' | 'to'>('from');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [seatsModalVisible, setSeatsModalVisible] = useState(false);

  const scrollY = useRef(new Animated.Value(0)).current;

  const { data: recentTrips, isLoading: isTripsLoading, isError: isTripsError, refetch: refetchTrips } = useQuery({
    queryKey: ['recent-trips'],
    queryFn: async () => {
      const res = await tripsApi.search({ limit: 5 });
      const data = res.data?.data || res.data;
      return Array.isArray(data) ? data : [];
    },
  });

  useFocusEffect(useCallback(() => { refetchTrips(); }, [refetchTrips]));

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

  // Greeting based on time of day
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 6) return 'Bonne nuit';
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
  })();

  const displayName = user?.firstName || 'Voyageur';

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
      >
        {/* ═══ HEADER ═══ */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <View style={styles.headerRow}>
            {/* Left: Text brand + greeting */}
            <View style={styles.headerLeft}>
              <View>
                <Typography variant="caption" style={styles.greetingText}>
                  {greeting} {displayName}
                </Typography>
                <Typography variant="h2" style={styles.brandName}>
                  RohWinBghit
                </Typography>
              </View>
            </View>

            {/* Right: Theme toggle, Notifications + Profile */}
            <View style={styles.headerRight}>
              <TouchableOpacity
                style={styles.glassCircle}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); toggleTheme(); }}
                activeOpacity={0.7}
              >
                {isDark ? <Sun size={18} color="#F59E0B" /> : <Moon size={18} color={colors.primary} />}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.glassCircle}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('Notifications'); }}
                activeOpacity={0.7}
              >
                <BellRing size={18} color={isDark ? '#FFF' : colors.primary} />
                {/* Une simple pastille rouge statique pour attirer l'oeil (Optionnelle, ou brancher au count réel) */}
                <View style={{ position: 'absolute', top: 10, right: 10, width: 6, height: 6, borderRadius: 3, backgroundColor: 'red' }} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigation.navigate('Profile')} activeOpacity={0.8}>
                <Avatar uri={user?.avatarUrl} name={user?.firstName} size="md" showRing />
              </TouchableOpacity>
            </View>
          </View>

          {/* Weather pill — dynamic */}
          {weather && (
            <View style={styles.weatherRow}>
              <View style={[styles.weatherPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}>
                <WeatherIcon icon={weather.icon} size={13} />
                <Typography variant="caption" style={styles.weatherText}>
                  {weather.city}, {weather.temperature}°C · {weather.description}
                </Typography>
              </View>
            </View>
          )}
        </View>

        {/* ═══ VERIFICATION BANNER ═══ */}
        <VerificationBanner />

        {/* ═══ HERO SEARCH CARD ═══ */}
        <View style={styles.searchSection}>
          <BlurBox
            intensity={isDark ? 25 : 50}
            tint={isDark ? 'dark' : 'light'}
            fallbackColor={isDark ? 'rgba(28, 30, 34, 0.94)' : 'rgba(255, 255, 255, 0.97)'}
            style={styles.searchCard}
          >
            {/* Green top accent line */}
            <LinearGradient
              colors={[colors.primary + '00', colors.primary, colors.primary + '00']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.searchAccentLine}
            />

            {/* Où allez-vous ? title */}
            <Typography variant="h4" style={[styles.searchTitle, { color: colors.textPrimary }]}>
              Où allez-vous ?
            </Typography>

            {/* DÉPART */}
            <TouchableOpacity
              onPress={() => { setSelectionType('from'); setModalVisible(true); }}
              style={[styles.searchRow, { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : colors.inputBg }]}
              activeOpacity={0.7}
            >
              <View style={[styles.searchIcon, { backgroundColor: colors.primary + '15' }]}>
                <MapPin size={16} color={colors.primary} />
              </View>
              <View style={styles.searchTextWrap}>
                <Typography variant="micro" style={[styles.inputLabel, { color: colors.primary }]}>DÉPART</Typography>
                <Typography
                  variant="body"
                  style={{ color: from ? colors.textPrimary : colors.textMuted, fontWeight: from ? fontWeights.semiBold : fontWeights.regular }}
                  numberOfLines={1}
                >
                  {from ? from.name : 'Position actuelle'}
                </Typography>
              </View>
              <ChevronRight size={16} color={colors.textMuted} />
            </TouchableOpacity>

            {/* DESTINATION */}
            <TouchableOpacity
              onPress={() => { setSelectionType('to'); setModalVisible(true); }}
              style={[styles.searchRow, { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : colors.inputBg, marginTop: spacing.sp2 }]}
              activeOpacity={0.7}
            >
              <View style={[styles.searchIcon, { backgroundColor: colors.primary + '15' }]}>
                <Search size={16} color={colors.primary} />
              </View>
              <View style={styles.searchTextWrap}>
                <Typography variant="micro" style={[styles.inputLabel, { color: colors.primary }]}>DESTINATION</Typography>
                <Typography
                  variant="body"
                  style={{ color: to ? colors.textPrimary : colors.textMuted, fontWeight: to ? fontWeights.semiBold : fontWeights.regular }}
                  numberOfLines={1}
                >
                  {to ? to.name : 'Choisir une destination'}
                </Typography>
              </View>
              <ChevronRight size={16} color={colors.textMuted} />
            </TouchableOpacity>

            {/* Date & Seats chips */}
            <View style={styles.chipsRow}>
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                style={[styles.chip, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : colors.inputBg }]}
                activeOpacity={0.7}
              >
                <Calendar size={15} color={colors.primary} />
                <Typography variant="label" style={{ color: colors.textPrimary, marginLeft: 8 }}>
                  {format(date, 'dd MMM', { locale: fr })}
                </Typography>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setSeatsModalVisible(true)}
                style={[styles.chip, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : colors.inputBg }]}
                activeOpacity={0.7}
              >
                <Users size={15} color={colors.primary} />
                <Typography variant="label" style={{ color: colors.textPrimary, marginLeft: 8 }}>
                  {seats} pers.
                </Typography>
              </TouchableOpacity>
            </View>

            {/* Search CTA */}
            <TouchableOpacity onPress={handleSearch} activeOpacity={0.85} style={styles.ctaWrapper}>
              <LinearGradient
                colors={[gradients.primary[0], gradients.primary[1]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ctaGradient}
              >
                <Typography variant="bodyBold" style={styles.ctaText}>Rechercher un trajet</Typography>
                <ArrowRight size={18} color="#FFF" />
              </LinearGradient>
            </TouchableOpacity>
          </BlurBox>
        </View>

        {/* ═══ DEMANDES DE TRAJET ═══ */}
        <View style={{ paddingHorizontal: spacing.sp5, marginTop: spacing.sp5 }}>
          <View style={{ flexDirection: 'row', gap: spacing.sp3 }}>
            <TouchableOpacity
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('CreateTripRequest'); }}
              activeOpacity={0.8}
              style={{
                flex: 1,
                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : colors.surface,
                borderRadius: 16,
                padding: spacing.sp4,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: isDark ? 'rgba(46,139,74,0.15)' : colors.border + '60',
                ...Platform.select({
                  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
                  android: { elevation: 3 },
                }),
              }}
            >
              <View style={{
                width: 44, height: 44, borderRadius: 22,
                backgroundColor: colors.primary + '15',
                alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sp2,
              }}>
                <BellRing size={20} color={colors.primary} />
              </View>
              <Typography variant="bodyBold" style={{ color: colors.textPrimary, fontSize: 13 }}>Créer demande</Typography>
              <Typography variant="caption" style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>Alerter les conducteurs</Typography>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('MyTripRequests'); }}
              activeOpacity={0.8}
              style={{
                flex: 1,
                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : colors.surface,
                borderRadius: 16,
                padding: spacing.sp4,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: isDark ? 'rgba(46,139,74,0.15)' : colors.border + '60',
                ...Platform.select({
                  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
                  android: { elevation: 3 },
                }),
              }}
            >
              <View style={{
                width: 44, height: 44, borderRadius: 22,
                backgroundColor: colors.primary + '15',
                alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sp2,
              }}>
                <MapPin size={20} color={colors.primary} />
              </View>
              <Typography variant="bodyBold" style={{ color: colors.textPrimary, fontSize: 13 }}>Mes demandes</Typography>
              <Typography variant="caption" style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>Suivre le statut</Typography>
            </TouchableOpacity>
          </View>
        </View>

        {/* ═══ DÉPARTS IMMINENTS ═══ */}
        <View style={styles.tripsSection}>
          <View style={styles.sectionHeader}>
            <View>
              <Typography variant="h3" style={styles.sectionTitle}>Départs imminents</Typography>
              <Typography variant="caption" style={{ color: colors.textMuted, marginTop: 2 }}>
                Trajets disponibles autour de vous
              </Typography>
            </View>
            <TouchableOpacity activeOpacity={0.7} style={styles.seeAllBtn}>
              <Typography variant="label" style={{ color: colors.primary }}>
                Voir tout
              </Typography>
              <ChevronRight size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.tripsList}>
            {isTripsLoading ? (
              <LoadingState message="Recherche des trajets..." />
            ) : isTripsError ? (
              <View style={styles.emptyState}>
                <Typography variant="body" style={{ color: colors.textMuted }}>
                  Erreur lors de la récupération.
                </Typography>
              </View>
            ) : recentTrips && recentTrips.length > 0 ? (
              recentTrips.map((trip: any) => (
                <TripCardV2
                  key={trip.id}
                  trip={trip}
                  onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })}
                />
              ))
            ) : (
              <BlurBox
                intensity={20}
                tint={isDark ? 'dark' : 'light'}
                fallbackColor={isDark ? 'rgba(28, 30, 34, 0.7)' : 'rgba(255, 255, 255, 0.8)'}
                style={styles.emptyCard}
              >
                <MapPin size={32} color={colors.textMuted} />
                <Typography variant="bodyBold" style={{ color: colors.textSecondary, marginTop: spacing.sp3 }}>
                  Aucun trajet disponible
                </Typography>
                <Typography variant="caption" style={{ color: colors.textMuted, marginTop: spacing.sp1, textAlign: 'center' }}>
                  Les nouveaux trajets apparaîtront ici
                </Typography>
              </BlurBox>
            )}
          </View>
        </View>

        <View style={{ height: 120 }} />
      </Animated.ScrollView>

      {/* ═══ MODALS ═══ */}
      <Modal
        visible={modalVisible}
        variant="bottomSheet"
        title={selectionType === 'from' ? 'Départ' : 'Destination'}
        onClose={() => setModalVisible(false)}
      >
        <View style={{ marginBottom: 14 }}>
          <Input value={searchQuery} onChangeText={setSearchQuery} placeholder="Chercher une wilaya..." icon={Search} />
        </View>
        {leadsWilayas ? <LoadingState /> : (
          <FlatList
            data={filteredWilayas}
            keyExtractor={(item) => item.code.toString()}
            contentContainerStyle={{ padding: spacing.sp4 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.wilayaItem, { borderBottomColor: colors.border + '30' }]}
                onPress={() => selectWilaya(item)}
              >
                <View style={[styles.wilayaCode, { backgroundColor: colors.primary + '12' }]}>
                  <Typography variant="bodyBold" color={colors.primary}>{item.code}</Typography>
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sp3 }}>
                  <Typography variant="bodyBold" style={{ color: colors.textPrimary }}>{item.name}</Typography>
                  <Typography variant="caption" style={{ color: colors.textSecondary }}>{item.name_ar}</Typography>
                </View>
                <ChevronRight size={18} color={colors.border} />
              </TouchableOpacity>
            )}
          />
        )}
      </Modal>

      <Modal visible={seatsModalVisible} variant="dialog" title="Nombre de places" onClose={() => setSeatsModalVisible(false)}>
        <View style={styles.seatsCounter}>
          <TouchableOpacity
            style={[styles.counterBtn, { backgroundColor: colors.slateSoft }, seats <= 1 && { opacity: 0.3 }]}
            onPress={() => setSeats(Math.max(1, seats - 1))}
            disabled={seats <= 1}
          >
            <Minus size={24} color={seats <= 1 ? colors.border : colors.primary} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Typography variant="hero" color={colors.primary} style={{ fontSize: 48, fontWeight: '900' }}>{seats}</Typography>
            <Typography variant="caption" color={colors.textSecondary} style={{ fontWeight: '700' }}>passager(s)</Typography>
          </View>
          <TouchableOpacity
            style={[styles.counterBtn, { backgroundColor: colors.slateSoft }, seats >= 8 && { opacity: 0.3 }]}
            onPress={() => setSeats(Math.min(8, seats + 1))}
            disabled={seats >= 8}
          >
            <Plus size={24} color={seats >= 8 ? colors.border : colors.primary} />
          </TouchableOpacity>
        </View>
        <Button title="Valider" onPress={() => setSeatsModalVisible(false)} style={{ height: 56, marginTop: 24 }} variant="primary" size="lg" />
      </Modal>

      <Modal visible={showDatePicker} variant="dialog" title="Choisir une date" onClose={() => setShowDatePicker(false)}>
        <View style={{ marginVertical: 20 }}>
          <CalendarPicker
            selectedDate={date}
            onChange={(selectedDate) => { setDate(selectedDate); setShowDatePicker(false); }}
            minDate={new Date()}
          />
        </View>
      </Modal>
    </View>
  );
};

/* ═══════════════════════════════════════════════════════════════════
 * STYLES
 * ═══════════════════════════════════════════════════════════════════ */

const makeStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: 100,
  },

  // ── HEADER ──
  header: {
    paddingHorizontal: spacing.sp6,
    paddingBottom: spacing.sp2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flex: 1,
  },
  greetingText: {
    color: colors.textMuted,
    fontWeight: fontWeights.medium,
    fontSize: 13,
    marginBottom: 2,
  },
  brandName: {
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sp3,
  },
  glassCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.inputBg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
  },

  // ── WEATHER ──
  weatherRow: {
    marginTop: spacing.sp3,
  },
  weatherPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sp3,
    paddingVertical: spacing.sp1 + 2,
    borderRadius: radius.full,
    gap: 6,
  },
  weatherText: {
    color: colors.textSecondary,
    fontWeight: fontWeights.semiBold,
  },

  // ── SEARCH CARD ──
  searchSection: {
    paddingHorizontal: spacing.sp5,
    marginTop: spacing.sp4,
  },
  searchCard: {
    borderRadius: 20,
    padding: spacing.sp5,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(46,139,74,0.12)' : colors.border + '80',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: isDark ? '#000' : '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: isDark ? 0.25 : 0.06,
        shadowRadius: 20,
      },
      android: { elevation: 8 },
    }),
  },
  searchAccentLine: {
    position: 'absolute',
    top: 0,
    left: 30,
    right: 30,
    height: 2,
    borderRadius: 1,
  },
  searchTitle: {
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.bold,
    marginBottom: spacing.sp4,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sp3,
    paddingHorizontal: spacing.sp3,
    borderRadius: radius.md,
  },
  searchIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchTextWrap: {
    flex: 1,
    marginLeft: spacing.sp3,
  },
  inputLabel: {
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    letterSpacing: 1.2,
    marginBottom: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sp3,
    marginTop: spacing.sp4,
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sp3,
    paddingHorizontal: spacing.sp4,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: isDark ? 'rgba(255,255,255,0.06)' : colors.border,
  },
  ctaWrapper: {
    marginTop: spacing.sp5,
    borderRadius: 14,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
    }),
  },
  ctaGradient: {
    height: 54,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sp2,
    borderRadius: 14,
  },
  ctaText: {
    color: '#FFFFFF',
    fontFamily: fontFamilies.primary,
    fontSize: 16,
    fontWeight: fontWeights.bold,
  },

  // ── TRIPS SECTION ──
  tripsSection: {
    paddingHorizontal: spacing.sp5,
    marginTop: spacing.sp7,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sp5,
  },
  sectionTitle: {
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingTop: 4,
  },
  tripsList: {
    gap: spacing.sp3,
  },
  emptyState: {
    paddingVertical: spacing.sp10,
    alignItems: 'center',
  },
  emptyCard: {
    borderRadius: radius.lg,
    padding: spacing.sp8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255,255,255,0.06)' : colors.border,
    borderStyle: 'dashed',
  },

  // ── MODAL ITEMS ──
  wilayaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sp4,
    borderBottomWidth: 1,
  },
  wilayaCode: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  seatsCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: spacing.sp8,
  },
  counterBtn: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default HomeScreen;
