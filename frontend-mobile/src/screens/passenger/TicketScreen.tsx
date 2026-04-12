import React, { useEffect } from 'react';
import { Share, ActivityIndicator, View, StyleSheet, TouchableOpacity, ScrollView, Platform, Linking, Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ArrowLeft, Share2, Car, MapPin, Calendar, Users, QrCode, ShieldCheck, Phone, MessageSquare, Info, Sparkles, X, HelpCircle, Clock, CreditCard, User } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import QRCode from 'react-native-qrcode-svg';
import { useQuery } from '@tanstack/react-query';
import { formatDateDDMonth, formatTimeHHmm } from '../../utils/date';
import { addMinutes, format } from 'date-fns';
import { useTheme } from '../../context/ThemeContext';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  FadeInDown,
  FadeIn,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

// DS imports
import { Card, Button, Typography, Badge, Avatar } from '../../components/index';
import { spacing, radius, shadows, fontFamilies } from '../../constants/theme';

import { bookingsApi } from '../../services/api';
import { useSocket, socketOn, socketOff } from '../../hooks/useSocket';
import { useAuthStore } from '../../store/authStore';

// ── Helper: compute arrival time ──────────────────────────────
const computeArrivalTime = (trip: any): string => {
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
  if (durMins) return '~';
  return '--:--';
};

