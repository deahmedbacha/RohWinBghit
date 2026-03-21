import React, { memo, useState, forwardRef, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardTypeOptions,
  StyleProp,
  ViewStyle,
  TextInputProps,
} from 'react-native';
import { radius, spacing, fontFamilies, fontWeights } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
export type InputState = 'default' | 'focused' | 'error' | 'success' | 'disabled';

export interface InputProps extends TextInputProps {
  label?: string;
  required?: boolean;
  hint?: string;
  state?: InputState;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

// ─────────────────────────────────────────────────────────────
// Input
// ─────────────────────────────────────────────────────────────
const Input = memo(forwardRef<TextInput, InputProps>(({
  label,
  required,
  hint,
  state = 'default',
  leftIcon,
  rightIcon,
  style,
  ...props
}, ref) => {
  const { colors, isDark } = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  // Determine visual state (external state takes priority)
  const visualState: InputState = state !== 'default'
    ? state
    : isFocused ? 'focused' : 'default';

  const containerStyle = {
    borderColor: visualState === 'focused' ? colors.primary 
      : visualState === 'error' ? colors.danger 
      : visualState === 'success' ? colors.primary 
      : colors.border,
    backgroundColor: visualState === 'disabled' ? (isDark ? colors.surfaceElevated : colors.background)
      : isFocused ? colors.surface 
      : (isDark ? colors.surfaceElevated : colors.background),
    opacity: visualState === 'disabled' ? 0.6 : 1,
  };

  const hintColor = visualState === 'error' ? colors.danger
    : visualState === 'success' ? colors.primary
    : colors.textSecondary;

  return (
    <View style={[styles.wrapper, style]}>
      {label && (
        <Text style={styles.label}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
      )}
      <View style={[styles.field, containerStyle]}>
        {leftIcon && <View style={styles.icon}>{leftIcon}</View>}
        <TextInput
          ref={ref}
          style={styles.input}
          placeholderTextColor={colors.textMuted}
          editable={state !== 'disabled'}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />
        {rightIcon && <View style={styles.icon}>{rightIcon}</View>}
      </View>
      {hint && (
        <Text style={[styles.hint, { color: hintColor }]}>{hint}</Text>
      )}
    </View>
  );
}));

Input.displayName = 'Input';

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const makeStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  wrapper: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: fontWeights.semiBold,
    color: colors.textPrimary,
    fontFamily: fontFamilies.primary,
  },
  required: {
    color: colors.danger,
  },
  field: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sp2,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderRadius: radius.input,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.regular,
    paddingVertical: 0,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    fontSize: 11,
    fontFamily: fontFamilies.primary,
  },
});

export default Input;
