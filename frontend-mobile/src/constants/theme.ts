import { Platform } from 'react-native';
import { MD3LightTheme } from 'react-native-paper';


export const colors = {
  primary: '#881337', // Bordeaux/Burgundy
  primaryLight: '#BE123C',
  primaryDark: '#4C0519',
  primaryGradient: ['#881337', '#BE123C'],

  secondary: '#6366F1', // Indigo for secondary actions
  secondaryLight: '#818CF8',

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
  warning: '#F59E0B',
  success: '#10B981',
  info: '#3B82F6',

  border: '#E2E8F0',
  borderDark: '#334155',
  overlay: 'rgba(15,23,42,0.6)',

  // Glassmorphism colors
  glassBackground: 'rgba(255, 255, 255, 0.7)',
  glassBorder: 'rgba(255, 255, 255, 0.3)',
  glassDark: 'rgba(15, 23, 42, 0.6)',

  // Brand Accents
  accentGold: '#FCD34D',
  accentPink: '#EC4899',
  accentCyan: '#06B6D4',
  accentViolet: '#8B5CF6',
};

export const gradients = {
  primary: ['#881337', '#BE123C'] as const,
  secondary: ['#6366F1', '#818CF8'] as const,
  dark: ['#0F172A', '#1E293B', '#334155'] as const,
  sunset: ['#F59E0B', '#EF4444'] as const,
  ocean: ['#3B82F6', '#2DD4BF'] as const,
  royal: ['#8B5CF6', '#EC4899'] as const,
  mesh: ['#0F172A', '#0F172A', '#1E293B', '#1E1B4B'] as const, // Cinematic Mesh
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
  bordeaux: Platform.select({
    web: { boxShadow: '0px 10px 20px rgba(136, 19, 55, 0.25)' },
    default: {
      shadowColor: '#881337', shadowOffset: { width: 0, height: 10 },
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
    backgroundColor: colors.glassBackground,
    backdropFilter: 'blur(10px)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  dark: {
    backgroundColor: colors.glassDark,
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
    secondary: colors.secondary,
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
  spacing,
  radius,
  shadows,
  glassmorphism,
  customTypography: typography,
};