// ── Helper: format duration ──────────────────────────────────
const formatDuration = (trip: any): string => {
  const mins = trip?.durationMinutes || trip?.distance?.durationMinutes || trip?.duration_minutes;
  if (!mins) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h${m > 0 ? (m < 10 ? `0${m}` : m) : '00'}` : `${m}min`;
};

// ── Zigzag Perforated Edge ───────────────────────────────────
const ZigzagEdge = ({ color, bgColor }: { color: string; bgColor: string }) => {
  const zigzagCount = 30;
  const zigzagWidth = 12;
  let pathD = `M 0 0`;
  for (let i = 0; i < zigzagCount; i++) {
    const x1 = i * zigzagWidth + zigzagWidth / 2;
    const x2 = (i + 1) * zigzagWidth;
    pathD += ` L ${x1} 8 L ${x2} 0`;
  }
  return (
    <View style={styles.zigzagContainer}>
      <View style={[styles.zigzagCircleLeft, { backgroundColor: bgColor }]} />
      <Svg height="8" width="100%" style={{ flex: 1 }}>
        <Path d={pathD} fill="none" stroke={color} strokeWidth="1" strokeDasharray="3,3" />
      </Svg>
      <View style={[styles.zigzagCircleRight, { backgroundColor: bgColor }]} />
    </View>
  );
};

// ── QR Pulse ─────────────────────────────────────────────────
const PulsingQR = ({ bookingId, isCancelled }: { bookingId: string; isCancelled: boolean }) => {
  const { colors } = useTheme();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!isCancelled) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.03, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    }
  }, [isCancelled]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <Reanimated.View style={[styles.qrWrapper, animStyle]}>
      <View style={[styles.qrInner, shadows.md]}>
        <QRCode
          value={bookingId || 'TEST_CODE'}
          size={160}
          backgroundColor="white"
          color="black"
        />
        {isCancelled && (
          <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center' }]}>
            <View style={{ backgroundColor: colors.danger, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 10, transform: [{ rotate: '-15deg' }] }}>
              <Typography variant="bodyBold" color="white">ANNULÉ</Typography>
            </View>
          </View>
        )}
      </View>
    </Reanimated.View>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════
const TicketScreen = () => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();

  const { bookingId } = route.params as any || {};

  const { user } = useAuthStore();
  const { data: booking, isLoading, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: async () => {
      const res = await bookingsApi.getById(bookingId);
      return res.data.data;
    },
    enabled: !!bookingId,
  });

  React.useEffect(() => {
    if (!user) return;

    const handleBookingUpdate = (payload: any) => {
      if (payload.bookingId === bookingId) {
        refetch();
        if (payload.status === 'cancelled' || payload.event === 'booking:cancelled') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    };

    socketOn('booking:cancelled', handleBookingUpdate);
    socketOn('booking:confirmed', handleBookingUpdate);

    return () => {
      socketOff('booking:cancelled', handleBookingUpdate);
      socketOff('booking:confirmed', handleBookingUpdate);
    };
  }, [user, bookingId]);

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const bookingCode = `BK-${bookingId?.slice(-6).toUpperCase() || '123456'}`;
    const trip = booking?.trip;
    const fromCity = trip?.from?.city || trip?.departure?.cityName || 'Départ';
    const toCity = trip?.to?.city || trip?.arrival?.cityName || 'Arrivée';
    const depTime = formatTimeHHmm(trip?.departure?.time || trip?.departure_time);
    const dateStr = formatDateDDMonth(trip?.departure?.date || trip?.departure_time);
    const price = booking?.totalPrice || 0;

    try {
      await Share.share({
        message: `🚗 RohWinBghit — Mon billet\n\n📍 ${fromCity} → ${toCity}\n📅 ${dateStr} à ${depTime}\n💰 ${price} DZD\n🎫 Réf: ${bookingCode}\n\nروح وين بغيت`,
      });
    } catch (error) {
      console.error(error);
    }
  };

  if (isLoading || !booking) {
    return (
      <View style={[styles.wrapper, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const { trip } = booking;
  const bookingCode = `BK-${bookingId?.slice(-6).toUpperCase() || '123456'}`;
  const isCancelled = booking.status === 'cancelled';
  const arrivalTime = computeArrivalTime(trip);
  const duration = formatDuration(trip);

  const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
    confirmed: { color: '#16A34A', bg: '#DCFCE7', label: 'CONFIRMÉ' },
    pending:   { color: '#D97706', bg: '#FEF3C7', label: 'EN ATTENTE' },
    cancelled: { color: '#DC2626', bg: '#FEE2E2', label: 'ANNULÉ' },
    completed: { color: '#6B7280', bg: '#F3F4F6', label: 'TERMINÉ' },
  };
  const stCfg = statusConfig[booking.status] || statusConfig.confirmed;

  const bgGradient: [string, string, ...string[]] = isDark
    ? ['#0F172A', '#1E293B', '#0F172A']
    : [colors.primary, '#1B6B3A', '#145430'];

  return (
    <View style={styles.wrapper}>
      <LinearGradient colors={bgGradient} style={StyleSheet.absoluteFill} />

      <Image
        source={require('../../Image/full_page_zellige_background_image.png')}
        style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.08 : 0.04 }]}
        contentFit="cover"
        cachePolicy="memory-disk"
      />

      <View style={styles.mainContainer}>
        {/* ── HEADER ────────────────────────────────────── */}
        <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 60 : 40 }]}>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.goBack();
            }}
            style={styles.headerBtn}
          >
            <X size={24} color="white" />
          </TouchableOpacity>
          <Typography variant="bodyBold" color="white" style={{ letterSpacing: 1 }}>VOTRE BILLET</Typography>
          <TouchableOpacity onPress={handleShare} style={styles.headerBtn}>
            <Share2 size={22} color="white" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* ═══════════════════════════════════════════════ */}
          {/* TICKET CARD                                     */}
          {/* ═══════════════════════════════════════════════ */}
          <Reanimated.View entering={FadeInDown.duration(500).springify()}>
            <View style={[styles.ticketCard, { backgroundColor: colors.surface }, shadows.lg]}>

              {/* ── Ticket Header: Brand + Status ──────── */}
              <View style={styles.ticketHeader}>
                <View style={styles.brandRow}>
                  <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
                    <Car size={18} color="white" fill="white" />
                  </View>
                  <View style={styles.brandText}>
                    <Typography variant="bodyBold" color={colors.textPrimary} style={{ fontSize: 15 }}>
                      RohWinBghit
                    </Typography>
                    <Typography variant="micro" color={colors.textMuted} style={{ fontSize: 10 }}>
                      Boarding Pass
                    </Typography>
                  </View>
                </View>
                <View style={[styles.statusPill, { backgroundColor: stCfg.bg }]}>
                  <View style={[styles.statusDot, { backgroundColor: stCfg.color }]} />
                  <Typography style={[styles.statusLabel, { color: stCfg.color }]}>
                    {stCfg.label}
                  </Typography>
                </View>
              </View>

              {/* ── Route Section ──────────────────────── */}
              <View style={styles.routeSection}>
                {/* Departure */}
                <View style={styles.routeCity}>
                  <Typography variant="micro" color={colors.textMuted} style={styles.routeLabel}>
                    DÉPART
                  </Typography>
                  <Typography style={[styles.routeTime, { color: colors.textPrimary }]}>
                    {formatTimeHHmm(trip?.departure?.time || trip?.departure_time)}
                  </Typography>
                  <Typography variant="bodyBold" color={colors.textPrimary} style={styles.routeCityName} numberOfLines={1}>
                    {trip?.from?.city || trip?.departure?.cityName || 'Départ'}
                  </Typography>
                  <Typography variant="micro" color={colors.textSecondary} numberOfLines={1}>
                    {trip?.from?.address || ''}
                  </Typography>
                </View>

                {/* Route connector */}
                <View style={styles.routeConnector}>
                  <View style={[styles.durBadge, { backgroundColor: colors.primary + '12' }]}>
                    <Clock size={10} color={colors.primary} />
                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800', marginLeft: 3, fontSize: 10 }}>
                      {duration}
                    </Typography>
                  </View>
                  <View style={styles.connectorLine}>
                    <View style={[styles.connDot, { backgroundColor: colors.primary }]} />
                    <View style={[styles.connDash, { borderColor: colors.border }]} />
                    <Car size={16} color={colors.primary} />
                    <View style={[styles.connDash, { borderColor: colors.border }]} />
                    <View style={[styles.connDot, { backgroundColor: colors.danger }]} />
                  </View>
                </View>

                {/* Arrival */}
                <View style={[styles.routeCity, { alignItems: 'flex-end' }]}>
                  <Typography variant="micro" color={colors.textMuted} style={styles.routeLabel}>
                    ARRIVÉE
                  </Typography>
                  <Typography style={[styles.routeTime, { color: colors.textPrimary }]}>
                    {arrivalTime}
                  </Typography>
                  <Typography variant="bodyBold" color={colors.textPrimary} style={[styles.routeCityName, { textAlign: 'right' }]} numberOfLines={1}>
                    {trip?.to?.city || trip?.arrival?.cityName || 'Arrivée'}
                  </Typography>
                  <Typography variant="micro" color={colors.textSecondary} numberOfLines={1} style={{ textAlign: 'right' }}>
                    {trip?.to?.address || ''}
                  </Typography>
                </View>
              </View>

              {/* ── Info Grid ──────────────────────────── */}
              <View style={[styles.infoGrid, { backgroundColor: colors.background + '80' }]}>
                <View style={styles.gridCell}>
                  <Calendar size={14} color={colors.textMuted} />
                  <Typography variant="micro" color={colors.textMuted} style={styles.gridLabel}>DATE</Typography>
                  <Typography variant="bodyBold" color={colors.textPrimary} style={styles.gridValue}>
                    {formatDateDDMonth(trip?.departure?.date || trip?.departure_time)}
                  </Typography>
                </View>
                <View style={[styles.gridDivider, { backgroundColor: colors.border + '40' }]} />
                <View style={styles.gridCell}>
                  <Users size={14} color={colors.textMuted} />
                  <Typography variant="micro" color={colors.textMuted} style={styles.gridLabel}>PLACES</Typography>
                  <Typography variant="bodyBold" color={colors.textPrimary} style={styles.gridValue}>
                    {booking.numSeats || 1} Siège(s)
                  </Typography>
                </View>
                <View style={[styles.gridDividerH, { backgroundColor: colors.border + '40' }]} />
                <View style={styles.gridCell}>
                  <User size={14} color={colors.textMuted} />
                  <Typography variant="micro" color={colors.textMuted} style={styles.gridLabel}>CONDUCTEUR</Typography>
                  <Typography variant="bodyBold" color={colors.textPrimary} style={styles.gridValue} numberOfLines={1}>
                    {trip?.driver?.firstName || trip?.driver?.fullName || 'Chauffeur'}
                  </Typography>
                </View>
                <View style={[styles.gridDivider, { backgroundColor: colors.border + '40' }]} />
                <View style={styles.gridCell}>
                  <CreditCard size={14} color={colors.textMuted} />
                  <Typography variant="micro" color={colors.textMuted} style={styles.gridLabel}>PRIX</Typography>
                  <Typography variant="bodyBold" color={colors.primary} style={styles.gridValue}>
                    {booking.totalPrice || 0} DZD
                  </Typography>
                </View>
              </View>

              {/* ── Zigzag Tear Line ───────────────────── */}
              <ZigzagEdge
                color={colors.border}
                bgColor={isDark ? colors.background : colors.primary}
              />

              {/* ── QR Section ─────────────────────────── */}
              <View style={[styles.qrSection, { backgroundColor: colors.surfaceElevated }]}>
                <PulsingQR bookingId={bookingId} isCancelled={isCancelled} />

                <Typography variant="caption" color={colors.textMuted} style={styles.qrHint}>
                  Scanner ce code au moment du départ
                </Typography>

                <View style={[styles.refBadge, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Typography style={[styles.refText, { color: colors.textPrimary }]}>
                    {bookingCode}
                  </Typography>
                </View>
              </View>
            </View>
          </Reanimated.View>

          {/* ── Action Buttons ────────────────────────── */}
          <Reanimated.View entering={FadeInDown.delay(200).duration(400).springify()} style={styles.actionsContainer}>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionCard, { backgroundColor: '#1D6FA4' }]}
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  const phone = trip?.driver?.phone;
                  if (phone) Linking.openURL(`tel:${phone}`);
                }}
              >
                <Phone size={22} color="white" />
                <Typography variant="micro" color="white" style={styles.actionLabel}>APPELER</Typography>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionCard, { backgroundColor: '#2E8B4A' }]}
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  navigation.navigate('ChatDetail', {
                    tripId: trip?.id,
                    receiverId: trip?.driver?.id || trip?.driverId,
                    otherUserName: trip?.driver?.firstName || trip?.driver?.fullName || 'Conducteur',
                    otherUser: trip?.driver,
                  });
                }}
              >
                <MessageSquare size={22} color="white" />
                <Typography variant="micro" color="white" style={styles.actionLabel}>CHAT</Typography>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionCard, { backgroundColor: '#D97706' }]}
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  navigation.navigate('ContactSupport');
                }}
              >
                <HelpCircle size={22} color="white" />
                <Typography variant="micro" color="white" style={styles.actionLabel}>AIDE</Typography>
              </TouchableOpacity>
            </View>

            <Button
              label="Suivre le chauffeur en direct"
              variant="primary"
              fullWidth
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('LiveTracking', { bookingId, tripId: trip.id, driverId: trip.driver?.id, driverPhone: trip.driver?.phone });
              }}
              leftIcon={<MapPin size={20} color="white" />}
              style={{ marginTop: 20 }}
            />

            <Button
              label="Retour à l'Accueil"
              variant="secondary"
              fullWidth
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('MainTabs');
              }}
              style={{ marginTop: 20 }}
            />

            {/* ── Security footer ──────────────────── */}
            <View style={styles.secureBottom}>
              <ShieldCheck size={14} color="#2E8B4A" />
              <Typography variant="micro" color="white" style={styles.secureText}>
                Réservation protégée par RohWinBghit Security
              </Typography>
            </View>
          </Reanimated.View>
        </ScrollView>
      </View>
    </View>
  );
};

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  mainContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    zIndex: 10,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: 60,
  },

  // ── Ticket Card ─────────────────────────────────────────
  ticketCard: {
    borderRadius: 24,
    overflow: 'hidden',
  },

  // ── Ticket Header ───────────────────────────────────────
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: {
    marginLeft: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // ── Route ───────────────────────────────────────────────
  routeSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  routeCity: {
    flex: 3,
  },
  routeLabel: {
    fontWeight: '700',
    letterSpacing: 1,
    fontSize: 10,
    marginBottom: 4,
  },
  routeTime: {
    fontSize: 32,
    fontWeight: '900',
    lineHeight: 36,
    letterSpacing: -1,
  },
  routeCityName: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  routeConnector: {
    flex: 2,
    alignItems: 'center',
    paddingTop: 18,
  },
  durBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  connectorLine: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  connDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  connDash: {
    flex: 1,
    height: 0,
    borderWidth: 1,
    borderStyle: 'dashed',
  },

  // ── Info Grid ───────────────────────────────────────────
  infoGrid: {
    marginHorizontal: spacing.lg,
    borderRadius: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  gridCell: {
    width: '48%',
    paddingVertical: 8,
    alignItems: 'flex-start',
    gap: 3,
  },
  gridLabel: {
    fontWeight: '700',
    letterSpacing: 0.5,
    fontSize: 10,
  },
  gridValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  gridDivider: {
    width: 1,
    alignSelf: 'stretch',
    marginHorizontal: 4,
  },
  gridDividerH: {
    width: '100%',
    height: 1,
    marginVertical: 4,
  },

  // ── Zigzag ──────────────────────────────────────────────
  zigzagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 24,
    overflow: 'hidden',
  },
  zigzagCircleLeft: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginLeft: -12,
  },
  zigzagCircleRight: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: -12,
  },

  // ── QR Section ──────────────────────────────────────────
  qrSection: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  qrWrapper: {
    padding: 4,
  },
  qrInner: {
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'white',
  },
  qrHint: {
    marginTop: 16,
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 12,
  },
  refBadge: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  refText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 3,
  },

  // ── Actions ─────────────────────────────────────────────
  actionsContainer: {
    marginTop: spacing.xxl,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionCard: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionLabel: {
    fontWeight: '800',
    letterSpacing: 0.5,
    fontSize: 11,
  },

  // ── Footer ──────────────────────────────────────────────
  secureBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
  },
  secureText: {
    marginLeft: 6,
    opacity: 0.65,
    fontWeight: '600',
  },
});

export default TicketScreen;
