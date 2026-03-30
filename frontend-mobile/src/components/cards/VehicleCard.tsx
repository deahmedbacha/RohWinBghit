import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, spacing, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
// TODO: move Card to common/
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Car, Settings2, Hash } from 'lucide-react-native';

export interface Vehicle {
  id?: string;
  make: string;
  model: string;
  year?: number;
  color?: string;
  licensePlate?: string;
  isVerified?: boolean;
}

export interface VehicleCardProps {
  vehicle: Vehicle;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const VehicleCard = ({ vehicle, onPress, style }: VehicleCardProps) => {
  return (
    <Card variant="elevated" onPress={onPress} style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <View style={styles.titleIcon}>
          <View style={styles.iconCircle}>
            <Car size={24} color={colors.primary} />
          </View>
          <View>
            <Typography variant="h3" style={styles.title}>
              {vehicle.make} {vehicle.model}
            </Typography>
            {vehicle.year && (
              <Typography variant="caption" style={styles.subtitle}>
                Année: {vehicle.year}
              </Typography>
            )}
          </View>
        </View>

        {vehicle.isVerified && (
          <Badge label="Vérifié" variant="success" />
        )}
      </View>

      <View style={styles.detailsRow}>
        {vehicle.color && (
          <View style={styles.detailPill}>
            <Settings2 size={14} color={colors.textSecondary} />
            <Typography style={styles.detailText}>{vehicle.color}</Typography>
          </View>
        )}
        
        {vehicle.licensePlate && (
          <View style={styles.detailPill}>
            <Hash size={14} color={colors.textSecondary} />
            <Typography style={styles.detailText}>{vehicle.licensePlate}</Typography>
          </View>
        )}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.sp4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sp4,
  },
  titleIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryDim,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sp3,
  },
  title: {
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
  },
  subtitle: {
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.medium,
    color: colors.textSecondary,
    marginTop: 2,
  },
  detailsRow: {
    flexDirection: 'row',
    gap: spacing.sp3,
  },
  detailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightGray,
    paddingHorizontal: spacing.sp3,
    paddingVertical: spacing.sp2,
    borderRadius: 8,
  },
  detailText: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.caption.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textTertiary,
    marginLeft: 6,
  }
});

export default VehicleCard;
