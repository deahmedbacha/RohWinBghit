import React, { useMemo } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { spacing, radius, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
// TODO: move Card to common/
import { Card } from '../ui/Card';
import { Image } from 'expo-image';
import { MapPin, Clock, Users, ArrowRight } from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useTheme } from '../../context/ThemeContext';

export interface TripCardProps {
  trip: any;
  onPress?: () => void;
  searchFromCity?: string;
}

export const TripCardV2 = ({ trip, onPress, searchFromCity }: TripCardProps) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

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

  return (
    <Card onPress={onPress} style={styles.card}>
      {/* ── HEADER: Driver & Price ── */}
      <View style={styles.header}>
        <View style={styles.driverInfo}>
          <Image source={{ uri: avatarUrl }} style={styles.avatar} contentFit="cover" />
          <View style={styles.driverText}>
            <Typography style={styles.driverName}>
              {driver?.firstName} {driver?.lastName}
            </Typography>
            <View style={styles.ratingBox}>
              <Typography style={styles.ratingText}>★ {driver?.rating || 'Nouveau'}</Typography>
            </View>
          </View>
        </View>
        <View style={styles.priceBadge}>
          <Typography style={styles.priceValue}>{pricing?.perSeat || 1000}</Typography>
          <Typography style={styles.priceCurrency}>DA</Typography>
        </View>
      </View>

      <View style={styles.divider} />

      {/* ── BODY: Route & Time ── */}
      <View style={styles.routeContainer}>
        {/* Timestamp */}
        <View style={styles.timeLine}>
          <Clock size={16} color={colors.textMuted} />
          <Typography style={styles.dateText}>
            {format(departureDate, 'eee d MMM • HH:mm', { locale: fr })}
          </Typography>
        </View>

        {/* Route Points */}
        <View style={styles.points}>
          <View style={styles.pointRow}>
            <View style={[styles.dot, { borderColor: colors.primary }]} />
            <Typography style={styles.cityName} numberOfLines={1}>
              {departureCity}
            </Typography>
          </View>
          <View style={styles.dashLine} />
          <View style={styles.pointRow}>
            <View style={[styles.dot, { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary }]} />
            <Typography style={styles.cityName} numberOfLines={1}>
              {arrivalCity}
            </Typography>
          </View>
        </View>
      </View>

      {/* ── FOOTER: Details ── */}
      <View style={styles.footer}>
        <View style={styles.footerDetail}>
          <Users size={14} color={colors.textSecondary} />
          <Typography style={styles.footerText}>
            {availableSeats} place(s) libre(s)
          </Typography>
        </View>

        {vehicle?.make && (
          <View style={[styles.footerDetail, { justifyContent: 'flex-end' }]}>
            <Typography style={styles.footerText}>
              {vehicle.make} {vehicle.model}
            </Typography>
          </View>
        )}
      </View>
    </Card>
  );
};

const makeStyles = (colors: any) => StyleSheet.create({
  card: {
    marginBottom: spacing.sp4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sp4,
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.avatar,
    marginRight: spacing.sp3,
  },
  driverText: {
    flex: 1,
  },
  driverName: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.bodyBold.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
  },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  ratingText: {
    fontSize: typography.caption.fontSize,
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.semiBold,
    color: colors.textTertiary,
  },
  priceBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: colors.surfaceElevated || colors.background,
    paddingHorizontal: spacing.sp3,
    paddingVertical: spacing.sp1,
    borderRadius: radius.full,
  },
  priceValue: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.price.fontSize,
    fontWeight: fontWeights.extraBold,
    color: colors.primary,
  },
  priceCurrency: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.caption.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    marginLeft: 4,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight || colors.border,
    marginBottom: spacing.sp4,
  },
  routeContainer: {
    marginBottom: spacing.sp4,
  },
  timeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sp3,
  },
  dateText: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.body.fontSize,
    fontWeight: fontWeights.medium,
    color: colors.textTertiary,
    marginLeft: spacing.sp2,
    textTransform: 'capitalize',
  },
  points: {
    marginLeft: spacing.sp1,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    backgroundColor: colors.surface,
    marginRight: spacing.sp3,
  },
  dashLine: {
    width: 2,
    height: 16,
    backgroundColor: colors.border,
    marginLeft: 5,
    marginVertical: 2,
  },
  cityName: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.bodyLg.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated || colors.background,
    marginHorizontal: -spacing.sp5,
    marginBottom: -spacing.sp5,
    paddingHorizontal: spacing.sp5,
    paddingVertical: spacing.sp3,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  footerDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  footerText: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.caption.fontSize,
    fontWeight: fontWeights.semiBold,
    color: colors.textTertiary,
    marginLeft: spacing.sp2,
  },
});

export default TripCardV2;
