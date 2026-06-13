import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  Platform,
  Dimensions,
  Alert,
  StatusBar
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useNavigation, useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Clock,
  QrCode,
  MessageCircle,
  ArrowRight,
  CheckCircle2,
  XCircle,
  History,
  Car,
  MapPin,
  Luggage,
  Ban,
  Star as StarIcon,
} from 'lucide-react-native';
import { formatDateDDMonth, formatTimeHHmm } from '../../utils/date';
import { differenceInMinutes, addMinutes, format } from 'date-fns';
import { colors as AppColors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  FadeInDown,
} from 'react-native-reanimated';

import { bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { socketOn, socketOff } from '../../hooks/useSocket';
import { Card, Button as DSButton, Avatar, Badge, ListItem } from '../../components/index';

const { width } = Dimensions.get('window');
const TABS = ['À venir', 'Passés', 'Annulés'];

type TripsRouteParams = { initialTab?: 'upcoming' | 'past' | 'cancelled' };
const TAB_INDEX: Record<NonNullable<TripsRouteParams['initialTab']>, number> = {
  upcoming: 0,
  past: 1,
  cancelled: 2,
};

// ── Helper: compute arrival time ──────────────────────────────
const computeArrivalTime = (trip: any): string | null => {
  // 1. Try direct arrival fields
  const directArrival = trip?.arrival?.time || trip?.estimatedArrival || trip?.estimated_arrival;
  if (directArrival) {
    try {
      const d = new Date(directArrival);
      if (!isNaN(d.getTime())) return format(d, 'HH:mm');
    } catch {}
  }
  // 2. Calculate from departure_time + duration_minutes
  const depTime = trip?.departure_time || trip?.departure?.time;
  const durMins = trip?.durationMinutes || trip?.distance?.durationMinutes || trip?.duration_minutes;
  if (depTime && durMins) {
    try {
      const dep = new Date(depTime);
      if (!isNaN(dep.getTime())) {
        return format(addMinutes(dep, durMins), 'HH:mm');
      }
    } catch {}
  }
  // 3. duration exists but no departure — show tilde
  if (durMins) return '~';
  return null;
};

// ── Helper: format duration ──────────────────────────────────
const formatDuration = (trip: any): string => {
  let duration = trip?.durationMinutes || trip?.distance?.durationMinutes || trip?.duration_minutes || 0;
  if (duration === 0) {
    try {
      const start = new Date(trip?.departure_time || trip?.departure?.time);
      const end = new Date(trip?.estimated_arrival || trip?.estimatedArrival || trip?.arrival?.time);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
        duration = Math.max(0, differenceInMinutes(end, start));
      }
    } catch {}
  }
  const h = Math.floor(duration / 60);
  const m = duration % 60;
  if (h > 0) return `${h}h ${m > 0 ? `${m < 10 ? '0' : ''}${m}m` : ''}`.trim();
  return `${m}m`;
};

// ── Status config ─────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { color: string; bgColor: string; label: string }> = {
  confirmed: { color: '#16A34A', bgColor: '#DCFCE7', label: 'CONFIRMÉ' },
  pending:   { color: '#D97706', bgColor: '#FEF3C7', label: 'EN ATTENTE' },
  cancelled: { color: '#DC2626', bgColor: '#FEE2E2', label: 'ANNULÉ' },
  completed: { color: '#6B7280', bgColor: '#F3F4F6', label: 'TERMINÉ' },
};

// ── QR Pulse animation component ─────────────────────────────
const PulsingQrButton = ({ onPress, colors: themeColors }: { onPress: () => void; colors: any }) => {
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[
        styles.billetBtn,
        { backgroundColor: themeColors.primary },
      ]}
    >
      <Reanimated.View style={animStyle}>
        <QrCode size={16} color="white" />
      </Reanimated.View>
      <Typography variant="micro" color="white" style={{ fontWeight: '800', marginLeft: 6 }}>
        Billet
      </Typography>
    </TouchableOpacity>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════
