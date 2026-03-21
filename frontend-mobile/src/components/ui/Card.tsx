import React from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity, StyleProp } from 'react-native';
import { radius, spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

export interface CardProps {
  children: React.ReactNode;
  variant?: 'elevated' | 'outlined' | 'ghost';
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padding?: keyof typeof spacing;
}

export const Card = ({
  children,
  variant = 'elevated',
  style,
  onPress,
  padding = 'sp5',
}: CardProps) => {
  const { colors } = useTheme();
  const isElevated = variant === 'elevated';
  const isOutlined = variant === 'outlined';

  const baseStyle: ViewStyle = {
    backgroundColor: variant === 'ghost' ? 'transparent' : colors.card,
    borderRadius: radius.card,
    padding: spacing[padding as keyof typeof spacing] ?? spacing.sp5,
    ...(isElevated ? (shadows.card as any) : {}),
    borderWidth: isOutlined ? 1 : 0,
    borderColor: isOutlined ? colors.border : 'transparent',
  };

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        style={[baseStyle, style]}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={[baseStyle, style]}>{children}</View>;
};

export default Card;
