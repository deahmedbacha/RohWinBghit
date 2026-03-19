import React, { memo, useCallback, useRef } from 'react';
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
import { colors }  from '../../theme/colors';
import { radius }  from '../../theme/radius';
import { shadows } from '../../theme/shadows';
import { fontFamilies, fontWeights } from '../../theme/typography';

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

  const sizeConf  = SIZE_CONFIG[size];
  const isDisabled = disabled || loading;

  const scaleVal = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleVal.value }],
  }));

  const onPressIn = useCallback(() => {
    if (!isDisabled) scaleVal.value = withSpring(0.97, { stiffness: 400, damping: 25 });
  }, [isDisabled, scaleVal]);

  const onPressOut = useCallback(() => {
    scaleVal.value = withSpring(1, { stiffness: 400, damping: 25 });
  }, [scaleVal]);

  const variantStyle = VARIANT_STYLES[isDisabled ? 'disabled' : variant];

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
          variantStyle.container,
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
            color={variant === 'outline' || variant === 'ghost' ? colors.primary : colors.white}
          />
        ) : (
          <>
            {leftIcon}
            <Text style={[styles.label, variantStyle.text, { fontSize: sizeConf.fontSize }]}>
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
// Variant styles — from design-system.html .btn-* classes
// ─────────────────────────────────────────────────────────────
const VARIANT_STYLES = {
  primary: {
    container: {
      backgroundColor: colors.primary,
      ...shadows.brand,
    },
    text: { color: colors.white },
  },
  secondary: {
    container: {
      backgroundColor: colors.primaryPale,
      borderWidth: 1.5,
      borderColor: colors.primaryLight,
    },
    text: { color: colors.primaryDark },
  },
  outline: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    text: { color: colors.primary },
  },
  danger: {
    container: {
      backgroundColor: colors.danger,
      ...shadows.medium,
    },
    text: { color: colors.white },
  },
  ghost: {
    container: {
      backgroundColor: colors.n100,
      borderWidth: 1,
      borderColor: colors.n200,
    },
    text: { color: colors.n700 },
  },
  disabled: {
    container: {
      backgroundColor: colors.n100,
    },
    text: { color: colors.n400 },
  },
};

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
