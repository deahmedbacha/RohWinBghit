import React, { useMemo } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { spacing, radius, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { MapPin, CalendarClock, QrCode } from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useTheme } from '../../context/ThemeContext';

export interface TicketProps {
  fromCity: string;
  toCity: string;
  departureDate: string | Date;
  reference: string;
  passengerName: string;
  price: number;
}

export const TicketCard = ({
  ticket,
  style
}: { ticket: TicketProps; style?: StyleProp<ViewStyle> }) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  return (
    <View style={[styles.ticketContainer, style]}>
      {/* Top half */}
      <View style={styles.topSection}>
        <View style={styles.citiesRow}>
          <View style={styles.cityBlock}>
            <Typography style={styles.cityLabel}>DÉPART</Typography>
            <Typography style={styles.cityName}>{ticket.fromCity}</Typography>
          </View>
          <View style={styles.cityDash} />
          <View style={[styles.cityBlock, { alignItems: 'flex-end' }]}>
            <Typography style={styles.cityLabel}>ARRIVÉE</Typography>
            <Typography style={styles.cityName}>{ticket.toCity}</Typography>
          </View>
        </View>

        <View style={styles.infoRow}>
          <View style={styles.infoCol}>
            <CalendarClock size={16} color={colors.textSecondary} />
            <Typography style={styles.infoText}>
              {format(new Date(ticket.departureDate), 'dd MMM yyyy • HH:mm', { locale: fr })}
            </Typography>
          </View>
          <View style={[styles.infoCol, { justifyContent: 'flex-end' }]}>
            <Typography style={styles.infoLabel}>PRIX</Typography>
            <Typography style={styles.price}>{ticket.price} DA</Typography>
          </View>
        </View>
      </View>

      {/* Dashed Separator */}
      <View style={styles.separatorContainer}>
        <View style={[styles.cutout, styles.cutoutLeft]} />
        <View style={styles.dashedLine} />
        <View style={[styles.cutout, styles.cutoutRight]} />
      </View>

      {/* Bottom half */}
      <View style={styles.bottomSection}>
        <View style={styles.passengerRow}>
          <View>
            <Typography style={styles.infoLabel}>PASSAGER</Typography>
            <Typography style={styles.passengerName}>{ticket.passengerName}</Typography>
          </View>
          <View style={styles.qrPlaceholder}>
            <QrCode size={40} color={colors.textPrimary} />
          </View>
        </View>
        <Typography style={styles.reference}>REF: {ticket.reference}</Typography>
      </View>
    </View>
  );
};

const makeStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  ticketContainer: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: spacing.sp4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight || colors.border,
  },
  topSection: {
    padding: spacing.sp5,
  },
  citiesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sp5,
  },
  cityBlock: {
    flex: 1,
  },
  cityDash: {
    width: 30,
    height: 2,
    backgroundColor: colors.border,
    marginHorizontal: spacing.sp3,
  },
  cityLabel: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.micro.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  cityName: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.h2.fontSize,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  infoLabel: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.micro.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textSecondary,
    marginRight: spacing.sp2,
  },
  infoText: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.bodyBold.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginLeft: spacing.sp2,
  },
  price: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.h3.fontSize,
    fontWeight: fontWeights.extraBold,
    color: colors.primary,
  },
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 20,
    marginVertical: -10,
    zIndex: 1,
  },
  dashedLine: {
    flex: 1,
    height: 1,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    borderStyle: 'dashed',
    opacity: 0.5,
  },
  cutout: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  cutoutLeft: {
    marginLeft: -10,
  },
  cutoutRight: {
    marginRight: -10,
  },
  bottomSection: {
    padding: spacing.sp5,
    backgroundColor: isDark ? colors.surfaceElevated : colors.offWhite,
  },
  passengerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sp3,
  },
  passengerName: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.bodyLg.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginTop: 2,
  },
  qrPlaceholder: {
    padding: spacing.sp2,
    backgroundColor: isDark ? colors.surface : colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight || colors.border,
  },
  reference: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.caption.fontSize,
    fontWeight: fontWeights.medium,
    color: colors.textSecondary,
  }
});

export default TicketCard;
