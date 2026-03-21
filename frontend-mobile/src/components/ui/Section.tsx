import React, { useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { spacing, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { useTheme } from '../../context/ThemeContext';

export interface SectionProps {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const Section = ({
  title,
  actionLabel,
  onActionPress,
  children,
  style,
}: SectionProps) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.header}>
        <Typography style={styles.title}>{title}</Typography>
        
        {actionLabel && onActionPress && (
          <TouchableOpacity onPress={onActionPress} activeOpacity={0.7}>
            <Typography style={styles.actionText}>{actionLabel}</Typography>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
};

const makeStyles = (colors: any) => StyleSheet.create({
  container: {
    marginBottom: spacing.sp6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: spacing.sp4,
    paddingHorizontal: spacing.sp1,
  },
  title: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.h3.fontSize,
    fontWeight: fontWeights.extraBold,
    color: colors.textPrimary,
  },
  actionText: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.bodyBold.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  content: {
    flexDirection: 'column',
  },
});

export default Section;
