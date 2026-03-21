import React, { memo, useCallback, useMemo } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { radius, spacing, shadows, fontFamilies, fontWeights } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'disabled';
export type ButtonSize    = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const SIZE_CONFIG = {
  sm: { height: 34, paddingH: 14, fontSize: 12, borderRadius: radius.btn.sm },
  md: { height: 44, paddingH: 20, fontSize: 13, borderRadius: radius.btn.md },
  lg: { height: 52, paddingH: 26, fontSize: 15, borderRadius: radius.btn.lg },
} as const;

// ─────────────────────────────────────────────────────────────
// Button
// ─────────────────────────────────────────────────────────────
const Button = memo(({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled = false,
  style,
  leftIcon,
  rightIcon,
}: ButtonProps) => {
  const { colors, isDark } = useTheme();
  
  const sizeConf  = SIZE_CONFIG[size];
  const isDisabled = disabled || loading;

  const scaleVal = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleVal.value }],
  }));

  const onPressIn = useCallback(() => {
    if (!isDisabled) scaleVal.value = withSpring(0.97, { stiffness: 400, damping: 25 });
  }, [isDisabled]);

  const onPressOut = useCallback(() => {
    scaleVal.value = withSpring(1, { stiffness: 400, damping: 25 });
  }, []);

  const getVariantStyles = useMemo(() => {
    const activeVariant = isDisabled ? 'disabled' : variant;
    
    switch (activeVariant) {
      case 'primary':
        return {
          container: { backgroundColor: colors.primary, ...shadows.brand },
          text: { color: "#FFFFFF" },
        };
      case 'secondary':
        return {
          container: {
            backgroundColor: isDark ? colors.surfaceElevated : colors.primaryLighter || colors.primary + '10',
            borderWidth: 1.5,
            borderColor: colors.primaryLight,
          },
          text: { color: colors.primary },
        };
      case 'outline':
        return {
          container: {
            backgroundColor: 'transparent',
            borderWidth: 1.5,
            borderColor: colors.primary,
          },
          text: { color: colors.primary },
        };
      case 'danger':
        return {
          container: { backgroundColor: colors.danger, ...shadows.medium },
          text: { color: "#FFFFFF" },
        };
      case 'ghost':
        return {
          container: {
            backgroundColor: isDark ? colors.surfaceElevated : colors.background,
            borderWidth: 1,
            borderColor: colors.border,
          },
          text: { color: colors.textSecondary },
        };
      case 'disabled':
        return {
          container: { backgroundColor: isDark ? colors.surfaceElevated : colors.borderLight || colors.border },
          text: { color: colors.textMuted },
        };
      default:
        return {
          container: { backgroundColor: colors.primary },
          text: { color: "#FFFFFF" },
        };
    }
  }, [variant, isDisabled, colors, isDark]);

  return (
    <Animated.View style={[animStyle, fullWidth && styles.fullWidth, style]}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={!isDisabled ? onPress : undefined}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={isDisabled}
        style={[
          styles.btn,
          getVariantStyles.container,
          {
            height: sizeConf.height,
            paddingHorizontal: sizeConf.paddingH,
            borderRadius: sizeConf.borderRadius,
          },
          fullWidth && styles.fullWidth,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'outline' || variant === 'ghost' ? colors.primary : "#FFFFFF"}
          />
        ) : (
          <>
            {leftIcon}
            <Text style={[styles.label, getVariantStyles.text, { fontSize: sizeConf.fontSize }]}>
              {label}
            </Text>
            {rightIcon}
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
});

Button.displayName = 'Button';

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    overflow: 'hidden',
  },
  label: {
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.bold,
    letterSpacing: -0.1,
  },
  fullWidth: { width: '100%' },
});

export default Button;
