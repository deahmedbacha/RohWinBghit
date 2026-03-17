/**
 * HomeScreen.tsx
 * Premium Home Experience with Nature Green theme and Zellige patterns.
 */

import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Animated,
  Modal,
  TextInput,
  FlatList,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Search,
  MapPin,
  Calendar,
  X,
  Minus,
  Plus,
  Users,
  ArrowUpDown,
  Circle,
  ChevronRight,
  Bus,
  Bell,
  Sun,
  Moon,
  Cloud,
  Activity
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { wilayasApi, tripsApi } from '../../services/api';
import { LoadingState } from '../../components/common/States';
import { colors as AppColors, lightColors, darkColors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { VerificationBanner } from '../../components/shared/VerificationBanner';
import { TripCard } from '../../components/trips/TripCard';
import { Wilaya } from '../../types';
import { useTheme } from '../../context/ThemeContext';


const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const user = useAuthStore((state) => state.user);
  const insets = useSafeAreaInsets();

  const [from, setFrom] = useState<Wilaya | null>(null);
  const [to, setTo] = useState<Wilaya | null>(null);
  const [date, setDate] = useState(new Date());
  const [seats, setSeats] = useState(1);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectionType, setSelectionType] = useState<'from' | 'to'>('from');
  const [searchQuery, setSearchQuery] = useState('');
  const { colors, isDark, toggleTheme } = useTheme();
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [seatsModalVisible, setSeatsModalVisible] = useState(false);

  const themeAnim = useRef(new Animated.Value(isDark ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(themeAnim, {
      toValue: isDark ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [isDark]);

  const bgInterpolation = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [lightColors.background, darkColors.background],
  });

  const scrollY = useRef(new Animated.Value(0)).current;

  const { data: recentTrips, isLoading: isTripsLoading, isError: isTripsError, refetch: refetchTrips } = useQuery({
    queryKey: ['recent-trips'],
    queryFn: async () => {
      const res = await tripsApi.search({ limit: 3 });
      const data = res.data?.data || res.data;
      return Array.isArray(data) ? data : [];
    }
  });

  useFocusEffect(
    useCallback(() => {
      refetchTrips();
    }, [refetchTrips])
  );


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

  return (
    <Animated.View style={[styles.mainContainer, { backgroundColor: bgInterpolation }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />

      {/* --- PREMIUM BACKGROUND --- */}
      <Image
        source={require('../../Image/background.png')}
        style={[StyleSheet.absoluteFill, { opacity: 0.3 }]}
        contentFit="cover"
      />

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
      >
        {/* HEADER — Modern & Contextual */}
        <View style={[styles.headerContainer, { paddingTop: insets.top + 8 }]}>
          <View style={styles.headerMain}>
            <View style={styles.headerBrand}>
              <View style={styles.logoBox}>
                <Image
                  source={require('../../../assets/brand/app_icon.png')}
                  style={{ width: 44, height: 44 }}
                  contentFit="contain"
                />
              </View>
              <View>
                <Typography variant="cardTitle" style={[styles.logoText, { color: colors.textPrimary }]}>
                  RohWinBghit
                </Typography>

                {/* Weather Context */}
                <View style={styles.weatherContext}>
                  <Sun size={12} color="#F59E0B" />
                  <Typography variant="micro" color="#64748B" style={{ marginLeft: 4 }}>
                    Alger, 24°C • Ensoleillé
                  </Typography>
                </View>
              </View>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: colors.surface }]} 
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  toggleTheme();
                }}
              >
                <Animated.View style={{ transform: [{ rotate: themeAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
                  {isDark ? <Sun size={22} color="#F59E0B" /> : <Moon size={22} color="#1E293B" />}
                </Animated.View>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.surface }]} onPress={() => navigation.navigate('Notifications')}>
                <View style={styles.notifBadge} />
                <Bell size={22} color={colors.textPrimary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
                <Image
                  source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.firstName}&background=46C96B&color=fff` }}
                  style={[styles.avatarImg, { borderColor: colors.primaryLight }]}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* --- VERIFICATION BANNER --- */}
        <VerificationBanner />

        {/* --- PREMIUM SEARCH CARD --- */}
        <View style={styles.searchContainer}>
          <View style={[styles.premiumCard, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'rgba(255,255,255,0.5)' }]}>

            {/* Zellige subtle overlay inside card */}
            <Image
              source={require('../../Image/full_page_zellige_background_image.png')}
              style={[StyleSheet.absoluteFill, { opacity: 0.05, borderRadius: 32 }]}
              contentFit="cover"
            />

            <View style={styles.inputStack}>
              {/* FROM */}
              <TouchableOpacity
                style={styles.searchRow}
                onPress={() => { setSelectionType('from'); setModalVisible(true); }}
                activeOpacity={0.7}
              >
                <View style={[styles.iconContainer, { backgroundColor: '#F1F5F9' }]}>
                  <Circle size={18} color={AppColors.primary} strokeWidth={3} />
                </View>
                <View style={styles.searchTextInput}>
                  <Typography variant="micro" style={styles.inputLabel}>DÉPLACEMENT DE</Typography>
                  <Typography variant="bodyBold" style={[styles.valTextLarge, { color: from ? colors.textPrimary : colors.textMuted }]}>
                    {from ? from.name : "Position actuelle"}
                  </Typography>

                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              <View style={styles.lineWithSwap}>
                <View style={styles.horizontalDivider} />
                <TouchableOpacity
                  style={styles.swapFab}
                  onPress={() => {
                    const temp = from;
                    setFrom(to);
                    setTo(temp);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  }}
                >
                  <ArrowUpDown size={18} color="white" strokeWidth={2.5} />
                </TouchableOpacity>
              </View>

              {/* TO */}
              <TouchableOpacity
                style={styles.searchRow}
                onPress={() => { setSelectionType('to'); setModalVisible(true); }}
                activeOpacity={0.7}
              >
                <View style={[styles.iconContainer, { backgroundColor: '#F1F5F9' }]}>
                  <MapPin size={20} color={AppColors.primary} fill={AppColors.primary + '20'} />
                </View>
                <View style={styles.searchTextInput}>
                  <Typography variant="micro" style={styles.inputLabel}>VERS DESTINATION</Typography>
                  <Typography variant="bodyBold" style={[styles.valTextLarge, { color: to ? colors.textPrimary : colors.textMuted }]}>
                    {to ? to.name : "Où allez-vous ?"}
                  </Typography>

                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              <View style={styles.premiumDivider} />

              {/* ACTIONS ROW */}
              <View style={styles.actionsGrid}>
                <TouchableOpacity style={styles.glassAction} onPress={() => setShowDatePicker(true)}>
                  <Calendar size={20} color={AppColors.primary} />
                  <Typography variant="bodyBold" style={[styles.actionText, { color: colors.textPrimary }]}>
                    {format(date, 'dd MMM', { locale: fr })}
                  </Typography>

                </TouchableOpacity>

                <View style={styles.vertDivider} />

                <TouchableOpacity style={styles.glassAction} onPress={() => setSeatsModalVisible(true)}>
                  <Users size={20} color={AppColors.primary} />
                  <Typography variant="bodyBold" style={[styles.actionText, { color: colors.textPrimary }]}>
                    {seats} pers.
                  </Typography>

                </TouchableOpacity>
              </View>
            </View>

            {/* SEARCH BUTTON */}
            <TouchableOpacity style={styles.searchButtonFixed} onPress={handleSearch}>
              <LinearGradient
                colors={[AppColors.primary, '#32A855']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.searchGradient}
              >
                <Search size={22} color="white" strokeWidth={2.5} />
                <Typography variant="bodyBold" color="white" style={{ fontSize: 18 }}>Lancer la recherche</Typography>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        {/* --- RECENT TRIPS SECTION --- */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeader}>
            <Typography variant="sectionTitle" style={{ fontWeight: '900' }}>Départs imminents</Typography>
            <TouchableOpacity>
              <Typography variant="captionBold" color={AppColors.primary}>Voir tout</Typography>
            </TouchableOpacity>
          </View>

          <View style={styles.tripsGrid}>
            {isTripsLoading ? (
              <LoadingState message="Recherche des trajets..." />
            ) : isTripsError ? (
              <Typography variant="body">Erreur lors de la récupération.</Typography>
            ) : (
              recentTrips?.map((trip: any) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })}
                />
              ))
            )}
          </View>
        </View>

        <View style={styles.footerSpace} />
      </Animated.ScrollView>

      {/* MODALS */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalHeader}>
            <Typography variant="h3" style={{ fontWeight: '800', color: colors.textPrimary }}>{selectionType === 'from' ? 'Départ' : 'Destination'}</Typography>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={[styles.closeBtn, { backgroundColor: colors.surface }]}>
              <X size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <View style={[styles.modalSearch, { backgroundColor: colors.surface }]}>
            <Search size={20} color={colors.textSecondary} />
            <TextInput style={[styles.modalInput, { color: colors.textPrimary }]} placeholder="Chercher une wilaya..." placeholderTextColor={colors.textMuted} value={searchQuery} onChangeText={setSearchQuery} autoFocus />
          </View>

          {leadsWilayas ? <LoadingState /> : (
            <FlatList
              data={filteredWilayas}
              keyExtractor={(item) => item.code.toString()}
              contentContainerStyle={styles.wilayaList}
              renderItem={({ item }) => (
                <TouchableOpacity style={[styles.wilayaItem, { borderBottomColor: colors.border }]} onPress={() => selectWilaya(item)}>
                  <View style={[styles.wilayaIcon, { backgroundColor: colors.slateSoft }]}><Typography variant="bodyBold" color={AppColors.primary}>{item.code}</Typography></View>
                  <View style={styles.wilayaNames}><Typography variant="bodyBold" style={{ color: colors.textPrimary }}>{item.name}</Typography><Typography variant="caption" style={{ color: colors.textSecondary }}>{item.name_ar}</Typography></View>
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
          <View style={[styles.seatsModal, { backgroundColor: colors.surface }]}>
            <View style={styles.seatsHeader}>
              <Typography variant="cardTitle" style={{ fontWeight: '800', color: colors.textPrimary }}>Nombre de places</Typography>
              <TouchableOpacity onPress={() => setSeatsModalVisible(false)} style={[styles.closeBtnSmall, { backgroundColor: colors.slateSoft }]}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.seatsCounter}>
              <TouchableOpacity style={[styles.counterBtn, { backgroundColor: colors.slateSoft }, seats <= 1 && styles.counterBtnDisabled]} onPress={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1}>
                <Minus size={24} color={seats <= 1 ? colors.border : colors.primary} />
              </TouchableOpacity>
              <View style={styles.seatsDisplay}>
                <Typography variant="hero" color={colors.primary} style={{ fontSize: 48, fontWeight: '900' }}>{seats}</Typography>
                <Typography variant="caption" color={colors.textSecondary} style={{ fontWeight: '700' }}>passager(s)</Typography>
              </View>
              <TouchableOpacity style={[styles.counterBtn, { backgroundColor: colors.slateSoft }, seats >= 8 && styles.counterBtnDisabled]} onPress={() => setSeats(Math.min(8, seats + 1))} disabled={seats >= 8}>
                <Plus size={24} color={seats >= 8 ? colors.border : colors.primary} />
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
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: '#F8FAF9' },
  scrollContent: { paddingBottom: 100 },

  // HEADER — Modern & Contextual
  headerContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  headerMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1E293B',
    marginLeft: 12,
  },
  weatherContext: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.sm,
  },
  notifBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#FFF',
    zIndex: 1,
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: AppColors.primaryLight,
  },
  // PREMIUM SEARCH CARD
  searchContainer: {
    paddingHorizontal: 24,
    zIndex: 10,
  },
  premiumCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 32,
    padding: 24,
    ...shadows.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  inputStack: { gap: 0 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  iconContainer: {
    width: 44, height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchTextInput: {
    flex: 1,
    marginLeft: 16,
  },
  inputLabel: {
    color: AppColors.primary,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  valTextLarge: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E293B',
  },
  lineWithSwap: {
    height: 20,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  horizontalDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 40,
  },
  swapFab: {
    position: 'absolute',
    right: 0,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: AppColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
    borderWidth: 4,
    borderColor: 'white',
  },
  premiumDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 20,
  },
  actionsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  glassAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  vertDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
  },
  actionText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1E293B',
  },
  searchButtonFixed: {
    marginTop: 30,
    borderRadius: 24,
    overflow: 'hidden',
    ...shadows.primary,
  },
  searchGradient: {
    height: 64,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },

  // SECTIONS
  sectionWrap: { marginTop: 40, paddingHorizontal: 24 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  tripsGrid: { gap: 16 },

  // MODAL STYLES
  modalContainer: { flex: 1, backgroundColor: '#F8FAF9' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24 },
  closeBtn: { padding: 8, backgroundColor: '#FFF', borderRadius: 14, ...shadows.sm },
  modalSearch: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', marginHorizontal: 24, padding: 14, borderRadius: 16, ...shadows.sm },
  modalInput: { flex: 1, marginLeft: 10, fontSize: 16, color: '#1E293B', fontWeight: '600' },
  wilayaList: { padding: 24 },
  wilayaItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  wilayaIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  wilayaNames: { flex: 1, marginLeft: 16 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  seatsModal: { backgroundColor: '#FFF', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 48 },
  seatsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeBtnSmall: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  seatsCounter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 32 },
  counterBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(0,0,0,0.03)', justifyContent: 'center', alignItems: 'center' },
  counterBtnDisabled: { opacity: 0.2 },
  seatsDisplay: { alignItems: 'center' },
  footerSpace: { height: 120 },
});

export default HomeScreen;
