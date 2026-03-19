import React, { memo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { colors }  from '../../theme/colors';
import { radius }  from '../../theme/radius';
import { spacing } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';
import { typeScale, fontFamilies, fontWeights } from '../../theme/typography';
import { formatDA, formatWilaya } from '../../theme/index';

// ─────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────
export interface TripCardProps {
  // Route
  from: string;
  fromWilaya: number;
  fromTime: string;
  to: string;
  toWilaya: number;
  toTime: string;
  duration: string;
  // Driver
  driverName: string;
  driverRating: number;
  driverAvatar?: string;
  vehicleModel: string;
  seatsLeft: number;
  // Price
  price: number;
  originalPrice?: number; // for surge: strikethrough
  // Variants
  isBestPrice?: boolean;
  isFull?: boolean;
  isSurge?: boolean;
  surgePercent?: number;
  tier?: 'economy' | 'standard' | 'comfort' | 'premium';
  // Events
  onPress: () => void;
  onBookPress: () => void;
}

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────

/** Small colored chip badge */
const Badge = memo(({ label, color, bg, border }: {
  label: string; color: string; bg: string; border: string;
}) => (
  <View style={[styles.badge, { backgroundColor: bg, borderColor: border }]}>
    <Text style={[styles.badgeText, { color }]}>{label}</Text>
  </View>
));

/** Star rating dots */
const StarRating = memo(({ rating }: { rating: number }) => {
  const full  = Math.floor(rating);
  const stars = Array.from({ length: 5 }, (_, i) => i < full);
  return (
    <View style={styles.starsRow}>
      {stars.map((on, i) => (
        <Text key={i} style={[styles.star, !on && styles.starOff]}>★</Text>
      ))}
      <Text style={styles.ratingNum}>{rating.toFixed(1)}</Text>
    </View>
  );
});

/** Avatar circle with initials + optional AI verified dot */
const DriverAvatar = memo(({ name, isVerified }: { name: string; isVerified: boolean }) => {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <View style={styles.avatarWrap}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>
      {isVerified && <View style={styles.avatarBadge} />}
    </View>
  );
});

// ─────────────────────────────────────────────────────────────
// TripCard
// ─────────────────────────────────────────────────────────────
const TripCard = memo((props: TripCardProps) => {
  const {
    from, fromWilaya, fromTime,
    to,   toWilaya,   toTime,
    duration,
    driverName, driverRating, vehicleModel, seatsLeft,
    price, originalPrice,
    isBestPrice, isFull, isSurge, surgePercent,
    tier = 'standard',
    onPress, onBookPress,
  } = props;

  const scheme = useColorScheme();

  // ── Press animation ──────────────────────────────────────
  const scaleVal   = useSharedValue(1);
  const opacityVal = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleVal.value }],
    opacity: opacityVal.value,
  }));

  const onPressIn = useCallback(() => {
    scaleVal.value   = withSpring(0.97, { stiffness: 400, damping: 25 });
    opacityVal.value = withSpring(0.92);
  }, [scaleVal, opacityVal]);

  const onPressOut = useCallback(() => {
    scaleVal.value   = withSpring(1, { stiffness: 400, damping: 25 });
    opacityVal.value = withSpring(1);
  }, [scaleVal, opacityVal]);

  // ── Card border variant ──────────────────────────────────
  const cardBorderColor = (() => {
    if (isSurge)        return colors.surgeCardBorder;
    if (tier === 'premium') return colors.premiumCardBorder;
    return colors.n200;
  })();

  const cardShadow = isFull ? shadows.none : shadows.card;

  // ── Book button style ────────────────────────────────────
  const bookBg = isFull
    ? colors.n200
    : tier === 'premium'
      ? colors.premium
      : colors.primary;

  const bookTextColor = isFull ? colors.n400 : colors.white;
  const bookShadow    = isFull ? shadows.none : (tier === 'premium' ? shadows.premium : shadows.brand);

  return (
    <Animated.View style={[animStyle, { opacity: isFull ? 0.7 : 1 }]}>
      <TouchableOpacity
        activeOpacity={1}
        onPress={isFull ? undefined : onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={isFull}
      >
        <View style={[styles.card, { borderColor: cardBorderColor }, cardShadow]}>

          {/* ─── Badges row ─────────────────────────── */}
          <View style={styles.badgesRow}>
            <View style={styles.badgesLeft}>
              {isBestPrice && (
                <Badge
                  label="🏆 Meilleur prix"
                  color={colors.chipGreenText}
                  bg={colors.chipGreenBg}
                  border={colors.chipGreenBorder}
                />
              )}
              {isSurge && surgePercent != null && (
                <Badge
                  label={`↑ +${surgePercent}%`}
                  color={colors.chipAmberText}
                  bg={colors.chipAmberBg}
                  border={colors.chipAmberBorder}
                />
              )}
              {isFull && (
                <Badge
                  label="Complet"
                  color={colors.chipNeutralText}
                  bg={colors.chipNeutralBg}
                  border={colors.chipNeutralBorder}
                />
              )}
              {tier === 'premium' && (
                <Badge
                  label="★ Premium"
                  color={colors.chipPurpleText}
                  bg={colors.chipPurpleBg}
                  border={colors.chipPurpleBorder}
                />
              )}
            </View>
            <Text style={styles.seatsText}>
              {seatsLeft} {seatsLeft === 1 ? 'place' : 'places'}
            </Text>
          </View>

          {/* ─── Route ──────────────────────────────── */}
          <View style={styles.routeRow}>
            {/* FROM */}
            <View style={styles.cityCol}>
              <Text style={styles.cityTime}>{fromTime}</Text>
              <Text style={styles.cityName}>{from}</Text>
              <Text style={styles.cityWilaya}>{formatWilaya('W', fromWilaya)}</Text>
            </View>

            {/* Line */}
            <View style={styles.routeMid}>
              <View style={[styles.routeDot, { backgroundColor: colors.primary }]} />
              <View style={styles.routeLine} />
              <Text style={styles.durationText}>{duration}</Text>
              <View style={styles.routeLine} />
              <View style={[styles.routeDot, { backgroundColor: colors.danger }]} />
            </View>

            {/* TO */}
            <View style={[styles.cityCol, styles.cityColRight]}>
              <Text style={styles.cityTime}>{toTime}</Text>
              <Text style={styles.cityName}>{to}</Text>
              <Text style={styles.cityWilaya}>{formatWilaya('W', toWilaya)}</Text>
            </View>
          </View>

          {/* ─── Divider ────────────────────────────── */}
          <View style={styles.divider} />

          {/* ─── Driver row ─────────────────────────── */}
          <View style={styles.driverRow}>
            <DriverAvatar name={driverName} isVerified />
            <View style={styles.driverMeta}>
              <Text style={styles.driverName}>{driverName}</Text>
              <Text style={styles.vehicleText}>{vehicleModel}</Text>
            </View>
            <StarRating rating={driverRating} />
          </View>

          {/* ─── Divider ────────────────────────────── */}
          <View style={styles.divider} />

          {/* ─── Footer: price + book button ─────────── */}
          <View style={styles.footer}>
            <View>
              {isSurge && originalPrice != null && (
                <Text style={styles.priceStrike}>{formatDA(originalPrice)}</Text>
              )}
              <Text style={styles.price}>{formatDA(price)}</Text>
            </View>
            <TouchableOpacity
              style={[styles.bookBtn, { backgroundColor: bookBg }, bookShadow]}
              onPress={isFull ? undefined : onBookPress}
              disabled={isFull}
              activeOpacity={0.85}
            >
              <Text style={[styles.bookBtnText, { color: bookTextColor }]}>
                {isFull ? 'Complet' : 'Réserver'}
              </Text>
            </TouchableOpacity>
          </View>

        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});

