import { Platform } from 'react-native';
import { MD3LightTheme } from 'react-native-paper';

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * PREMIUM DESIGN TOKENS - VTC/Covoiturage Premium
 * Adapté du React Native Design System
 * ═══════════════════════════════════════════════════════════════════════════
 */

// ============================================
// 🎨 COLORS
// ============================================

export interface BaseColors {
  primary: string;
  primaryDark: string;
  primaryDarker: string;
  primaryLight: string;
  primaryLighter: string;
  primaryDim: string;
  primaryBorder: string;
  primaryGlow: string;
  white: string;
  offWhite: string;
  lightGray: string;
  inputBg: string;
  border: string;
  borderLight: string;
  grey: string;
  greyLight: string;
  greyDark: string;
  dark: string;
  darkMid: string;
  success: string;
  successLight: string;
  successBg: string;
  danger: string;
  dangerLight: string;
  dangerBg: string;
  warning: string;
  warningLight: string;
  warningBg: string;
  info: string;
  infoLight: string;
  infoBg: string;
  background: string;
  surface: string;
  card: string;
  elevated: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textMuted: string;
  textLight: string;
  textWhite: string;
  textDisabled: string;
  slate: string;
  slateLight: string;
  slateSoft: string;
  sand: string;
  sandDark: string;
  cream: string;
  overlay: string;
  overlayLight: string;
  backgroundCard: string;
  backgroundLight: string;
}

export const lightColors: BaseColors = {
  // Primary - Emerald Green Signature
  primary: '#46C96B',
  primaryDark: '#2FB85A',
  primaryDarker: '#239A47',
  primaryLight: '#D0F2DA',
  primaryLighter: '#E8FAED',
  primaryDim: 'rgba(70, 201, 107, 0.12)',
  primaryBorder: 'rgba(70, 201, 107, 0.25)',
  primaryGlow: 'rgba(70, 201, 107, 0.40)',

  // Neutrals
  white: '#FFFFFF',
  offWhite: '#FAFAFA',
  lightGray: '#F5F5F5',
  inputBg: '#F2F2F2',
  border: '#E8E8E8',
  borderLight: '#F0F0F0',
  grey: '#8E8E8E',
  greyLight: '#C8C8C8',
  greyDark: '#666666',
  dark: '#232323',
  darkMid: '#4A4A4A',

  // Semantic
  success: '#46C96B',
  successLight: '#D0F2DA',
  successBg: '#E8FAED',
  danger: '#E74C3C',
  dangerLight: 'rgba(231, 76, 60, 0.10)',
  dangerBg: '#FDEAEA',
  warning: '#F59E0B',
  warningLight: 'rgba(245, 158, 11, 0.10)',
  warningBg: '#FEF3C7',
  info: '#3B82F6',
  infoLight: 'rgba(59, 130, 246, 0.10)',
  infoBg: '#DBEAFE',

  // Backgrounds
  background: '#F8FAF9',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  elevated: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  // Text
  textPrimary: '#1E293B',
  textSecondary: '#64748B',
  textTertiary: '#6B6B6B',
  textMuted: '#8E8E8E',
  textLight: '#ABABAB',
  textWhite: '#FFFFFF',
  textDisabled: '#C8C8C8',

  // Extended
  slate: '#64748B',
  slateLight: '#94A3B8',
  slateSoft: '#F1F5F9',
  sand: '#F0FAF3',
  sandDark: '#D0F2DA',
  cream: '#F9FFF9',

  // Overlay
  overlay: 'rgba(0, 0, 0, 0.4)',
  overlayLight: 'rgba(0, 0, 0, 0.2)',

  // Fallbacks for older references
  backgroundCard: '#FFFFFF',
  backgroundLight: '#FFFFFF',
};

