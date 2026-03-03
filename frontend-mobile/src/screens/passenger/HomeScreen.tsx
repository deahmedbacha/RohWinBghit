import React, { useState, useRef, useEffect } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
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

  const { data: upcomingTrips } = useQuery({
    queryKey: ['upcoming-trips'],
    queryFn: async () => {
      const res = await tripsApi.search({ limit: 5 });
      return res.data?.data || res.data;
    },
  });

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
                {/* Card Header: Driver & Price */}
                <View style={styles.cardTopRow}>
                  <View style={styles.driverMain}>
                    <View style={styles.avatarInitials}>
                      <Typography variant="bodyBold" color="#64748B">{trip.driver?.fullName?.substring(0, 2).toUpperCase() || 'BE'}</Typography>
                    </View>
                    <View style={styles.driverNameRating}>
                      <Typography variant="bodyBold" color="#1E293B" style={{ fontSize: 18 }}>{trip.driver?.fullName?.split(' ')[0] || 'Bendine'}</Typography>
                      <View style={styles.miniRating}>
                        <Star size={14} fill="#F59E0B" color="#F59E0B" />
                        <Typography variant="captionBold" color="#64748B">4.9</Typography>
                      </View>
                    </View>
                  </View>
                  <Typography variant="bodyBold" color={isCancelled ? '#EF4444' : (isFull || isCompleted) ? colors.textMuted : "#da0b2e"}>
                    {isCancelled ? 'ANNULÉ' : (isFull || isCompleted) ? '—' : `${Number(trip.pricing?.perSeat || trip.price || 0).toFixed(2)} DA`}
                  </Typography>
                </View>

                {/* Card Middle: Journey Box */}
                <View style={styles.journeyBox}>
                  <View style={styles.dateBadge}>
                    <Typography variant="micro" style={styles.dateBadgeText}>
                      {formatDateDDMonth(trip.departure_time)}
                    </Typography>
                  </View>
                  <View style={styles.journeyRow}>
                    <View style={styles.journeyEndpoint}>
                      <Typography variant="h3" color="#1E293B" style={{ fontSize: 22, fontWeight: '800' }}>{trip.from?.city || 'Alger'}</Typography>
                      <Typography variant="micro" color="#94A3B8" style={{ marginTop: 2 }}>Départ</Typography>
                    </View>

                    <ArrowRight size={22} color="#da0b2e" strokeWidth={3} />

                    <View style={[styles.journeyEndpoint, { alignItems: 'flex-end' }]}>
                      <Typography variant="h3" color="#1E293B" style={{ fontSize: 22, fontWeight: '800' }}>{trip.to?.city || 'Tlemcen'}</Typography>
                      <Typography variant="micro" color="#94A3B8" style={{ marginTop: 2 }}>Arrivée</Typography>
                    </View>
                  </View>
                </View>

                {/* Card Footer: Vehicle & Action */}
                <View style={styles.cardActionRow}>
                  <View style={styles.vehicleBadge}>
                    <Typography variant="captionBold" color="#64748B">Logan</Typography>
                  </View>
                  <View style={styles.reserveLink}>
                    <Typography variant="bodyBold" color={isCancelled ? '#EF4444' : (isFull || isCompleted) ? colors.textMuted : "#da0b2e"}>
                      {isCancelled ? 'Annulé' : (isFull || isCompleted) ? 'Complet' : 'Réserver'}
                    </Typography>
                    {!isDisabled && <ChevronRight size={18} color="#da0b2e" strokeWidth={2.5} />}
                  </View>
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
  },
  departureCard: {
    width: width * 0.85,
    backgroundColor: 'white',
    borderRadius: 32,
    padding: 24,
    marginRight: 16,
    ...shadows.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  driverMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarInitials: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  driverNameRating: {
    gap: 2,
  },
  miniRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  journeyBox: {
    backgroundColor: '#F8FAFC',
    padding: 20,
    borderRadius: 24,
    marginBottom: 20,
  },
  journeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  dateBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 12,
    alignSelf: 'flex-start',
  },
  dateBadgeText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 11,
    textTransform: 'capitalize',
  },
  journeyEndpoint: {
    flex: 1,
  },
  cardActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  vehicleBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  reserveLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});

export default HomeScreen;