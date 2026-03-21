import React, { useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { spacing, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  borderBottom?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const ListItem = ({
  title,
  subtitle,
  left,
  right,
  onPress,
  showChevron = false,
  borderBottom = true,
  style,
}: ListItemProps) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const content = (
    <View style={[styles.container, borderBottom && styles.border, style]}>
      {left && <View style={styles.left}>{left}</View>}
      
      <View style={styles.body}>
        <Typography style={styles.title}>{title}</Typography>
        {subtitle && (
          <Typography style={styles.subtitle}>{subtitle}</Typography>
        )}
      </View>

      <View style={styles.right}>
        {right}
        {showChevron && !right && (
          <ChevronRight size={20} color={colors.border} />
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const makeStyles = (colors: any) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sp4,
    paddingHorizontal: spacing.sp1,
  },
  border: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight || colors.border,
  },
  left: {
    marginRight: spacing.sp3,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.bodyBold.fontSize,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
  },
  subtitle: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.caption.fontSize,
    fontWeight: fontWeights.medium,
    color: colors.textSecondary,
    marginTop: 2,
  },
  right: {
    marginLeft: spacing.sp3,
    flexDirection: 'row',
    alignItems: 'center',
  },
});

export default ListItem;