const TripsScreen = () => {
  const { colors, isDark } = useTheme();
  const route = useRoute<RouteProp<Record<string, TripsRouteParams>, string>>();
  const initialTab = route.params?.initialTab ? TAB_INDEX[route.params.initialTab] : 0;
  const [activeTab, setActiveTab] = useState(initialTab);
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const { data: bookings, isLoading, refetch } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: async () => {
      const res = await bookingsApi.getMyBookings();
      const data = res.data?.data || res.data;
      return Array.isArray(data) ? data : [];
    },
    enabled: !!user,
  });

  const queryClient = useQueryClient();
  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId, 'Annulation par le passager'),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      // wallet-paid bookings are refunded automatically
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-history'] });
    },
    onError: (e: any) => {
      Alert.alert('Erreur', e?.response?.data?.message || "Impossible d'annuler la réservation.");
    },
  });

  const confirmCancelBooking = (item: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const wasWalletPaid = item.paymentMethod === 'wallet' || item.payment_method === 'wallet';
    Alert.alert(
      'Annuler la réservation ?',
      wasWalletPaid
        ? 'Le montant payé sera automatiquement remboursé sur votre portefeuille.'
        : 'Cette action est définitive. Le conducteur sera notifié.',
      [
        { text: 'Non, garder', style: 'cancel' },
        { text: 'Oui, annuler', style: 'destructive', onPress: () => cancelMutation.mutate(item.id) },
      ]
    );
  };

  // Force refetch when screen gains focus
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  // --- REAL-TIME UPDATES via Socket.IO singleton ---
  useEffect(() => {
    const handleBookingCancelled = (_payload: any) => {
      refetch();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      if (activeTab === 0) {
        Alert.alert(
          "Trajet Annulé",
          "Un de vos trajets a été annulé par le conducteur.",
          [{ text: "OK", onPress: () => setActiveTab(2) }]
        );
      }
    };
    const handleBookingConfirmed = (_payload: any) => {
      refetch();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };
    const handleBookingNew = (_payload: any) => { refetch(); };

    socketOn('booking:cancelled', handleBookingCancelled);
    socketOn('booking:confirmed', handleBookingConfirmed);
    socketOn('booking:new', handleBookingNew);
    return () => {
      socketOff('booking:cancelled', handleBookingCancelled);
      socketOff('booking:confirmed', handleBookingConfirmed);
      socketOff('booking:new', handleBookingNew);
    };
  }, [refetch, activeTab]);

  const filteredBookings = useMemo(() => {
    if (!bookings) return [];
    return bookings.filter((b: any) => {
      if (activeTab === 0) return b.status === 'confirmed' || b.status === 'pending';
      if (activeTab === 1) return b.status === 'completed';
      if (activeTab === 2) return b.status === 'cancelled';
      return true;
    });
  }, [bookings, activeTab]);

  // --- PREMIUM TICKET CARD ---
  const TicketCardUI = ({ item, index }: { item: any; index: number }) => {
    const trip = item.trip;
    if (!trip) return null;

    const statusCfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.confirmed;
    const isPast = activeTab !== 0;
    const arrivalTime = computeArrivalTime(trip);
    const duration = formatDuration(trip);
    const isDriverVerified = trip?.driver?.isVerified || trip?.driver?.verification_status === 'verified';

    return (
      <Reanimated.View entering={FadeInDown.delay(index * 80).duration(400).springify()}>
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={() => navigation.navigate('Ticket', { bookingId: item.id })}
          style={[
            styles.cardOuter,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border + '40',
              opacity: isPast ? 0.85 : 1,
            },
            shadows.card,
          ]}
        >
          {/* Status accent border (left) */}
          <View style={[styles.accentBorder, { backgroundColor: statusCfg.color }]} />

          <View style={styles.cardInner}>
            {/* ── HEADER: Date + Status ────────────────────── */}
            <View style={styles.cardHeader}>
              <View style={styles.dateRow}>
                <Calendar size={13} color={colors.textMuted} />
                <Typography variant="caption" color={colors.textMuted} style={styles.dateText}>
                  {formatDateDDMonth(trip.departure_time || trip.departure?.date) || "Date à venir"}
                </Typography>
              </View>
              <View style={[styles.statusPill, { backgroundColor: statusCfg.bgColor }]}>
                <Typography style={[styles.statusText, { color: statusCfg.color }]}>
                  {statusCfg.label}
                </Typography>
              </View>
            </View>

            {/* ── ROUTE SECTION ────────────────────────────── */}
            <View style={styles.routeSection}>
              {/* Departure */}
              <View style={styles.routeEnd}>
                <Typography variant="h3" color={colors.textPrimary} style={styles.timeText}>
                  {formatTimeHHmm(trip.departure?.time || trip.departure_time)}
                </Typography>
                <Typography variant="bodyBold" color={colors.textPrimary} numberOfLines={1} style={styles.cityText}>
                  {trip.from?.city || trip.departure?.cityName || "Départ"}
                </Typography>
              </View>

              {/* Route line + duration + car icon */}
              <View style={styles.routeMiddle}>
                <View style={[styles.durationPill, { backgroundColor: colors.primary + '15' }]}>
                  <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800', fontSize: 10 }}>
                    {duration}
                  </Typography>
                </View>
                <View style={styles.routeLineContainer}>
                  <View style={[styles.routeDot, { backgroundColor: colors.primary }]} />
                  <View style={[styles.routeLine, { borderColor: colors.textMuted + '40' }]} />
                  <Car size={14} color={colors.primary} style={styles.carIcon} />
                  <View style={[styles.routeLine, { borderColor: colors.textMuted + '40' }]} />
                  <View style={[styles.routeDot, { backgroundColor: statusCfg.color }]} />
                </View>
              </View>

              {/* Arrival */}
              <View style={[styles.routeEnd, { alignItems: 'flex-end' }]}>
                <Typography variant="h3" color={colors.textPrimary} style={styles.timeText}>
                  {arrivalTime || '~'}
                </Typography>
                <Typography variant="bodyBold" color={colors.textPrimary} numberOfLines={1} style={styles.cityText}>
                  {trip.to?.city || trip.arrival?.cityName || "Arrivée"}
                </Typography>
              </View>
            </View>

            {/* ── SEPARATOR ───────────────────────────────── */}
            <View style={[styles.separator, { backgroundColor: colors.border + '30' }]} />

            {/* ── FOOTER: Driver + Actions ─────────────────── */}
            <View style={styles.cardFooter}>
              {/* Driver info */}
              <View style={styles.driverRow}>
                <View style={styles.avatarContainer}>
                  {isDriverVerified && (
                    <View style={[styles.verifiedRing, { borderColor: colors.primary }]} />
                  )}
                  <Avatar uri={trip.driver?.avatarUrl} size="md" />
                  {isDriverVerified && (
                    <View style={[styles.verifiedBadge, { backgroundColor: colors.primary }]}>
                      <CheckCircle2 size={8} color="white" />
                    </View>
                  )}
                </View>
                <View style={styles.driverInfo}>
                  <Typography variant="captionBold" color={colors.textPrimary} numberOfLines={1}>
                    {trip.driver?.fullName || 'Conducteur'}
                  </Typography>
                  <Typography variant="micro" color={colors.textSecondary} numberOfLines={1}>
                    {trip.vehicle?.model || trip.vehicle?.make ? `${trip.vehicle?.make || ''} ${trip.vehicle?.model || ''}`.trim() : 'Véhicule'}
                  </Typography>
                </View>
              </View>

              {/* Action buttons */}
              <View style={styles.actionButtons}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('ChatDetail', {
                    tripId: trip.id,
                    receiverId: trip.driver?.id || trip.driverId,
                    otherUserName: trip.driver?.firstName || trip.driver?.fullName || 'Conducteur',
                    otherUser: trip.driver
                  })}
                  style={[styles.ghostBtn, { borderColor: colors.border }]}
                >
                  <MessageCircle size={18} color={colors.textSecondary} />
                </TouchableOpacity>

                <PulsingQrButton
                  onPress={() => navigation.navigate('Ticket', { bookingId: item.id })}
                  colors={colors}
                />
              </View>
            </View>

            {/* ── Cancel — upcoming bookings only ─────────── */}
            {['pending', 'confirmed'].includes(item.status) && (
              <TouchableOpacity
                onPress={() => confirmCancelBooking(item)}
                disabled={cancelMutation.isPending}
                style={{
                  flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                  marginTop: 12, paddingVertical: 11, borderRadius: 12,
                  backgroundColor: '#DC262612', borderWidth: 1, borderColor: '#DC262640',
                  opacity: cancelMutation.isPending ? 0.6 : 1,
                }}
              >
                <XCircle size={16} color="#DC2626" />
                <Typography variant="captionBold" style={{ color: '#DC2626' }}>
                  {cancelMutation.isPending ? 'Annulation...' : 'Annuler la réservation'}
                </Typography>
              </TouchableOpacity>
            )}

            {/* ── Rate the driver — completed trips only ──── */}
            {item.status === 'completed' && (
              <TouchableOpacity
                onPress={() => navigation.navigate('RateUser', {
                  bookingId: item.id,
                  reviewee: {
                    id: trip.driver?.id || trip.driverId,
                    name: trip.driver?.fullName || trip.driver?.firstName || 'Conducteur',
                    photo: trip.driver?.avatarUrl || null,
                    role: 'driver',
                  },
                })}
                style={{
                  flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                  marginTop: 12, paddingVertical: 11, borderRadius: 12,
                  backgroundColor: '#F59E0B18', borderWidth: 1, borderColor: '#F59E0B50',
                }}
              >
                <StarIcon size={16} color="#F59E0B" fill="#F59E0B" />
                <Typography variant="captionBold" style={{ color: '#F59E0B' }}>
                  Noter le conducteur
                </Typography>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Reanimated.View>
    );
  };

  // ── Empty states per tab ──────────────────────────────────
  const emptyStates = [
    { icon: <Luggage size={48} color={colors.textMuted} strokeWidth={1.5} />, title: 'Aucun voyage à venir', subtitle: 'Réservez votre prochain trajet et il apparaîtra ici.' },
    { icon: <History size={48} color={colors.textMuted} strokeWidth={1.5} />, title: 'Aucun voyage passé', subtitle: "Vos trajets terminés s'afficheront ici." },
    { icon: <Ban size={48} color={colors.textMuted} strokeWidth={1.5} />, title: 'Aucune annulation', subtitle: "C'est une bonne nouvelle ! Aucun trajet annulé." },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {/* Background pattern */}
      <Image
        source={require('../../Image/full_page_zellige_background_image.png')}
        style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.05 : 0.08 }]}
        contentFit="cover"
      />

      {/* Fixed Header */}
      <View style={[styles.headerWrapper, { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
        <BlurBox intensity={90} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />

        <View style={[styles.header, { borderBottomWidth: 0, borderBottomColor: 'transparent' }]}>
          <Typography variant="sectionTitle" color={colors.textPrimary} style={{ fontWeight: '800' }}>Mes Voyages</Typography>
          <TouchableOpacity style={{ width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surfaceElevated }}>
            <Calendar size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          {TABS.map((tab, index) => (
            <TouchableOpacity
              key={tab}
              style={styles.tab}
              onPress={() => { setActiveTab(index); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            >
              <Typography
                variant="bodyMedium"
                style={{ fontWeight: activeTab === index ? '800' : '600' }}
                color={activeTab === index ? colors.primary : colors.textMuted}
              >
                {tab}
              </Typography>
              {activeTab === index && (
                <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: colors.primary, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* List */}
      <Container padding={0} style={{ flex: 1, backgroundColor: 'transparent' }}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={filteredBookings}
            keyExtractor={(item, index) => (item?.id || index).toString()}
            renderItem={({ item, index }) => <TicketCardUI item={item} index={index} />}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={{ marginTop: 60 }}>
                <EmptyState
                  icon={emptyStates[activeTab]?.icon}
                  title={emptyStates[activeTab]?.title || "Aucun voyage"}
                  subtitle={emptyStates[activeTab]?.subtitle}
                  actionLabel={activeTab === 0 ? "Rechercher un trajet" : undefined}
                  onAction={activeTab === 0 ? () => navigation.navigate('Home') : undefined}
                />
              </View>
            }
          />
        )}
      </Container>
    </View>
  );
};

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  container: { flex: 1 },
  headerWrapper: { paddingTop: Platform.OS === 'ios' ? 50 : 30, zIndex: 10, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  tabContainer: { flexDirection: 'row', paddingHorizontal: spacing.xl },
  tab: { paddingRight: spacing.xl, paddingVertical: spacing.md, position: 'relative' },
  list: { padding: spacing.xl, paddingBottom: 160 },

  // ── Card ─────────────────────────────────────────────────
  cardOuter: {
    borderRadius: 18,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    flexDirection: 'row',
  },
  accentBorder: {
    width: 4,
    borderTopLeftRadius: 18,
    borderBottomLeftRadius: 18,
  },
  cardInner: {
    flex: 1,
    padding: spacing.lg,
  },

  // ── Header ───────────────────────────────────────────────
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    textTransform: 'capitalize',
    fontWeight: '600',
    fontSize: 12,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // ── Route ────────────────────────────────────────────────
  routeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  routeEnd: {
    flex: 3,
  },
  timeText: {
    fontWeight: '900',
    fontSize: 22,
    lineHeight: 26,
  },
  cityText: {
    fontWeight: '700',
    fontSize: 14,
    marginTop: 2,
  },
  routeMiddle: {
    flex: 3,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  durationPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 6,
  },
  routeLineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  routeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  routeLine: {
    flex: 1,
    height: 0,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  carIcon: {
    marginHorizontal: 4,
  },

  // ── Separator ────────────────────────────────────────────
  separator: {
    height: 1,
    marginVertical: spacing.md,
  },

  // ── Footer ───────────────────────────────────────────────
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  avatarContainer: {
    position: 'relative',
  },
  verifiedRing: {
    position: 'absolute',
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: 999,
    borderWidth: 2,
    zIndex: 0,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    borderWidth: 2,
    borderColor: 'white',
  },
  driverInfo: {
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ghostBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  billetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 12,
  },
});

export default TripsScreen;