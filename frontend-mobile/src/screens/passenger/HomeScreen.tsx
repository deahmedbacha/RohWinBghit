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
import { colors as AppColors, lightColors, darkColors, spacing, radius, shadows, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Card, Modal, Button, Input, Avatar } from '../../components/index';
import CalendarPicker from '../../components/datetime/CalendarPicker';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { VerificationBanner } from '../../components/shared/VerificationBanner';
import { TripCardV2 } from '../../components/cards/TripCardV2';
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
  const styles = useMemo(() => makeStyles(colors), [colors]);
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
    <Animated.View style={styles.mainContainer}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
      >
        {/* HEADER */}
        <View style={[styles.headerContainer, { paddingTop: insets.top + 8 }]}>
          <View style={styles.headerMain}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar uri={null} name="RW" size="md" />
              <View>
                <Typography variant="h3" style={{ fontWeight: '800' }}>RohWinBghit</Typography>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Sun size={12} color={colors.warning} />
                  <Typography variant="micro" color={colors.textSecondary}>Alger, 24°C • Ensoleillé</Typography>
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TouchableOpacity
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceElevated, justifyContent: 'center', alignItems: 'center' }}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); toggleTheme(); }}
              >
                {isDark ? <Sun size={20} color={colors.warning} /> : <Moon size={20} color={colors.primary} />}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
                <Avatar uri={user?.avatarUrl} size="md" showRing />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* --- VERIFICATION BANNER --- */}
        <VerificationBanner />

        {/* --- PREMIUM SEARCH CARD --- */}
        <View style={styles.searchContainer}>
          <Card variant="elevated" style={{ padding: spacing.sp4, borderRadius: 16, backgroundColor: colors.surface, ...shadows.sm }}>
            <View style={{ gap: 16 }}>
              {/* FROM */}
              <TouchableOpacity
                onPress={() => { setSelectionType('from'); setModalVisible(true); }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary + '10', justifyContent: 'center', alignItems: 'center' }}>
                  <MapPin size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800', letterSpacing: 1 }}>DÉPART</Typography>
                  <Typography variant="bodyBold" color={from ? colors.textPrimary : colors.textMuted}>
                    {from ? from.name : "Position actuelle"}
                  </Typography>
                </View>
              </TouchableOpacity>

              <View style={{ height: 1, backgroundColor: colors.border + '30', marginHorizontal: 40 }} />

              {/* TO */}
              <TouchableOpacity
                onPress={() => { setSelectionType('to'); setModalVisible(true); }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary + '10', justifyContent: 'center', alignItems: 'center' }}>
                  <Search size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800', letterSpacing: 1 }}>DESTINATION</Typography>
                  <Typography variant="bodyBold" color={to ? colors.textPrimary : colors.textMuted}>
                    {to ? to.name : "Où allez-vous ?"}
                  </Typography>
                </View>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
                <TouchableOpacity
                  onPress={() => setShowDatePicker(true)}
                  style={{ flex: 1, backgroundColor: colors.surfaceElevated, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                >
                  <Calendar size={18} color={colors.primary} />
                  <Typography variant="bodyBold">{format(date, 'dd MMM', { locale: fr })}</Typography>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setSeatsModalVisible(true)}
                  style={{ flex: 1, backgroundColor: colors.surfaceElevated, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                >
                  <Users size={18} color={colors.primary} />
                  <Typography variant="bodyBold">{seats} pers.</Typography>
                </TouchableOpacity>
              </View>

              <Button
                label="Rechercher un trajet"
                onPress={handleSearch}
                size="lg"
                fullWidth
                style={{ marginTop: 8 }}
              />
            </View>
          </Card>
        </View>

        {/* --- RECENT TRIPS SECTION --- */}
        <View style={{ paddingHorizontal: spacing.sp4, marginTop: spacing.sp6 }}>
          <View style={styles.sectionHeader}>
            <Typography variant="sectionTitle" style={{ fontWeight: '900' }}>Départs imminents</Typography>
            <TouchableOpacity>
              <Typography variant="captionBold" color={colors.primary}>Voir tout</Typography>
            </TouchableOpacity>
          </View>

          <View style={styles.tripsGrid}>
            {isTripsLoading ? (
              <LoadingState message="Recherche des trajets..." />
            ) : isTripsError ? (
              <Typography variant="body">Erreur lors de la récupération.</Typography>
            ) : (
              recentTrips?.map((trip: any) => (
                <TripCardV2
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
      <Modal visible={modalVisible} variant="bottomSheet" title={selectionType === 'from' ? 'Départ' : 'Destination'} onClose={() => setModalVisible(false)}>
        <View style={{ marginBottom: 14 }}>
          <Input
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Chercher une wilaya..."
            leftIcon={<Search size={20} color={colors.textSecondary} />}
          />
        </View>

        {leadsWilayas ? <LoadingState /> : (
          <FlatList
            data={filteredWilayas}
            keyExtractor={(item) => item.code.toString()}
            contentContainerStyle={styles.wilayaList}
            renderItem={({ item }) => (
              <TouchableOpacity style={[styles.wilayaItem, { borderBottomColor: colors.border }]} onPress={() => selectWilaya(item)}>
                <View style={[styles.wilayaIcon, { backgroundColor: colors.slateSoft }]}><Typography variant="bodyBold" color={colors.primary}>{item.code}</Typography></View>
                <View style={styles.wilayaNames}><Typography variant="bodyBold" style={{ color: colors.textPrimary }}>{item.name}</Typography><Typography variant="caption" style={{ color: colors.textSecondary }}>{item.name_ar}</Typography></View>
                <ChevronRight size={20} color={colors.border} />
              </TouchableOpacity>
            )}
          />
        )}
      </Modal>

      <Modal visible={seatsModalVisible} variant="dialog" title="Nombre de places" onClose={() => setSeatsModalVisible(false)}>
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

        <Button label="Valider" onPress={() => setSeatsModalVisible(false)} style={{ height: 56, marginTop: 24 }} variant="primary" size="lg" />
      </Modal>

      <Modal visible={showDatePicker} variant="dialog" title="Choisir une date" onClose={() => setShowDatePicker(false)}>
        <View style={{ marginVertical: 20 }}>
          <CalendarPicker
            selectedDate={date}
            onChange={(selectedDate) => {
              setDate(selectedDate);
              setShowDatePicker(false);
            }}
            minDate={new Date()}
          />
        </View>
      </Modal>
    </Animated.View>
  );
};

const makeStyles = (colors: any) => StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingBottom: 100 },

  // HEADER — Modern & Contextual
  headerContainer: {
    paddingHorizontal: spacing.sp6,
    paddingBottom: spacing.sp5,
  },
  headerMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sp4,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 18,
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
    marginLeft: spacing.sp3,
  },
  weatherContext: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: spacing.sp3,
    marginTop: spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sp3,
  },
  actionBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.sm,
  },
  notifBadge: {
    position: 'absolute',
    top: spacing.sp3,
    right: spacing.sp3,
    width: spacing.sp2,
    height: spacing.sp2,
    borderRadius: radius.full,
    backgroundColor: colors.danger,
    borderWidth: 1.5,
    borderColor: colors.surface,
    zIndex: 1,
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.primaryLight,
  },
  // PREMIUM SEARCH CARD
  searchContainer: {
    paddingHorizontal: spacing.sp6,
    zIndex: 10,
  },
  premiumCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    padding: spacing.sp6,
    ...shadows.xl,
    borderWidth: 1,
    borderColor: colors.border + '30',
  },
  inputStack: { gap: 0 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sp3,
  },
  iconContainer: {
    width: 44, height: 44,
    borderRadius: radius.btn.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchTextInput: {
    flex: 1,
    marginLeft: spacing.sp4,
  },
  inputLabel: {
    color: colors.primary,
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    letterSpacing: 1.5,
    marginBottom: spacing.xs,
  },
  valTextLarge: {
    fontSize: typography.h3.fontSize,
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
  },
  lineWithSwap: {
    height: spacing.sp5,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: spacing.xs,
  },
  horizontalDivider: {
    height: 1,
    backgroundColor: colors.border + '30',
    marginHorizontal: spacing.sp10,
  },
  swapFab: {
    position: 'absolute',
    right: 0,
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
    borderWidth: 4,
    borderColor: colors.surface,
  },
  premiumDivider: {
    height: 1,
    backgroundColor: colors.border + '30',
    marginVertical: spacing.sp5,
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
    gap: spacing.sp3,
    paddingVertical: spacing.xs,
  },
  vertDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border + '30',
    marginHorizontal: spacing.sp4,
  },
  actionText: {
    fontSize: typography.bodyLg.fontSize,
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
  },
  searchButtonFixed: {
    marginTop: spacing.sp7,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...shadows.primary,
  },
  searchGradient: {
    height: 64,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sp2,
  },

  // SECTIONS
  sectionWrap: { marginTop: spacing.sp10, paddingHorizontal: spacing.sp6 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sp5,
  },
  tripsGrid: { gap: spacing.sp4 },

  // MODAL STYLES
  modalContainer: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.sp6 },
  closeBtn: { padding: spacing.sp2, backgroundColor: colors.surface, borderRadius: radius.btn.lg, ...shadows.sm },
  modalSearch: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, marginHorizontal: spacing.sp6, padding: spacing.sp3, borderRadius: radius.lg, ...shadows.sm },
  modalInput: { flex: 1, marginLeft: spacing.sp2, fontSize: typography.body.fontSize, color: colors.textPrimary, fontFamily: fontFamilies.primary, fontWeight: fontWeights.semiBold },
  wilayaList: { padding: spacing.sp6 },
  wilayaItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sp4, borderBottomWidth: 1, borderBottomColor: colors.border + '30' },
  wilayaIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.slateSoft, justifyContent: 'center', alignItems: 'center' },
  wilayaNames: { flex: 1, marginLeft: spacing.sp4 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  seatsModal: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: spacing.sp6, paddingBottom: spacing.sp10 },
  seatsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeBtnSmall: { width: 32, height: 32, borderRadius: radius.full, backgroundColor: colors.slateSoft, justifyContent: 'center', alignItems: 'center' },
  seatsCounter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: spacing.sp8 },
  counterBtn: { width: 64, height: 64, borderRadius: radius.full, backgroundColor: colors.slateSoft, justifyContent: 'center', alignItems: 'center' },
  counterBtnDisabled: { opacity: 0.2 },
  seatsDisplay: { alignItems: 'center' },
  footerSpace: { height: 120 },
});

export default HomeScreen;
