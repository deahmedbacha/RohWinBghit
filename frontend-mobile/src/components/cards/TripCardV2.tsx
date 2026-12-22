import React, { useMemo, useRef } from 'react';
import { View, StyleSheet, Platform, TouchableOpacity, Animated } from 'react-native';
import { spacing, radius, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { Image } from 'expo-image';
import { Clock, Users, ChevronRight, Car, Star } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useTheme } from '../../context/ThemeContext';

const GOLD = '#FFD700';

export interface TripCardProps {
  trip: any;
  onPress?: () => void;
  searchFromCity?: string;
}

export const TripCardV2 = ({ trip, onPress, searchFromCity }: TripCardProps) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const driver = trip?.driver || {};
  const pricing = trip?.pricing || {};
  const vehicle = trip?.vehicle || {};

  // Handle different date formats from backend
  const dateValue = trip?.departure?.time || trip?.departureDate || trip?.departure?.date;
  const departureDate = dateValue ? new Date(dateValue) : new Date();

  const avatarUrl = driver?.avatarUrl || driver?.avatar || `https://ui-avatars.com/api/?name=${driver?.firstName || 'D'}+${driver?.lastName || ''}&background=${colors.primary.replace('#', '')}&color=fff`;
  const availableSeats = trip?.seats?.available ?? trip?.availableSeats ?? 0;
  const departureCity = trip?.from?.city || trip?.departure?.cityName || 'Départ';
  const arrivalCity = trip?.to?.city || trip?.arrival?.cityName || 'Arrivée';

  // Duration
  const durationMinutes = trip?.duration?.minutes || trip?.duration_minutes || trip?.estimatedDuration || null;
  const durationText = durationMinutes
    ? `~${Math.floor(durationMinutes / 60)}h ${durationMinutes % 60 > 0 ? `${durationMinutes % 60}m` : ''}`
    : null;

  const onPressIn = () => Animated.timing(scaleAnim, { toValue: 0.98, duration: 80, useNativeDriver: true }).start();
  const onPressOut = () => Animated.timing(scaleAnim, { toValue: 1, duration: 120, useNativeDriver: true }).start();

  // Seat icons
  const seatIcons = [];
  const maxShow = Math.min(availableSeats, 5);
  for (let i = 0; i < maxShow; i++) {
    seatIcons.push(
      <View key={i} style={[styles.seatIcon, { backgroundColor: colors.primary }]}>
        <Users size={8} color="#FFFFFF" />
      </View>
    );
  }

  // Rating display
  const hasRating = driver?.rating && typeof driver.rating === 'number' && driver.rating > 0;

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, styles.cardOuter]}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={styles.cardWrapper}
      >
        {/* Green left accent */}
        <View style={styles.leftAccent} />

        <LinearGradient
          colors={isDark ? ['#1E1E22', '#262628'] : ['#FFFFFF', '#F9F9FB']}
          style={styles.cardInner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          {/* ── HEADER: Driver & Price ── */}
          <View style={styles.header}>
            <View style={styles.driverInfo}>
              <View style={styles.avatarRing}>
                <Image source={{ uri: avatarUrl }} style={styles.avatar} contentFit="cover" />
              </View>
              <View style={styles.driverText}>
                <Typography style={styles.driverName}>
                  {driver?.firstName} {driver?.lastName}
                </Typography>
                {hasRating ? (
                  <View style={styles.ratingBox}>
                    <View style={styles.ratingStars}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} size={11} color={GOLD} fill={n <= Math.round(driver.rating) ? GOLD : 'transparent'} />
                      ))}
                    </View>
                    <Typography style={styles.ratingValue}>{driver.rating.toFixed(1)}</Typography>
                  </View>
                ) : (
                  <View style={styles.nouveauBadge}>
                    <Star size={10} color={GOLD} fill={GOLD} />
                    <Typography style={styles.nouveauText}>Nouveau</Typography>
                  </View>
                )}
              </View>
            </View>
            <View style={styles.priceBadge}>
              <Typography style={styles.priceValue}>{pricing?.perSeat || trip?.price_per_seat || 1000}</Typography>
              <Typography style={styles.priceCurrency}> DA</Typography>
            </View>
          </View>

          {/* ── BODY: Route & Time ── */}
          <View style={styles.routeContainer}>
            {/* Timestamp */}
            <View style={styles.timeLine}>
              <Clock size={15} color={isDark ? '#888' : '#999'} />
              <Typography style={styles.dateTextDay}>
                {format(departureDate, 'eee d MMM', { locale: fr })}
              </Typography>
              <Typography style={styles.dateTextTime}>
                 • {format(departureDate, 'HH:mm')}
              </Typography>
            </View>

            {/* Route Points */}
            <View style={styles.points}>
              <View style={styles.pointRow}>
                <View style={[styles.dot, { borderColor: colors.primary, backgroundColor: colors.primary + '20' }]} />
                <Typography style={styles.cityName} numberOfLines={1}>
                  {departureCity}
                </Typography>
              </View>

              {/* Dashed connecting line + duration pill */}
              <View style={styles.dashContainer}>
                <View style={styles.dashTrack}>
                  {[0,1,2,3].map(i => (
                    <View key={i} style={[styles.dashSegment, { backgroundColor: colors.primary + '50' }]} />
                  ))}
                </View>
                {durationText && (
                  <View style={[styles.durationPill, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30' }]}>
                    <Typography style={[styles.durationText, { color: colors.primary }]}>{durationText}</Typography>
                  </View>
                )}
              </View>

              <View style={styles.pointRow}>
                <View style={[styles.dot, styles.dotFilled, { borderColor: colors.primary, backgroundColor: colors.primary }]} />
                <Typography style={styles.cityName} numberOfLines={1}>
                  {arrivalCity}
                </Typography>
              </View>
            </View>
          </View>

          {/* ── FOOTER: Details ── */}
          <View style={styles.footer}>
            <View style={styles.footerLeft}>
              <View style={styles.seatsRow}>
                {seatIcons}
                <Typography style={styles.seatsText}>
                  {availableSeats} place{availableSeats > 1 ? 's' : ''} libre{availableSeats > 1 ? 's' : ''}
                </Typography>
              </View>
            </View>

            <View style={styles.footerRight}>
              {vehicle?.make && (
                <View style={styles.vehicleRow}>
                  <Car size={12} color={isDark ? '#CCCCCC' : '#777'} />
                  <Typography style={styles.vehicleText}>
                    {vehicle.make} {vehicle.model}
                  </Typography>
                </View>
              )}
              <View style={styles.voirBtn}>
                <Typography style={[styles.voirText, { color: colors.primary }]}>Voir</Typography>
                <ChevronRight size={14} color={colors.primary} />
              </View>
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};

const makeStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  cardOuter: {
    marginBottom: 16,
  },
  cardWrapper: {
    flexDirection: 'row',
    borderRadius: 20,
    overflow: 'hidden',
    // Green-tinted shadow
    shadowColor: isDark ? '#1A7A3C' : '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: isDark ? 0.3 : 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  leftAccent: {
    width: 4,
    backgroundColor: '#1A7A3C',
  },
  cardInner: {
    flex: 1,
    padding: 18,
    paddingBottom: 0,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#1A7A3C',
    padding: 2,
    marginRight: 12,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  driverText: {
    flex: 1,
  },
  driverName: {
    fontFamily: fontFamilies.primary,
    fontSize: 15,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : colors.textPrimary,
  },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  ratingStars: {
    flexDirection: 'row',
    gap: 1,
  },
  ratingValue: {
    fontSize: 11,
    fontFamily: fontFamilies.primary,
    fontWeight: '700',
    color: '#FFD700',
  },
  nouveauBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: isDark ? 'rgba(255,215,0,0.08)' : '#FFF8E1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  nouveauText: {
    fontSize: 10,
    fontFamily: fontFamilies.primary,
    fontWeight: '700',
    color: '#FFD700',
  },
  priceBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: '#1A7A3C',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  priceValue: {
    fontFamily: fontFamilies.primary,
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  priceCurrency: {
    fontFamily: fontFamilies.primary,
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.8)',
  },

  // Route
  routeContainer: {
    marginBottom: 14,
  },
  timeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateTextDay: {
    fontFamily: fontFamilies.primary,
    fontSize: 14,
    fontWeight: '600',
    color: isDark ? '#FFFFFF' : colors.textPrimary,
    marginLeft: 8,
    textTransform: 'capitalize',
  },
  dateTextTime: {
    fontFamily: fontFamilies.primary,
    fontSize: 14,
    fontWeight: '700',
    color: '#1A7A3C',
  },
  points: {
    marginLeft: 2,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2.5,
    marginRight: 12,
  },
  dotFilled: {
    // filled style applied inline
  },
  dashContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 5,
    marginVertical: 3,
    height: 24,
  },
  dashTrack: {
    width: 2,
    height: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dashSegment: {
    width: 2,
    height: 4,
    borderRadius: 1,
  },
  durationPill: {
    position: 'absolute',
    left: 18,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  durationText: {
    fontFamily: fontFamilies.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  cityName: {
    fontFamily: fontFamilies.primary,
    fontSize: 15,
    fontWeight: '600',
    color: isDark ? '#FFFFFF' : colors.textPrimary,
    flex: 1,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: isDark ? '#1A1A1C' : '#F3F3F5',
    marginHorizontal: -18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  footerLeft: {
    flex: 1,
  },
  seatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  seatIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  seatsText: {
    fontFamily: fontFamilies.primary,
    fontSize: 12,
    fontWeight: '600',
    color: isDark ? '#CCCCCC' : '#666',
    marginLeft: 4,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  vehicleText: {
    fontFamily: fontFamilies.primary,
    fontSize: 12,
    fontWeight: '600',
    color: isDark ? '#CCCCCC' : '#777',
  },
  voirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  voirText: {
    fontFamily: fontFamilies.primary,
    fontSize: 12,
    fontWeight: '800',
  },
});

export default TripCardV2;
