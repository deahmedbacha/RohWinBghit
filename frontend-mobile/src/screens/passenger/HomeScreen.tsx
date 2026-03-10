import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Dimensions,
  Platform,
  Animated,
  StatusBar,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { formatDateDDMonth } from '../../utils/date';
import { wilayasApi, tripsApi } from '../../services/api';
import {
  Menu,
  Bell,
  Navigation,
  Plus,
  Minus,
  ChevronRight,
  Car,
  MapPin,
  Home,
  Briefcase,
  Star as StarIcon,
  Bus,
  Users,
  Star,
  ArrowRight
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Mapbox, { isMapboxAvailable } from '../../services/mapbox';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useAuthStore } from '../../store/authStore';

const { width, height } = Dimensions.get('window');

const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const user = useAuthStore((state) => state.user);
  const insets = useSafeAreaInsets();
  const [mapCenter, setMapCenter] = useState<[number, number]>([3.0865, 36.7372]); // Alger

  const { data: upcomingTrips, refetch } = useQuery({
    queryKey: ['upcoming-trips'],
    queryFn: async () => {
      const res = await tripsApi.search({ limit: 5 });
      return res.data?.data || res.data;
    },
    refetchInterval: 15000, // Poll every 15 seconds
  });

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const handleModeSelect = (mode: 'vtc' | 'voyage') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (mode === 'vtc') {
      navigation.navigate('VTC');
    } else {
      navigation.navigate('VoyageSearch');
    }
  };

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── PREMIUM BACKGROUND LAYERS ── */}
      <View style={StyleSheet.absoluteFill}>
        {/* Layer 1 — Map or Base Color */}
        {isMapboxAvailable() ? (
          <Mapbox.MapView
            style={StyleSheet.absoluteFill}
            styleURL="mapbox://styles/mapbox/light-v11"
            logoEnabled={false}
            attributionEnabled={false}
            compassEnabled={false}
          >
            <Mapbox.Camera
              centerCoordinate={mapCenter}
              zoomLevel={13}
            />
            <Mapbox.UserLocation visible animated />
          </Mapbox.MapView>
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#F2F2F2' }]} />
        )}

        {/* Layer 2 — Subtle Tint */}
        <View style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#F8FAF9', opacity: 0.3 }
        ]} />

        {/* Layer 3 — Image zellige (Visible) */}
        <Image
          source={require('../../Image/background.png')}
          style={[StyleSheet.absoluteFill, { opacity: 0.25 }]}
          contentFit="cover"
        />

        {/* Layer 4 — Bottom Fade (Translucide pour voir le motif) */}
        <LinearGradient
          colors={['transparent', 'rgba(242,242,242,0.5)']}
          style={{
            position: 'absolute',
            bottom: 0, left: 0, right: 0,
            height: 250,
          }}
        />

        {/* Layer 5 — Top Fade (Translucide) */}
        <LinearGradient
          colors={['rgba(242,242,242,0.8)', 'transparent']}
          style={{
            position: 'absolute',
            top: 0, left: 0, right: 0,
            height: 160,
          }}
        />
      </View>

      {/* ── TOP HEADER ── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerIconBtn} onPress={() => navigation.openDrawer?.()}>
          <Menu size={24} color={colors.primary} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <View style={styles.pulseDot} />
          <Typography variant="bodyBold" color={colors.textPrimary} style={{ fontSize: 16 }}>RohWinBghit</Typography>
        </View>

        <TouchableOpacity style={styles.headerIconBtn} onPress={() => navigation.navigate('Messages')}>
          <Bell size={24} color="#0F172A" />
        </TouchableOpacity>
      </View>

      {/* ── MAP CONTROLS ── */}
      <View style={styles.mapControls}>
        <TouchableOpacity style={styles.mapControlBtn}>
          <Navigation size={22} color={colors.primary} />
        </TouchableOpacity>

        <View style={styles.zoomControls}>
          <TouchableOpacity style={[styles.mapControlBtn, styles.zoomBtnTop]}>
            <Plus size={22} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.zoomDivider} />
          <TouchableOpacity style={[styles.mapControlBtn, styles.zoomBtnBottom]}>
            <Minus size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── BOTTOM SHEET CONTENT ── */}
      <View style={[styles.bottomSheet, { paddingBottom: insets.bottom + 80 }]}>
        <View style={styles.sheetHandle} />

        <Typography variant="h3" color={colors.textPrimary} style={styles.sheetTitle}>
          Où souhaitez-vous aller ?
        </Typography>

        <View style={styles.cardsGrid}>
          {/* VTC CARD */}
          <TouchableOpacity
            style={styles.modeCard}
            activeOpacity={0.8}
            onPress={() => handleModeSelect('vtc')}
          >
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.95)', 'rgba(242, 242, 242, 0.85)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.cardGradient, { borderColor: 'rgba(70, 201, 107, 0.2)' }]}
            />
            <View style={styles.cardContent}>
              <View style={[styles.cardIconBox, { backgroundColor: '#0F172A' }]}>
                <Car size={32} color="white" />
              </View>
              <View style={styles.cardTexts}>
                <Typography variant="bodyBold" color={colors.textPrimary} style={{ fontSize: 18 }}>VTC (Ville)</Typography>
                <Typography variant="caption" color={colors.textSecondary}>Où allez-vous maintenant ?</Typography>
              </View>
              <ChevronRight size={20} color={colors.primary} />
            </View>
          </TouchableOpacity>

          {/* VOYAGE CARD */}
          <TouchableOpacity
            style={styles.modeCard}
            activeOpacity={0.8}
            onPress={() => handleModeSelect('voyage')}
          >
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.95)', 'rgba(242, 242, 242, 0.85)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.cardGradient, { borderColor: 'rgba(70, 201, 107, 0.2)' }]}
            />
            <View style={styles.cardContent}>
              <View style={[styles.cardIconBox, { backgroundColor: '#F1F5F9' }]}>
                <Bus size={32} color="#0F172A" />
              </View>
              <View style={styles.cardTexts}>
                <Typography variant="bodyBold" color={colors.textPrimary} style={{ fontSize: 18 }}>Voyage (Wilaya)</Typography>
                <Typography variant="caption" color={colors.textSecondary}>Réserver un trajet inter-wilayas</Typography>
              </View>
              <ChevronRight size={20} color={colors.primary} />
            </View>
          </TouchableOpacity>
        </View>

        {/* QUICK ACCESS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickAccessScroll}
        >
          <TouchableOpacity style={styles.quickChip}>
            <Home size={18} color={colors.primary} />
            <Typography variant="captionBold" color={colors.textPrimary}>Maison</Typography>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickChip}>
            <Briefcase size={18} color={colors.primary} />
            <Typography variant="captionBold" color={colors.textPrimary}>Travail</Typography>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickChip}>
            <StarIcon size={18} color={colors.primary} />
            <Typography variant="captionBold" color={colors.textPrimary}>Favoris</Typography>
          </TouchableOpacity>
        </ScrollView>

        {/* ── UPCOMING DEPARTURES SECTION ── */}
        <View style={styles.sectionHeader}>
          <Typography variant="h3" color={colors.textPrimary} style={styles.sectionTitle}>Départs imminents</Typography>
          <TouchableOpacity onPress={() => navigation.navigate('VoyageSearch')}>
            <Typography variant="captionBold" color={colors.primary}>Voir tout</Typography>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.upcomingScroll}
        >
          {upcomingTrips?.map((trip: any) => {
            const availableSeats = trip.available_seats ?? trip.seats?.available ?? 0;
            const isFull = availableSeats <= 0;
            const isCompleted = trip.status === 'completed';
            const isCancelled = trip.status === 'cancelled';
            const isDisabled = isFull || isCompleted || isCancelled;

            return (
              <TouchableOpacity
                key={trip.id}
                style={[styles.departureCard, isDisabled && { opacity: 0.7 }]}
                onPress={() => !isDisabled && navigation.navigate('TripDetails', { tripId: trip.id })}
                disabled={isDisabled}
              >
                {/* ── PRICE BADGE RIGHT ── */}
                <View style={styles.priceBadgeContainer}>
                  <View style={[styles.priceBadge, isCancelled && { backgroundColor: '#FEE2E2' }, (isFull || isCompleted) && { backgroundColor: '#F1F5F9' }]}>
                    <Typography variant="bodyBold" style={[styles.priceBadgeText, isCancelled && { color: '#EF4444' }, (isFull || isCompleted) && { color: colors.textMuted }]}>
                      {isCancelled ? 'ANNULÉ' : (isFull || isCompleted) ? '—' : `${Number(trip.pricing?.perSeat || trip.price || 0).toFixed(2)} DA`}
                    </Typography>
                  </View>
                </View>

                {/* ── TOP SECTION (Driver & Vehicle) ── */}
                <View style={styles.cardHeaderArea}>
                  <View style={styles.avatarInitials}>
                    <Typography variant="bodyBold" color="#64748B" style={{ fontSize: 20 }}>
                      {trip.driver?.fullName?.substring(0, 2).toUpperCase() || 'BE'}
                    </Typography>
                  </View>
                  <View style={styles.driverInfoText}>
                    <Typography variant="bodyBold" style={{ fontSize: 18, color: '#1E293B', marginBottom: 4 }}>
                      {trip.driver?.fullName || 'Bendine B.'}
                    </Typography>
                    <View style={styles.miniRating}>
                      <Star size={14} fill="#FACC15" color="#FACC15" />
                      <Typography variant="captionBold" color="#64748B">
                        4.9 • {trip.vehicle?.model || 'Logan'}
                      </Typography>
                    </View>
                  </View>
                </View>

                {/* ── DATE BADGE ── */}
                <View style={styles.dateBadge}>
                  <Typography variant="micro" style={styles.dateBadgeText}>
                    {formatDateDDMonth(trip.departure_time)}
                  </Typography>
                </View>

                {/* ── TIMELINE SECTION ── */}
                <View style={styles.timelineRow}>
                  {/* Depart */}
                  <View style={styles.timeCityBlock}>
                    <Typography variant="h3" style={{ fontSize: 20, fontWeight: '900', color: '#1E293B' }}>
                      {(() => {
                        const raw = trip.departure?.time || trip.departure_time;
                        try { return raw ? format(new Date(raw), 'HH:mm') : '08:00'; } catch { return '08:00'; }
                      })()}
                    </Typography>
                    <Typography variant="micro" style={{ color: '#94A3B8', fontWeight: '800', marginTop: 4, textTransform: 'uppercase' }}>
                      {trip.from?.city || 'ALGER'}
                    </Typography>
                  </View>

                  {/* Line & Duration */}
                  <View style={styles.timelineCenter}>
                    {/* Duration Badge overlaps the line */}
                    <View style={styles.durationBadge}>
                      <Typography variant="micro" style={{ color: colors.primary, fontWeight: '800' }}>
                        {(() => {
                          const mins = trip.distance?.durationMinutes || trip.durationMinutes || 330; // default 5h30m
                          const h = Math.floor(mins / 60);
                          const m = mins % 60;
                          return h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ''}` : `${m}m`;
                        })()}
                      </Typography>
                    </View>
                    <View style={styles.timelineConnectLine}>
                      <View style={styles.startDot} />
                      <View style={styles.dashedLine} />
                      <View style={styles.endCircle} />
                    </View>
                  </View>

                  {/* Arrive */}
                  <View style={[styles.timeCityBlock, { alignItems: 'flex-end' }]}>
                    <Typography variant="h3" style={{ fontSize: 20, fontWeight: '900', color: '#1E293B' }}>
                      {(() => {
                        const arrRaw = trip.arrival?.time || trip.estimatedArrival;
                        if (arrRaw) {
                          try { return format(new Date(arrRaw), 'HH:mm'); } catch { }
                        }
                        const depRaw = trip.departure?.time || trip.departure_time;
                        const mins = trip.distance?.durationMinutes || trip.durationMinutes || 330;
                        if (depRaw && mins) {
                          try {
                            const arr = new Date(new Date(depRaw).getTime() + mins * 60000);
                            return format(arr, 'HH:mm');
                          } catch { }
                        }
                        return '13:30';
                      })()}
                    </Typography>
                    <Typography variant="micro" style={{ color: '#94A3B8', fontWeight: '800', marginTop: 4, textTransform: 'uppercase' }}>
                      {trip.to?.city || 'TLEMCEN'}
                    </Typography>
                  </View>
                </View>

                {/* ── FOOTER: Seats & Reserve Button ── */}
                <View style={styles.cardFooter}>
                  <View style={styles.seatsLeftInfo}>
                    <View style={[styles.seatCircle, (isFull || isCompleted || isCancelled) && { backgroundColor: isCancelled ? '#FEE2E2' : '#E2E8F0' }]}>
                      <Typography variant="captionBold" style={[{ color: '#FFF' }, (isFull || isCompleted || isCancelled) && { color: isCancelled ? '#EF4444' : '#64748B' }]}>
                        {isCancelled ? '!' : availableSeats}
                      </Typography>
                    </View>
                    <Typography variant="caption" style={{ color: '#64748B', marginLeft: 8 }}>
                      {isCancelled ? 'Annulé' : (isFull || isCompleted) ? 'Complet' : 'places dispo.'}
                    </Typography>
                  </View>

                  <TouchableOpacity
                    style={[styles.reserverBtnBlack, (isFull || isCompleted || isCancelled) && { backgroundColor: '#E2E8F0' }]}
                    disabled={isDisabled}
                    onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })}
                  >
                    <Typography variant="bodyBold" style={[{ color: '#FFF' }, (isFull || isCompleted || isCancelled) && { color: '#94A3B8' }]}>
                      {isCancelled ? 'Annulé' : (isFull || isCompleted) ? 'Complet' : 'Réserver'}
                    </Typography>
                  </TouchableOpacity>
                </View>

              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#F2F2F2',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    zIndex: 10,
  },
  headerIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    gap: 8,
    ...shadows.md,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00D084',
  },
  mapControls: {
    position: 'absolute',
    right: 20,
    bottom: 340,
    gap: 12,
    zIndex: 10,
  },
  mapControlBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
  },
  zoomControls: {
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    overflow: 'hidden',
    ...shadows.md,
  },
  zoomBtnTop: {
    borderRadius: 0,
    borderWidth: 0,
  },
  zoomBtnBottom: {
    borderRadius: 0,
    borderWidth: 0,
  },
  zoomDivider: {
    height: 1,
    backgroundColor: 'rgba(70, 201, 107, 0.1)',
    width: '60%',
    alignSelf: 'center',
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 12,
    paddingHorizontal: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    zIndex: 20,
    ...shadows.xl,
  },
  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(148, 163, 184, 0.3)',
    alignSelf: 'center',
    marginBottom: 24,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 24,
  },
  cardsGrid: {
    gap: 16,
  },
  modeCard: {
    height: 94,
    borderRadius: 20,
    overflow: 'hidden',
  },
  cardGradient: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderRadius: 20,
  },
  cardContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cardIconBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  cardTexts: {
    flex: 1,
    marginLeft: 16,
  },
  quickAccessScroll: {
    marginTop: 32,
    flexDirection: 'row',
    paddingBottom: 20,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    gap: 10,
    marginRight: 10,
    ...shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#da0b2e',
  },
  upcomingScroll: {
    paddingBottom: 20,
    paddingRight: 20,
    paddingLeft: 24, // Matches section title alignment
  },
  departureCard: {
    width: width * 0.82,
    backgroundColor: '#FFF',
    borderRadius: 32,
    marginRight: 16,
    ...shadows.md,
    position: 'relative',
    overflow: 'hidden',
    paddingBottom: 24,
  },
  priceBadgeContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 10,
  },
  priceBadge: {
    backgroundColor: '#D0F2DA', // Exact matching green
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomLeftRadius: 24, // Radius to match design
  },
  priceBadgeText: {
    color: '#46C96B',
    fontSize: 18,
    fontWeight: '900',
  },
  cardHeaderArea: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 32,
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  avatarInitials: {
    width: 60,
    height: 60,
    borderRadius: 20, // Squircle shape in screenshot
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  driverInfoText: {
    marginLeft: 16,
    paddingTop: 4,
  },
  miniRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateBadge: {
    backgroundColor: '#F1F5F9', // Light gray background
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12, // More rounded
    alignSelf: 'flex-start',
    marginLeft: 24,
    marginBottom: 8,
  },
  dateBadgeText: {
    color: '#64748B',
    fontWeight: '700',
    fontSize: 12,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 32,
    marginTop: 8,
  },
  timeCityBlock: {
    alignItems: 'flex-start',
  },
  timelineCenter: {
    flex: 1,
    paddingHorizontal: 8,
    position: 'relative',
    alignItems: 'center',
  },
  durationBadge: {
    backgroundColor: '#D0F2DA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    position: 'absolute',
    top: -15, // Lifted above the line
    zIndex: 2,
  },
  timelineConnectLine: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    position: 'absolute',
    top: 10, // Adjust to center vertically
  },
  startDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1E293B',
  },
  dashedLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#D0F2DA', // Solid line instead of dashed, per image
    marginHorizontal: -4, // Overlap dots slightly
  },
  endCircle: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#1E293B',
    backgroundColor: '#FFF',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 'auto', // Pushes to bottom
  },
  seatsLeftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  seatCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reserverBtnBlack: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default HomeScreen;