export const darkColors: BaseColors = {
  // Primary
  primary: '#46C96B',
  primaryDark: '#3DAF5D',
  primaryDarker: '#328F4D',
  primaryLight: '#1A3A2A',
  primaryLighter: '#132A1F',
  primaryDim: 'rgba(70, 201, 107, 0.08)',
  primaryBorder: 'rgba(70, 201, 107, 0.15)',
  primaryGlow: 'rgba(70, 201, 107, 0.25)',

  // Neutrals
  white: '#FFFFFF',
  offWhite: '#1E293B',
  lightGray: '#1E293B',
  inputBg: '#1E293B',
  border: '#334155',
  borderLight: '#1E293B',
  grey: '#94A3B8',
  greyLight: '#475569',
  greyDark: '#CBD5E1',
  dark: '#F8FAF9',
  darkMid: '#E2E8F0',

  // Semantic
  success: '#46C96B',
  successLight: '#1A3A2A',
  successBg: '#132A1F',
  danger: '#EF4444',
  dangerLight: 'rgba(239, 68, 68, 0.10)',
  dangerBg: '#450A0A',
  warning: '#F59E0B',
  warningLight: 'rgba(245, 158, 11, 0.10)',
  warningBg: '#451A03',
  info: '#3B82F6',
  infoLight: 'rgba(59, 130, 246, 0.10)',
  infoBg: '#172554',

  // Backgrounds
  background: '#0F172A',
  surface: '#1E293B',
  card: '#1E293B',
  elevated: '#263548',
  surfaceElevated: '#263548',

  // Text
  textPrimary: '#F1F5F9',
  textSecondary: '#94A3B8',
  textTertiary: '#CBD5E1',
  textMuted: '#64748B',
  textLight: '#475569',
  textWhite: '#FFFFFF',
  textDisabled: '#334155',

  // Extended
  slate: '#94A3B8',
  slateLight: '#CBD5E1',
  slateSoft: '#1E293B',
  sand: '#1A3A2A',
  sandDark: '#132A1F',
  cream: '#0F172A',

  // Overlay
  overlay: 'rgba(0, 0, 0, 0.6)',
  overlayLight: 'rgba(0, 0, 0, 0.4)',

  // Fallbacks
  backgroundCard: '#1E293B',
  backgroundLight: '#0F172A',
};

export type ThemeColors = BaseColors;
export const colors = lightColors;



// ============================================
// 📐 SIZES
// ============================================

export const sizes = {
  buttonSm: 40,
  buttonMd: 48,
  buttonLg: 56,
  buttonXl: 64,
  inputSm: 40,
  inputMd: 48,
  inputLg: 56,
  iconXs: 12,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
  iconXl: 32,
  avatarXs: 24,
  avatarSm: 32,
  avatarMd: 40,
  avatarLg: 48,
  avatarXl: 64,
} as const;

// ============================================
// 🎨 GRADIENTS
// ============================================

export const gradients = {
  primary: ['#46C96B', '#32A855'] as const,
  primaryHover: ['#32A855', '#239A47'] as const,
  primaryLight: ['#E8FAED', '#D0F2DA'] as const,
  primarySoft: ['#D0F2DA', '#F0FAF3'] as const,
  card: ['#FFFFFF', '#FAFEFA'] as const,
  dark: ['#232323', '#1A1A1A'] as const,
} as const;

// ============================================
// 📏 SPACING (8pt Grid)
// ============================================

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  xxxxl: 40,
  huge: 48,
  screenBase: 20,
} as const;

// ============================================
// ⭕ BORDER RADIUS
// ============================================

export const radius = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 20,
  xxxl: 24,
  full: 9999,
} as const;

// ============================================
// 🌑 SHADOWS - Premium Green-tinted
// ============================================

export const shadows = {
  none: {},
  xs: { boxShadow: '0 1px 2px rgba(70, 201, 107, 0.04)' },
  sm: { boxShadow: '0 2px 8px rgba(70, 201, 107, 0.08)' },
  md: { boxShadow: '0 4px 12px rgba(70, 201, 107, 0.10), 0 2px 4px rgba(70, 201, 107, 0.06)' },
  lg: { boxShadow: '0 8px 24px rgba(70, 201, 107, 0.12), 0 4px 8px rgba(70, 201, 107, 0.08)' },
  xl: { boxShadow: '0 12px 32px rgba(70, 201, 107, 0.15), 0 6px 12px rgba(70, 201, 107, 0.10)' },
  xxl: { boxShadow: '0 16px 48px rgba(70, 201, 107, 0.18), 0 8px 16px rgba(70, 201, 107, 0.12)' },
  primary: { boxShadow: '0 8px 24px rgba(70, 201, 107, 0.35), 0 4px 8px rgba(70, 201, 107, 0.20)' },
  primaryStrong: { boxShadow: '0 12px 32px rgba(70, 201, 107, 0.45), 0 6px 16px rgba(70, 201, 107, 0.25)' },
  floating: { boxShadow: '0 8px 30px rgba(70, 201, 107, 0.12), 0 2px 8px rgba(0, 0, 0, 0.04)' },
  card: { boxShadow: '0 2px 8px rgba(70, 201, 107, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04)' },
  cardHover: { boxShadow: '0 12px 40px rgba(70, 201, 107, 0.15), 0 4px 12px rgba(0, 0, 0, 0.05)' },
  inner: { boxShadow: 'inset 0 2px 4px rgba(70, 201, 107, 0.06)' },
  focus: { boxShadow: '0 0 0 3px rgba(70, 201, 107, 0.15)' },
  focusRing: { boxShadow: '0 0 0 2px rgba(70, 201, 107, 0.3)' },
} as const;

// ============================================
// 🔤 TYPOGRAPHY
// ============================================

