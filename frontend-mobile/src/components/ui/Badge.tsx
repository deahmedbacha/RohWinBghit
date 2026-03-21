import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { radius, spacing, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { useTheme } from '../../context/ThemeContext';

export type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
  icon?: React.ReactNode;
}

export const Badge = ({ label, variant = 'default', style, icon }: BadgeProps) => {
  const { colors } = useTheme();
  
  const getVariantStyles = () => {
    switch (variant) {
      case 'primary': return { bg: colors.primaryDim || colors.primary + '15', text: colors.primary };
      case 'success': return { bg: colors.successBg || colors.success + '15', text: colors.success };
      case 'warning': return { bg: colors.warningBg || colors.warning + '15', text: colors.warning };
      case 'danger': return { bg: colors.dangerBg || colors.danger + '15', text: colors.danger };
      case 'info': return { bg: colors.infoBg || colors.info + '15', text: colors.info };
      default: return { bg: colors.lightGray || colors.borderLight, text: colors.textSecondary };
    }
  };

  const vStyles = getVariantStyles();

  return (
    <View style={[styles.badge, { backgroundColor: vStyles.bg }, style]}>
      {icon && <View style={styles.iconContainer}>{icon}</View>}
      <Typography style={[styles.label, { color: vStyles.text }]}>
        {label}
      </Typography>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sp3,
    paddingVertical: spacing.sp1,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  iconContainer: {
    marginRight: spacing.sp1,
  },
  label: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.micro.fontSize,
    fontWeight: fontWeights.bold,
  }
});

export default Badge;
