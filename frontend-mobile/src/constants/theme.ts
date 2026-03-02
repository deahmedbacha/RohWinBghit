import { Platform } from 'react-native';
import { MD3LightTheme } from 'react-native-paper';

export const colors = {
  primary: '#46C96B',
  primaryDark: '#32A855',
  primaryLight: '#D0F2DA',
  primaryDim: 'rgba(70,201,107,0.12)',
  primaryBorder: 'rgba(70,201,107,0.25)',
  white: '#FFFFFF',
  offWhite: '#F2F2F2',
  border: '#E8E8E8',
  grey: '#8E8E8E',
  greyLight: '#C8C8C8',
  dark: '#232323',
  darkMid: '#4A4A4A',
  success: '#46C96B',
  successLight: '#D0F2DA',
  danger: '#E74C3C',
  dangerLight: 'rgba(231,76,60,0.10)',
  warning: '#F59E0B',
  warningLight: 'rgba(245,158,11,0.10)',
  info: '#3B82F6',
  infoLight: 'rgba(59,130,246,0.10)',
  background: '#F2F2F2',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  textPrimary: '#232323',
  textSecondary: '#4A4A4A',
  textMuted: '#8E8E8E',
  textWhite: '#FFFFFF',
  textDisabled: '#C8C8C8',

  // Legacy rouge aliases → green (backward compat, no rename needed)
  rouge: '#46C96B',
  rougeSoft: '#3DB85F',
  rougeDim: 'rgba(70,201,107,0.12)',
  rougeDark: '#32A855',
  rougeLight: '#D0F2DA',
  rougeFade: 'rgba(70,201,107,0.08)',
  sand: '#F0FAF3',
  sandDark: '#D0F2DA',
  cream: '#F9FFF9',
  backgroundCard: '#FFFFFF',
  backgroundLight: '#FFFFFF',
};

export const gradients = {
  primary: ['#46C96B', '#32A855'] as const,
  primarySoft: ['#D0F2DA', '#F0FAF3'] as const,
  card: ['#FFFFFF', '#F9FFF9'] as const,
  dark: ['#232323', '#1A1A1A'] as const,
};

export const spacing = {
  xs: 4, sm: 8, md: 12, lg: 16,
  xl: 20, xxl: 24, xxxl: 32, huge: 48,
  screenBase: 20,
};

export const radius = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 20,
  xxl: 24, xxxl: 32, full: 999,
};

export const shadows = {
  none: { shadowColor: 'transparent', shadowOpacity: 0, elevation: 0 },
  sm: Platform.select({
    web: { boxShadow: '0px 1px 4px rgba(15, 23, 42, 0.06)' },
    default: {
      shadowColor: '#0F172A', shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
    }
  }),
  md: Platform.select({
    web: { boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.08)' },
    default: {
      shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08, shadowRadius: 12, elevation: 6,
    }
  }),
  lg: Platform.select({
    web: { boxShadow: '0px 12px 24px rgba(15, 23, 42, 0.12)' },
    default: {
      shadowColor: '#0F172A', shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.12, shadowRadius: 24, elevation: 12,
    }
  }),
  xl: Platform.select({
    web: { boxShadow: '0px 20px 40px rgba(15, 23, 42, 0.15)' },
    default: {
      shadowColor: '#0F172A', shadowOffset: { width: 0, height: 20 },
      shadowOpacity: 0.15, shadowRadius: 40, elevation: 20,
    }
  }),
  primary: Platform.select({
    web: { boxShadow: '0px 10px 20px rgba(70, 201, 107, 0.30)' },
    default: {
      shadowColor: 'rgba(70, 201, 107, 0.30)', shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.25, shadowRadius: 20, elevation: 10,
    }
  }),
  // 3D Floating Effect
  floating: Platform.select({
    web: { boxShadow: '0px 25px 50px -12px rgba(0, 0, 0, 0.25)' },
    default: {
      shadowColor: '#000', shadowOffset: { width: 0, height: 25 },
      shadowOpacity: 0.25, shadowRadius: 50, elevation: 25,
    }
  }),
  inner: Platform.select({
    web: { boxShadow: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)' },
    default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 0 }
  })
};

export const glassmorphism = {
  light: {
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    backdropFilter: 'blur(10px)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  dark: {
    backgroundColor: 'rgba(35, 35, 35, 0.6)',
    backdropFilter: 'blur(10px)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  }
};

export const typography = {
  hero: { fontSize: 32, fontWeight: '800' as const, lineHeight: 40, letterSpacing: -0.5 },
  h2: { fontSize: 28, fontWeight: '800' as const, lineHeight: 36, letterSpacing: -0.4 },
  h3: { fontSize: 20, fontWeight: '800' as const, lineHeight: 28, letterSpacing: -0.2 },
  sectionTitle: { fontSize: 24, fontWeight: '700' as const, lineHeight: 32, letterSpacing: -0.3 },
  cardTitle: { fontSize: 18, fontWeight: '600' as const, lineHeight: 26 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  bodyMedium: { fontSize: 16, fontWeight: '500' as const, lineHeight: 24 },
  bodyBold: { fontSize: 16, fontWeight: '700' as const, lineHeight: 24 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  captionBold: { fontSize: 13, fontWeight: '600' as const, lineHeight: 18 },
  micro: { fontSize: 11, fontWeight: '500' as const, lineHeight: 16 },
};

export const theme = {
  ...MD3LightTheme,
  roundness: 4,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.textWhite,
    primaryContainer: colors.primaryLight,
    onPrimaryContainer: colors.textPrimary,
    secondary: colors.dark,
    onSecondary: colors.textWhite,
    secondaryContainer: colors.background,
    onSecondaryContainer: colors.textPrimary,
    background: colors.background,
    onBackground: colors.textPrimary,
    surface: colors.surface,
    onSurface: colors.textPrimary,
    surfaceVariant: colors.background,
    onSurfaceVariant: colors.textSecondary,
    outline: colors.border,
    error: colors.danger,
    onError: colors.textWhite,
    errorContainer: '#FEE2E2',
    onErrorContainer: colors.danger,
  },
  spacing,
  radius,
  shadows,
  glassmorphism,
  customTypography: typography,
};