export const typography = {
  display: { fontSize: 40, fontWeight: 800 as const, lineHeight: 48, letterSpacing: -0.8 },
  h1: { fontSize: 32, fontWeight: 800 as const, lineHeight: 40, letterSpacing: -0.6 },
  h2: { fontSize: 24, fontWeight: 700 as const, lineHeight: 32, letterSpacing: -0.4 },
  h3: { fontSize: 20, fontWeight: 700 as const, lineHeight: 28, letterSpacing: -0.3 },
  h4: { fontSize: 18, fontWeight: 600 as const, lineHeight: 26, letterSpacing: -0.2 },
  h5: { fontSize: 16, fontWeight: 600 as const, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontSize: 15, fontWeight: 400 as const, lineHeight: 24 },
  bodyMedium: { fontSize: 15, fontWeight: 500 as const, lineHeight: 24 },
  bodyBold: { fontSize: 15, fontWeight: 600 as const, lineHeight: 24 },
  bodyLarge: { fontSize: 17, fontWeight: 400 as const, lineHeight: 28 },
  bodyLargeBold: { fontSize: 17, fontWeight: 600 as const, lineHeight: 28 },
  label: { fontSize: 14, fontWeight: 500 as const, lineHeight: 20 },
  labelBold: { fontSize: 14, fontWeight: 600 as const, lineHeight: 20 },
  caption: { fontSize: 13, fontWeight: 400 as const, lineHeight: 18 },
  captionMedium: { fontSize: 13, fontWeight: 500 as const, lineHeight: 18 },
  captionBold: { fontSize: 13, fontWeight: 600 as const, lineHeight: 18 },
  micro: { fontSize: 11, fontWeight: 500 as const, lineHeight: 16 },
  microBold: { fontSize: 11, fontWeight: 600 as const, lineHeight: 16 },
  time: { fontSize: 28, fontWeight: 700 as const, lineHeight: 34, letterSpacing: -0.5 },
  price: { fontSize: 24, fontWeight: 800 as const, lineHeight: 30, letterSpacing: -0.3 },
  // Fallbacks for older references
  hero: { fontSize: 32, fontWeight: '800' as const, lineHeight: 40, letterSpacing: -0.5 },
  sectionTitle: { fontSize: 24, fontWeight: '700' as const, lineHeight: 32, letterSpacing: -0.3 },
  cardTitle: { fontSize: 18, fontWeight: '600' as const, lineHeight: 26 },
} as const;

// ============================================
// ⏱️ ANIMATION
// ============================================

export const animation = {
  durations: {
    instant: 0,
    fastest: 0.1,
    fast: 0.15,
    normal: 0.25,
    slow: 0.35,
    slower: 0.5,
    slowest: 0.8,
  },
  springs: {
    button: { type: 'spring' as const, stiffness: 400, damping: 25 },
    card: { type: 'spring' as const, stiffness: 350, damping: 28 },
    modal: { type: 'spring' as const, stiffness: 300, damping: 30 },
    gentle: { type: 'spring' as const, stiffness: 200, damping: 28 },
    snappy: { type: 'spring' as const, stiffness: 500, damping: 30 },
    bouncy: { type: 'spring' as const, stiffness: 600, damping: 15 },
    smooth: { type: 'spring' as const, stiffness: 280, damping: 32 },
  },
  easings: {
    ease: [0.25, 0.1, 0.25, 1] as const,
    easeIn: [0.4, 0, 1, 1] as const,
    easeOut: [0, 0, 0.2, 1] as const,
    easeInOut: [0.4, 0, 0.2, 1] as const,
  },
} as const;

// ============================================
// 🎭 COMPONENT VARIANTS
// ============================================

export const variants = {
  button: {
    sizes: {
      sm: { height: 40, paddingHorizontal: 16, fontSize: 13, iconSize: 14 },
      md: { height: 48, paddingHorizontal: 24, fontSize: 15, iconSize: 18 },
      lg: { height: 56, paddingHorizontal: 32, fontSize: 16, iconSize: 20 },
      xl: { height: 64, paddingHorizontal: 40, fontSize: 17, iconSize: 22 },
    },
  },
  input: {
    sizes: {
      sm: { height: 40, paddingHorizontal: 12, fontSize: 13, iconSize: 14 },
      md: { height: 48, paddingHorizontal: 16, fontSize: 15, iconSize: 18 },
      lg: { height: 56, paddingHorizontal: 20, fontSize: 16, iconSize: 20 },
    },
  },
} as const;

// ============================================
// 🔧 UTILITY OBJECTS
// ============================================

export const easings = {
  ease: [0.25, 0.1, 0.25, 1] as const,
  easeIn: [0.4, 0, 1, 1] as const,
  easeOut: [0, 0, 0.2, 1] as const,
  easeInOut: [0.4, 0, 0.2, 1] as const,
};

// ============================================
// COMPATIBILITY (GLASSMORPHISM & REACT NATIVE PAPER)
// ============================================

export const glassmorphism = {
  light: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  dark: {
    backgroundColor: '#1A2E20',
    borderWidth: 1,
    borderColor: '#32A855',
  }
};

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
