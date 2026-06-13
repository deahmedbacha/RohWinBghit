import React, { useEffect } from 'react';
import { Share, ActivityIndicator, View, StyleSheet, TouchableOpacity, ScrollView, Platform, Linking, Alert, Dimensions } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ArrowLeft, Share2, Car, MapPin, Calendar, Users, QrCode, ShieldCheck, Phone, MessageSquare, Info, Sparkles, X, HelpCircle, Clock, CreditCard, User, Copy, Lock, CheckCircle2, ScanFace } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import QRCode from 'react-native-qrcode-svg';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';

// DS imports
import { Button, Typography } from '../../components/index';
import { spacing, shadows } from '../../constants/theme';

import { bookingsApi, checkinApi } from '../../services/api';
import { useSocket, socketOn, socketOff } from '../../hooks/useSocket';
import { useAuthStore } from '../../store/authStore';

const { width } = Dimensions.get('window');

// ── Helper: compute arrival time ──────────────────────────────
const computeArrivalTime = (trip: any): string => {
  const directArrival = trip?.arrival?.time || trip?.estimatedArrival || trip?.estimated_arrival;
  if (directArrival) {
    try {
      const d = new Date(directArrival);
      if (!isNaN(d.getTime())) return format(d, 'HH:mm');
    } catch {}
  }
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

// ── Animated Zellige Background ──────────────────────────────
const ZelligeBackground = () => {
  const transY = useSharedValue(0);
  useEffect(() => {
    transY.value = withRepeat(withTiming(-100, { duration: 20000, easing: Easing.linear }), -1, false);
  }, []);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ translateY: transY.value }] }));
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Reanimated.View style={[{ width: '100%', height: '200%' }, animStyle]}>
        <Image
          source={require('../../Image/full_page_zellige_background_image.png')}
          style={{ width: '100%', height: '100%', opacity: 0.04 }}
          contentFit="cover"
        />
      </Reanimated.View>
    </View>
  );
};

// ── Pulsing Elements ──────────────────────────────────────────
const PulsingDot = ({ color, active }: { color: string, active: boolean }) => {
  const op = useSharedValue(1);
  useEffect(() => {
    if (active) {
      op.value = withRepeat(withTiming(0.3, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    } else {
      op.value = 1;
    }
  }, [active]);
  const animStyle = useAnimatedStyle(() => ({ opacity: op.value }));
  return <Reanimated.View style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }, animStyle]} />;
};

const PulsingLogo = () => {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withRepeat(withTiming(1.05, { duration: 1500, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, []);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Reanimated.View style={[styles.logoBox, animStyle]}>
      <Car size={22} color="white" fill="white" />
    </Reanimated.View>
  );
};

const AnimatedCarLine = () => {
  const transX = useSharedValue(0);
  useEffect(() => {
    transX.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.linear }), -1, false);
  }, []);
  const animStyle = useAnimatedStyle(() => {
    return {
      left: `${transX.value * 100}%`,
      transform: [{ translateX: -8 }], // center the car icon
    };
  });
  return (
    <View style={{ position: 'relative', width: '100%', height: 16, justifyContent: 'center', marginTop: 8 }}>
      <View style={{ position: 'absolute', width: '100%', height: 0, borderWidth: 1, borderStyle: 'dashed', borderColor: '#1A7A3C', opacity: 0.7 }} />
      <Reanimated.View style={[{ position: 'absolute' }, animStyle]}>
        <Car size={16} color="#1A7A3C" fill="#1A7A3C" />
      </Reanimated.View>
    </View>
  );
};

// ── Zigzag Perforated Edge ───────────────────────────────────
const ZigzagEdge = () => {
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
      <View style={styles.zigzagNotchLeft} />
      <Svg height="8" width="100%" style={{ flex: 1, opacity: 0.2 }}>
        <Path d={pathD} fill="none" stroke="white" strokeWidth="1.5" />
      </Svg>
      <View style={styles.zigzagNotchRight} />
    </View>
  );
};

