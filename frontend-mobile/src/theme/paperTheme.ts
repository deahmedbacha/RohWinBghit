/**
 * RohWinBghit Design System v3.0 — React Native Paper Theme
 * Adapts our design tokens to MD3LightTheme format.
 */
import { MD3LightTheme } from 'react-native-paper';
import { colors } from './colorScales';
import { radius } from './radius';
import { spacing } from './spacing';
import { shadows } from './shadows';
import { sizes } from './tokens';
import { glassmorphism } from './tokens';
import { typeScale as typography } from './typography';

export const theme = {
  ...MD3LightTheme,
  roundness: radius.md,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.textWhite,
    primaryContainer: colors.primaryLight,
    onPrimaryContainer: colors.textPrimary,
    secondary: colors.dark,
    onSecondary: colors.textWhite,
    secondaryContainer: colors.white,
    onSecondaryContainer: colors.textPrimary,
    background: colors.background,
    onBackground: colors.textPrimary,
    surface: colors.surface,
    onSurface: colors.textPrimary,
    surfaceVariant: colors.surface,
    onSurfaceVariant: colors.textSecondary,
    outline: colors.border,
    error: colors.danger,
    onError: colors.textWhite,
    errorContainer: colors.dangerLight,
    onErrorContainer: colors.danger,
  },
  spacing,
  radius,
  shadows,
  sizes,
  glassmorphism,
  customTypography: typography,
};
