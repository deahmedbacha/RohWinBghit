import React, { memo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardTypeOptions,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { colors }  from '../../theme/colors';
import { radius }  from '../../theme/radius';
import { spacing } from '../../theme/spacing';
import { fontFamilies, fontWeights } from '../../theme/typography';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
export type InputState = 'default' | 'focused' | 'error' | 'success' | 'disabled';

export interface InputProps {
  label?: string;
  required?: boolean;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  hint?: string;
  state?: InputState;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  multiline?: boolean;
  style?: StyleProp<ViewStyle>;
}

// ─────────────────────────────────────────────────────────────
// Input
// ─────────────────────────────────────────────────────────────
const Input = memo(({
  label,
  required,
  placeholder,
  value,
  onChangeText,
  hint,
  state = 'default',
  keyboardType,
  secureTextEntry,
  leftIcon,
  rightIcon,
  multiline,
  style,
}: InputProps) => {
  const [isFocused, setIsFocused] = useState(false);

  // Determine visual state (external state takes priority)
  const visualState: InputState = state !== 'default'
    ? state
    : isFocused ? 'focused' : 'default';

  const containerStyle = INPUT_STATE_STYLES[visualState];
  const hintColor = visualState === 'error' ? colors.danger
    : visualState === 'success' ? colors.primary
    : colors.n500;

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
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.n400}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          editable={state !== 'disabled'}
          multiline={multiline}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
        {rightIcon && <View style={styles.icon}>{rightIcon}</View>}
      </View>
      {hint && (
        <Text style={[styles.hint, { color: hintColor }]}>{hint}</Text>
      )}
    </View>
  );
});

Input.displayName = 'Input';

// ─────────────────────────────────────────────────────────────
// State-specific styles — from .inp-f.foc / .err / .ok / .dis
// ─────────────────────────────────────────────────────────────
const INPUT_STATE_STYLES: Record<InputState, object> = {
  default: {
    borderColor: colors.n200,
    backgroundColor: colors.n50,
  },
  focused: {
    borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  error: {
    borderColor: colors.danger,
    backgroundColor: colors.white,
  },
  success: {
    borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  disabled: {
    borderColor: colors.n200,
    backgroundColor: colors.n100,
    opacity: 0.45,
  },
};

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: fontWeights.semiBold,
    color: colors.n700,
    fontFamily: fontFamilies.primary,
  },
  required: {
    color: colors.danger,
  },
  field: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderRadius: radius.input,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: colors.n900,
    fontFamily: fontFamilies.primary,
    fontWeight: fontWeights.regular,
    paddingVertical: 0, // fixes height on Android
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