// ── Check-in QR ──────────────────────────────────────────────
// The QR encodes a SERVER-issued check-in token, available only from
// 30 min before departure. Scanning it starts the mutual face
// verification (driver ↔ passenger) before boarding.
const formatCountdown = (ms: number): string => {
  if (ms <= 0) return '0min';
  const totalMin = Math.ceil(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h >= 24) return `${Math.floor(h / 24)}j ${h % 24}h`;
  return h > 0 ? `${h}h ${m.toString().padStart(2, '0')}min` : `${m}min`;
};

const CheckinQRSection = ({ bookingId, bookingStatus, trip, navigation }: {
  bookingId: string;
  bookingStatus: string;
  trip: any;
  navigation: any;
}) => {
  const { colors } = useTheme();
  const [nowTick, setNowTick] = React.useState(Date.now());

  const { data: ck, isError: ckError, refetch: refetchCk } = useQuery({
    queryKey: ['checkin-token', bookingId],
    queryFn: async () => {
      const res = await checkinApi.getTicketToken(bookingId);
      return res.data.data;
    },
    enabled: !!bookingId && bookingStatus === 'confirmed',
    refetchInterval: 15000,
    retry: 2,
  });

  // tick every second while waiting for the window to open
  React.useEffect(() => {
    if (!ck || ck.available || ck.checkedInAt || !ck.availableAt) return;
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ck?.available, ck?.checkedInAt, ck?.availableAt]);

  const isCancelled = bookingStatus === 'cancelled';
  const verificationInProgress = !!ck && !ck.checkedInAt && (ck.driverFaceVerifiedAt || ck.passengerFaceVerifiedAt);

  // ── Checked in ──
  if (ck?.checkedInAt) {
    return (
      <View style={styles.qrPlaceholder}>
        <CheckCircle2 size={64} color="#1A7A3C" />
        <Typography variant="h4" color="white" style={{ marginTop: 14 }}>Embarqué ✓</Typography>
        <Typography style={styles.qrHint}>Identités vérifiées mutuellement — bon voyage !</Typography>
      </View>
    );
  }

  // ── QR available ──
  if (ck?.available && ck?.token && !isCancelled) {
    return (
      <>
        <View style={[styles.qrWrapper, shadows.lg]}>
          <View style={styles.qrInner}>
            <QRCode value={ck.token} size={200} backgroundColor="white" color="black" />
          </View>
        </View>
        <Typography style={styles.qrHint}>
          Présentez ce code au conducteur au moment du départ
        </Typography>
        {verificationInProgress && (
          <TouchableOpacity
            style={styles.resumeBtn}
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('CheckinFaceScan', {
                bookingId,
                role: 'passenger',
                peer: {
                  id: trip?.driver?.id || trip?.driverId,
                  name: trip?.driver?.firstName || trip?.driver?.fullName,
                  photo: trip?.driver?.avatarUrl || trip?.driver?.avatar_url || null,
                },
              });
            }}
          >
            <ScanFace size={18} color="white" />
            <Typography variant="bodyBold" color="white">Reprendre la vérification du conducteur</Typography>
          </TouchableOpacity>
        )}
      </>
    );
  }

  // ── Cancelled ──
  if (isCancelled) {
    return (
      <View style={styles.qrPlaceholder}>
        <View style={{ backgroundColor: colors.danger, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 10, transform: [{ rotate: '-15deg' }] }}>
          <Typography variant="bodyBold" color="white">ANNULÉ</Typography>
        </View>
      </View>
    );
  }

  // ── Locked: window not open yet ──
  const remaining = ck?.availableAt ? new Date(ck.availableAt).getTime() - nowTick : null;
  return (
    <View style={styles.qrPlaceholder}>
      <Lock size={48} color="#4CAF7D" />
      {bookingStatus !== 'confirmed' ? (
        <Typography style={styles.qrHint}>QR disponible après confirmation de la réservation</Typography>
      ) : ckError ? (
        <>
          <Typography style={styles.qrHint}>Impossible de charger le QR d'embarquement</Typography>
          <TouchableOpacity
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); refetchCk(); }}
            style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 9, borderRadius: 12, backgroundColor: '#1A7A3C' }}
          >
            <Typography variant="captionBold" color="white">Réessayer</Typography>
          </TouchableOpacity>
        </>
      ) : remaining !== null && remaining > 0 ? (
        <>
          <Typography variant="h4" color="white" style={{ marginTop: 14, fontVariant: ['tabular-nums'] }}>
            {formatCountdown(remaining)}
          </Typography>
          <Typography style={styles.qrHint}>
            Le QR d'embarquement apparaîtra 30 min avant le départ
          </Typography>
        </>
      ) : (
        <Typography style={styles.qrHint}>
          {ck?.expired ? "Fenêtre d'embarquement passée" : 'Préparation du QR d\'embarquement...'}
        </Typography>
      )}
    </View>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════════════════
