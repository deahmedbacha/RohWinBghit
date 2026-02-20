import { Platform } from 'react-native';
import { MD3LightTheme } from 'react-native-paper';


export const colors = {
  primary: '#16A34A',
  primaryLight: '#22C55E',
  primaryDark: '#15803D',
  primaryGradient: ['#16A34A', '#22C55E'],

  dark: '#0F172A',
  darkSecondary: '#1E293B',
  darkTertiary: '#334155',

  backgroundLight: '#F8FAFC',
  backgroundCard: '#FFFFFF',
  backgroundDark: '#0B1220',

  textPrimary: '#0F172A',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',
  textWhite: '#FFFFFF',

  danger: '#EF4444',
  warning: '#F97316',
  success: '#10B981',
  info: '#3B82F6',

  border: '#E2E8F0',
  borderDark: '#334155',
  overlay: 'rgba(15,23,42,0.6)',
};

export const spacing = {
  xs: 4, sm: 8, md: 12, lg: 16,
  xl: 20, xxl: 24, xxxl: 32, huge: 48,
};

export const radius = {
  sm: 8, md: 12, lg: 16, xl: 20,
  xxl: 28, full: 999,
};

export const shadows = {
  sm: Platform.select({
    web: { boxShadow: '0px 1px 4px rgba(15, 23, 42, 0.06)' },
    default: {
      shadowColor: '#0F172A', shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
    }
  }),
  md: Platform.select({
    web: { boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.10)' },
    default: {
      shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.10, shadowRadius: 12, elevation: 6,
    }
  }),
  lg: Platform.select({
    web: { boxShadow: '0px 8px 24px rgba(15, 23, 42, 0.15)' },
    default: {
      shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15, shadowRadius: 24, elevation: 12,
    }
  }),
  green: Platform.select({
    web: { boxShadow: '0px 4px 12px rgba(22, 163, 74, 0.30)' },
    default: {
      shadowColor: '#16A34A', shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.30, shadowRadius: 12, elevation: 8,
    }
  }),
};

export const typography = {
  hero: { fontSize: 28, fontWeight: '700' as const, lineHeight: 36 },
  sectionTitle: { fontSize: 22, fontWeight: '700' as const, lineHeight: 30 },
  cardTitle: { fontSize: 18, fontWeight: '600' as const, lineHeight: 26 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  bodyMedium: { fontSize: 16, fontWeight: '500' as const, lineHeight: 24 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  captionBold: { fontSize: 13, fontWeight: '600' as const, lineHeight: 18 },
  micro: { fontSize: 11, fontWeight: '500' as const, lineHeight: 16 },
};

export const theme = {
  ...MD3LightTheme,
  roundness: 3,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.textWhite,
    primaryContainer: colors.primaryLight,
    onPrimaryContainer: colors.textPrimary,
    secondary: colors.primaryLight,
    onSecondary: colors.textWhite,
    secondaryContainer: colors.backgroundLight,
    onSecondaryContainer: colors.textPrimary,
    background: colors.backgroundLight,
    onBackground: colors.textPrimary,
    surface: colors.backgroundCard,
    onSurface: colors.textPrimary,
    surfaceVariant: colors.backgroundLight,
    onSurfaceVariant: colors.textSecondary,
    outline: colors.border,
    error: colors.danger,
    onError: colors.textWhite,
    errorContainer: '#FEE2E2',
    onErrorContainer: colors.danger,
  },
  // Custom tokens
  spacing,
  radius,
  shadows,
  customTypography: typography,
};