TripCard.displayName = 'TripCard';

// ─────────────────────────────────────────────────────────────
// Styles  —  StyleSheet.create() — zero inline hex values
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.n200,
    padding: spacing.cardPad,
    marginBottom: spacing.sm,
  },

  // Badges
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  badgesLeft: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: fontWeights.bold,
    fontFamily: fontFamilies.primary,
    letterSpacing: 0.2,
  },
  seatsText: {
    fontSize: 11,
    fontWeight: fontWeights.semiBold,
    color: colors.n500,
    fontFamily: fontFamilies.primary,
  },

  // Route
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cityCol: { flex: 1 },
  cityColRight: { alignItems: 'flex-end' },
  cityTime: {
    fontSize: 13,
    fontWeight: fontWeights.semiBold,
    color: colors.n500,
    fontFamily: fontFamilies.primary,
    marginBottom: 2,
  },
  cityName: {
    fontSize: 16,
    fontWeight: fontWeights.extraBold,
    color: colors.n900,
    fontFamily: fontFamilies.primary,
    letterSpacing: -0.3,
  },
  cityWilaya: {
    fontSize: 11,
    color: colors.n400,
    fontFamily: fontFamilies.primary,
    marginTop: 1,
  },
  routeMid: {
    flex: 1,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs,
  },
  routeDot: {
    width: 9,
    height: 9,
    borderRadius: radius.full,
    flexShrink: 0,
  },
  routeLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: colors.n200,
  },
  durationText: {
    fontSize: 10,
    fontWeight: fontWeights.bold,
    color: colors.n500,
    fontFamily: fontFamilies.primary,
    paddingHorizontal: 2,
  },

  // Divider
  divider: {
    height: 1,
    backgroundColor: colors.n100,
    marginVertical: spacing.md,
  },

  // Driver
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatarWrap: { position: 'relative' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: fontWeights.bold,
    fontFamily: fontFamilies.primary,
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
  },
  driverMeta: { flex: 1 },
  driverName: {
    fontSize: 13,
    fontWeight: fontWeights.semiBold,
    color: colors.n800,
    fontFamily: fontFamilies.primary,
  },
  vehicleText: {
    fontSize: 11,
    color: colors.n400,
    fontFamily: fontFamilies.primary,
    marginTop: 1,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  star: {
    fontSize: 11,
    color: colors.warning,
  },
  starOff: {
    opacity: 0.3,
  },
  ratingNum: {
    fontSize: 11,
    fontWeight: fontWeights.bold,
    color: colors.n800,
    fontFamily: fontFamilies.primary,
    marginLeft: 3,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceStrike: {
    fontSize: 11,
    color: colors.n400,
    fontFamily: fontFamilies.primary,
    textDecorationLine: 'line-through',
    marginBottom: 1,
  },
  price: {
    fontSize: 18,
    fontWeight: fontWeights.extraBold,
    color: colors.n900,
    fontFamily: fontFamilies.primary,
    letterSpacing: -0.3,
  },
  bookBtn: {
    height: 38,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookBtnText: {
    fontSize: 13,
    fontWeight: fontWeights.bold,
    fontFamily: fontFamilies.primary,
  },
});

export default TripCard;