const TicketScreen = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();

  const { bookingId } = route.params as any || {};

  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { data: booking, isLoading, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: async () => {
      const res = await bookingsApi.getById(bookingId);
      return res.data.data;
    },
    enabled: !!bookingId,
    // Don't rely on sockets alone: a missed booking:confirmed event would
    // otherwise freeze the ticket (and its QR gating) on a stale status
    refetchInterval: 20000,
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
    // Driver scanned my ticket → open the face verification of the driver
    const handleCheckinStarted = (payload: any) => {
      if (payload?.bookingId !== bookingId) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigation.navigate('CheckinFaceScan', {
        bookingId,
        role: 'passenger',
        peer: payload.driver,
      });
    };
    const handleCheckinComplete = (payload: any) => {
      if (payload?.bookingId !== bookingId) return;
      queryClient.invalidateQueries({ queryKey: ['checkin-token', bookingId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };
    socketOn('booking:cancelled', handleBookingUpdate);
    socketOn('booking:confirmed', handleBookingUpdate);
    socketOn('checkin:started', handleCheckinStarted);
    socketOn('checkin:complete', handleCheckinComplete);
    return () => {
      socketOff('booking:cancelled', handleBookingUpdate);
      socketOff('booking:confirmed', handleBookingUpdate);
      socketOff('checkin:started', handleCheckinStarted);
      socketOff('checkin:complete', handleCheckinComplete);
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

  const copyToClipboard = async (text: string) => {
    await Clipboard.setStringAsync(text);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Copié', 'La référence de réservation a été copiée.');
  };

  if (isLoading || !booking) {
    return (
      <View style={[styles.wrapper, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0f0d' }]}>
        <ActivityIndicator size="large" color="#1A7A3C" />
      </View>
    );
  }

  const { trip } = booking;
  const bookingCode = `BK-${bookingId?.slice(-6).toUpperCase() || '123456'}`;
  const isCancelled = booking.status === 'cancelled';
  const arrivalTime = computeArrivalTime(trip);
  const duration = formatDuration(trip);

  const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
    confirmed: { color: 'white', bg: '#1A7A3C', label: 'CONFIRMÉ' },
    pending:   { color: 'white', bg: '#F59E0B', label: 'EN ATTENTE' },
    cancelled: { color: 'white', bg: '#DC2626', label: 'ANNULÉ' },
    completed: { color: 'white', bg: '#4B5563', label: 'TERMINÉ' },
  };
  const stCfg = statusConfig[booking.status] || statusConfig.confirmed;

  return (
    <View style={styles.wrapper}>
      {/* Background */}
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, backgroundColor: '#0a0f0d' }} />
        <ZelligeBackground />
      </View>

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
            <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
            <X size={20} color="white" />
          </TouchableOpacity>
          <Typography variant="bodyBold" color="white" style={styles.headerTitle}>VOTRE BILLET</Typography>
          <TouchableOpacity onPress={handleShare} style={styles.headerBtn}>
            <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
            <Share2 size={18} color="white" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* ═══════════════════════════════════════════════ */}
          {/* TICKET CARD                                     */}
          {/* ═══════════════════════════════════════════════ */}
          <Reanimated.View entering={FadeInDown.duration(600).springify()}>
            
            {/* Glow Effect Layer */}
            <View style={styles.glowEffect} />

            <View style={styles.ticketCard}>
              {/* ── Ticket Header ──────── */}
              <View style={styles.ticketHeader}>
                <View style={styles.brandRow}>
                  <PulsingLogo />
                  <View style={styles.brandText}>
                    <Typography variant="bodyBold" color="white" style={{ fontSize: 16 }}>
                      RohWinBghit
                    </Typography>
                    <Typography variant="micro" color="#4CAF7D" style={{ fontSize: 11, marginTop: 2 }}>
                      Boarding Pass
                    </Typography>
                  </View>
                </View>
                <View style={[styles.statusPill, { backgroundColor: stCfg.bg }]}>
                  <PulsingDot color={stCfg.color} active={booking.status === 'pending'} />
                  <Typography style={[styles.statusLabel, { color: stCfg.color }]}>
                    {stCfg.label}
                  </Typography>
                </View>
              </View>

              {/* ── Route Section ──────────────────────── */}
              <View style={styles.routeSection}>
                {/* Departure */}
                <View style={styles.routeCityLeft}>
                  <Typography style={styles.routeLabel}>DÉPART</Typography>
                  <Typography style={styles.routeTimeMassive}>
                    {formatTimeHHmm(trip?.departure?.time || trip?.departure_time)}
                  </Typography>
                  <Typography color="white" style={styles.routeCityName} numberOfLines={1}>
                    {trip?.from?.city || trip?.departure?.cityName || 'Départ'}
                  </Typography>
                </View>

                {/* Route connector */}
                <View style={styles.routeConnector}>
                  <View style={styles.durBadge}>
                    <Typography style={styles.durBadgeText}>
                      {duration}
                    </Typography>
                  </View>
                  <AnimatedCarLine />
                </View>

                {/* Arrival */}
                <View style={styles.routeCityRight}>
                  <Typography style={styles.routeLabel}>ARRIVÉE</Typography>
                  <Typography style={styles.routeTimeMassive}>
                    {arrivalTime}
                  </Typography>
                  <Typography color="white" style={[styles.routeCityName, { textAlign: 'right' }]} numberOfLines={1}>
                    {trip?.to?.city || trip?.arrival?.cityName || 'Arrivée'}
                  </Typography>
                </View>
              </View>

              {/* Gradient separator */}
              <LinearGradient
                colors={['transparent', 'rgba(255,255,255,0.05)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradientSeparator}
              />

              {/* ── Info Grid ──────────────────────────── */}
              <View style={styles.infoGridContainer}>
                <View style={styles.infoGrid}>
                  
                  <View style={styles.gridRow}>
                    <View style={styles.gridCell}>
                      <Calendar size={18} color="#1A7A3C" style={{ marginBottom: 6 }} />
                      <Typography style={styles.gridLabel}>DATE</Typography>
                      <Typography style={styles.gridValue}>
                        {formatDateDDMonth(trip?.departure?.date || trip?.departure_time)}
                      </Typography>
                    </View>
                    <View style={styles.gridDividerVertical} />
                    <View style={styles.gridCell}>
                      <Users size={18} color="#3B82F6" style={{ marginBottom: 6 }} />
                      <Typography style={styles.gridLabel}>PLACES</Typography>
                      <Typography style={styles.gridValue}>
                        {booking.numSeats || 1} Siège(s)
                      </Typography>
                    </View>
                  </View>

                  <View style={styles.gridDividerHorizontal} />
                  
                  <View style={styles.gridRow}>
                    <View style={styles.gridCell}>
                      <User size={18} color="white" style={{ marginBottom: 6 }} />
                      <Typography style={styles.gridLabel}>CONDUCTEUR</Typography>
                      <Typography style={styles.gridValue} numberOfLines={1}>
                        {trip?.driver?.firstName || trip?.driver?.fullName || 'Chauffeur'}
                      </Typography>
                    </View>
                    <View style={styles.gridDividerVertical} />
                    <View style={styles.gridCell}>
                      <CreditCard size={18} color="#1A7A3C" style={{ marginBottom: 6 }} />
                      <Typography style={styles.gridLabel}>PRIX</Typography>
                      <Typography style={styles.gridValueGreen}>
                        {booking.totalPrice || 0} DZD
                      </Typography>
                    </View>
                  </View>

                </View>
              </View>

              {/* ── Zigzag Tear Line ───────────────────── */}
              <ZigzagEdge />

              {/* ── QR Section ─────────────────────────── */}
              <View style={styles.qrSection}>
                <CheckinQRSection
                  bookingId={bookingId}
                  bookingStatus={booking.status}
                  trip={trip}
                  navigation={navigation}
                />

                <TouchableOpacity
                  activeOpacity={0.7} 
                  onPress={() => copyToClipboard(bookingCode)}
                  style={styles.refPill}
                >
                  <Typography style={styles.refText}>
                    {bookingCode}
                  </Typography>
                  <Copy size={14} color="#1A7A3C" style={{ marginLeft: 8 }} />
                </TouchableOpacity>
              </View>
            </View>
          </Reanimated.View>

          {/* ── Bottom Actions ────────────────────────── */}
          <Reanimated.View entering={FadeInDown.delay(200).duration(500).springify()} style={styles.actionsContainer}>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#1D6FA4' }]}
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  const phone = trip?.driver?.phone;
                  if (phone) Linking.openURL(`tel:${phone}`);
                }}
              >
                <View style={styles.actionInnerGlow} />
                <Phone size={28} color="white" />
                <Typography style={styles.actionLabel}>APPELER</Typography>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#1A7A3C' }]}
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
                <View style={styles.actionInnerGlow} />
                <MessageSquare size={28} color="white" />
                <Typography style={styles.actionLabel}>CHAT</Typography>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#D97706' }]}
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  navigation.navigate('ContactSupport');
                }}
              >
                <View style={styles.actionInnerGlow} />
                <HelpCircle size={28} color="white" />
                <Typography style={styles.actionLabel}>AIDE</Typography>
              </TouchableOpacity>
            </View>

            <TouchableOpacity 
              activeOpacity={0.9}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('LiveTracking', { bookingId, tripId: trip.id, driverId: trip.driver?.id, driverPhone: trip.driver?.phone });
              }}
              style={styles.heroCTA}
            >
              <LinearGradient
                colors={['#1A7A3C', '#0d5c2a']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.heroCTAGradient}
              >
                <MapPin size={22} color="white" style={{ marginRight: 8 }} />
                <PulsingDot color="white" active={true} />
                <Typography style={styles.heroCTAText}>
                  Suivre le chauffeur en direct
                </Typography>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity 
              activeOpacity={0.7}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('MainTabs');
              }}
              style={styles.ghostBtn}
            >
              <Typography style={styles.ghostBtnText}>Retour à l'Accueil</Typography>
            </TouchableOpacity>

            {/* ── Security footer ──────────────────── */}
            <View style={styles.secureBottom}>
              <ShieldCheck size={16} color="#1A7A3C" />
              <Typography style={styles.secureText}>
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
    paddingBottom: spacing.lg,
    zIndex: 10,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  headerTitle: {
    letterSpacing: 4,
    fontSize: 12,
  },
  scrollContent: {
    paddingHorizontal: width * 0.05,
    paddingBottom: 60,
  },

  // ── Ticket Card ─────────────────────────────────────────
  ticketCard: {
    backgroundColor: '#161616', // Dark ticket
    borderRadius: 24,
    width: '100%',
    alignSelf: 'center',
  },
  glowEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    shadowColor: 'rgba(26,122,60,0.5)',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.8,
    shadowRadius: 60,
    elevation: 20,
  },

  // ── Ticket Header ───────────────────────────────────────
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#1A7A3C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: {
    marginLeft: 12,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 6,
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // ── Route ───────────────────────────────────────────────
  routeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  routeCityLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  routeCityRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  routeLabel: {
    color: '#4CAF7D',
    fontWeight: '800',
    letterSpacing: 1,
    fontSize: 10,
    marginBottom: 4,
  },
  routeTimeMassive: {
    color: 'white',
    fontSize: 56,
    fontWeight: '900',
    letterSpacing: -2,
    lineHeight: 60,
  },
  routeCityName: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 4,
  },
  routeConnector: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
    marginTop: 15,
  },
  durBadge: {
    backgroundColor: '#1A7A3C',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  durBadgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '800',
  },
  gradientSeparator: {
    height: 1,
    width: '80%',
    alignSelf: 'center',
    marginVertical: spacing.lg,
  },

  // ── Info Grid ───────────────────────────────────────────
  infoGridContainer: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.xl,
  },
  infoGrid: {
    backgroundColor: '#111111',
    borderRadius: 20,
    padding: spacing.md,
  },
  gridRow: {
    flexDirection: 'row',
  },
  gridCell: {
    flex: 1,
    padding: spacing.md,
    justifyContent: 'center',
  },
  gridLabel: {
    color: '#666666',
    fontWeight: '800',
    letterSpacing: 1,
    fontSize: 10,
    marginBottom: 4,
  },
  gridValue: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
  gridValueGreen: {
    color: '#1A7A3C',
    fontSize: 20,
    fontWeight: '800',
  },
  gridDividerVertical: {
    width: 1,
    backgroundColor: '#222222',
  },
  gridDividerHorizontal: {
    height: 1,
    width: '100%',
    backgroundColor: '#222222',
  },

  // ── Zigzag ──────────────────────────────────────────────
  zigzagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 24,
    overflow: 'hidden',
    backgroundColor: '#161616',
  },
  zigzagNotchLeft: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0a0f0d', // Match screen background
    marginLeft: -12,
  },
  zigzagNotchRight: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0a0f0d', // Match screen background
    marginRight: -12,
  },

  // ── QR Section ──────────────────────────────────────────
  qrSection: {
    backgroundColor: '#1a1a1a',
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  qrWrapper: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
  },
  qrInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrHint: {
    color: '#888888',
    fontStyle: 'italic',
    marginTop: 20,
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  qrPlaceholder: {
    width: 232,
    height: 232,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(76,175,125,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    backgroundColor: '#1A7A3C',
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  refPill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: '#111111',
    borderColor: '#1A7A3C',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  refText: {
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    letterSpacing: 4,
  },

  // ── Actions ─────────────────────────────────────────────
  actionsContainer: {
    marginTop: spacing.xxl,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: 20,
  },
  actionBtn: {
    flex: 1,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  actionInnerGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'white',
    opacity: 0.1,
  },
  actionLabel: {
    color: 'white',
    fontWeight: '800',
    fontSize: 10,
    marginTop: 4,
    letterSpacing: 0.5,
  },

  // Hero CTA
  heroCTA: {
    width: '100%',
    height: 64,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#1A7A3C',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
    marginBottom: 16,
  },
  heroCTAGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCTAText: {
    color: 'white',
    fontWeight: '800',
    fontSize: 16,
    marginLeft: 8,
  },

  // Ghost Button
  ghostBtn: {
    width: '100%',
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  ghostBtnText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },

  // ── Footer ──────────────────────────────────────────────
  secureBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  secureText: {
    color: '#E2E8F0',
    marginLeft: 8,
    fontWeight: '600',
    fontSize: 11,
  },
});

export default TicketScreen;
