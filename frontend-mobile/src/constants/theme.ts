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
  // ── Primary — DS v3.0 brand green ─────────────────────────
  primary: '#2E8B4A',        // --p
  primaryDark: '#1B6B3A',   // --p-d
  primaryDarker: '#145430',
  primaryLight: '#D0F2DA',   // --p-l
  primaryLighter: '#F0FBF4', // --p-xl
  primaryDim: 'rgba(46,139,74,0.10)',
  primaryBorder: 'rgba(46,139,74,0.20)',
  primaryGlow: 'rgba(46,139,74,0.35)',

  // ── Neutrals (n50→n900) ───────────────────────────────────
  white: '#FFFFFF',
  offWhite: '#FAFAFA',       // --n50
  lightGray: '#F4F4F5',      // --n100
  inputBg: '#F4F4F5',
  border: '#E4E4E7',         // --n200
  borderLight: '#F4F4F5',
  grey: '#A1A1AA',           // --n400
  greyLight: '#D1D1D6',      // --n300
  greyDark: '#52525B',       // --n600
  dark: '#18181B',           // --n900
  darkMid: '#3F3F46',        // --n700

  // ── Semantic ──────────────────────────────────────────────
  success: '#2E8B4A',
  successLight: '#D0F2DA',
  successBg: '#F0FBF4',
  danger: '#DC2626',         // --danger
  dangerLight: 'rgba(220,38,38,0.10)',
  dangerBg: '#FEE2E2',
  warning: '#D97706',        // --warn
  warningLight: 'rgba(217,119,6,0.10)',
  warningBg: '#FEF3C7',
  info: '#1D6FA4',           // --info
  infoLight: 'rgba(29,111,164,0.10)',
  infoBg: '#DBEAFE',

  // ── Surfaces ──────────────────────────────────────────────
  background: '#F1F2F4',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  elevated: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  // ── Text ──────────────────────────────────────────────────
  textPrimary: '#18181B',    // --n900
  textSecondary: '#71717A',  // --n500
  textTertiary: '#52525B',   // --n600
  textMuted: '#A1A1AA',      // --n400
  textLight: '#D1D1D6',      // --n300
  textWhite: '#FFFFFF',
  textDisabled: '#D1D1D6',

  // ── Extended ──────────────────────────────────────────────
  slate: '#71717A',
  slateLight: '#A1A1AA',
  slateSoft: '#F4F4F5',
  sand: '#F0FBF4',
  sandDark: '#D0F2DA',
  cream: '#F0FBF4',
  overlay: 'rgba(0,0,0,0.4)',
  overlayLight: 'rgba(0,0,0,0.2)',
  backgroundCard: '#FFFFFF',
  backgroundLight: '#FFFFFF',
};

export const darkColors: BaseColors = {
  // ── Primary ───────────────────────────────────────────────
  primary: '#2E8B4A',
  primaryDark: '#1B6B3A',
  primaryDarker: '#145430',
  primaryLight: '#1A3A2A',
  primaryLighter: '#132A1F',
  primaryDim: 'rgba(46,139,74,0.08)',
  primaryBorder: 'rgba(46,139,74,0.15)',
  primaryGlow: 'rgba(46,139,74,0.25)',

  // ── Neutrals (inverted) ───────────────────────────────────
  white: '#FFFFFF',
  offWhite: '#1E1E1E',
  lightGray: '#27272A',
  inputBg: '#27272A',
  border: '#3F3F46',
  borderLight: '#27272A',
  grey: '#A1A1AA',
  greyLight: '#52525B',
  greyDark: '#E4E4E7',
  dark: '#F4F4F5',
  darkMid: '#E4E4E7',

  // ── Semantic ──────────────────────────────────────────────
  success: '#2E8B4A',
  successLight: '#1A3A2A',
  successBg: '#132A1F',
  danger: '#DC2626',
  dangerLight: 'rgba(220,38,38,0.10)',
  dangerBg: '#450A0A',
  warning: '#D97706',
  warningLight: 'rgba(217,119,6,0.10)',
  warningBg: '#451A03',
  info: '#1D6FA4',
  infoLight: 'rgba(29,111,164,0.10)',
  infoBg: '#172554',

  // ── Surfaces ──────────────────────────────────────────────
  background: '#18181B',
  surface: '#27272A',
  card: '#27272A',
  elevated: '#3F3F46',
  surfaceElevated: '#3F3F46',

  // ── Text ──────────────────────────────────────────────────
  textPrimary: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textTertiary: '#E4E4E7',
  textMuted: '#71717A',
  textLight: '#52525B',
  textWhite: '#FFFFFF',
  textDisabled: '#3F3F46',

  // ── Extended ──────────────────────────────────────────────
  slate: '#A1A1AA',
  slateLight: '#E4E4E7',
  slateSoft: '#27272A',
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
  primary: ['#2E8B4A', '#1B6B3A'] as const,   // DS --p, --p-d
  primaryHover: ['#1B6B3A', '#145430'] as const,
  primaryLight: ['#F0FBF4', '#D0F2DA'] as const,
  primarySoft: ['#D0F2DA', '#F0FBF4'] as const,
  card: ['#FFFFFF', '#FAFAFA'] as const,
  dark: ['#18181B', '#27272A'] as const,
} as const;

// ============================================
// 📏 SPACING (4px Grid - DS v3.0)
// ============================================

export const spacing = {
  // DS v3.0 Tokens
  sp1: 4,
  sp2: 8,
  sp3: 12,
  sp4: 16,
  sp5: 20,
  sp6: 24,
  sp7: 28,
  sp8: 32,
  sp9: 40,
  sp10: 48,
  
  // Legacy mappings retaining DS grid values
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

  // Layout Tokens
  screenH: 20,
  screenV: 28,
  cardPad: 22,
  sectionGap: 36,
} as const;

// ============================================
// ⭕ BORDER RADIUS (DS v3.0)
// ============================================

export const radius = {
  // Base DS values
  none: 0,
  xs: 4,
  sm: 8,    // DS --r-sm
  md: 12,   // DS --r-md
  lg: 16,   // DS --r-lg
  xl: 24,   // DS --r-xl
  xxl: 32,  // DS --r-2xl
  xxxl: 32,
  full: 9999, // DS --r-full

  // Component Tokens
  btn: { sm: 10, md: 12, lg: 14 },
  card: 18,
  input: 13,
  chip: 9999,
  badge: 9999,
  avatar: 9999,
  modal: 24,
  sheet: 24,
} as const;

// ============================================
// 🌑 SHADOWS - DS v3.0 React Native Equivalent
// ============================================

const sh = (elevation: number, opacity: number, offsetY: number, radius: number) =>
  Platform.select({
    ios: { shadowColor: '#000', shadowOffset: { width: 0, height: offsetY }, shadowOpacity: opacity, shadowRadius: radius },
    android: { elevation },
  }) ?? {};

const brandSh = (elevation: number, opacity: number, offsetY: number, radius: number) =>
  Platform.select({
    ios: { shadowColor: '#2E8B4A', shadowOffset: { width: 0, height: offsetY }, shadowOpacity: opacity, shadowRadius: radius },
    android: { elevation },
  }) ?? {};

export const shadows = {
  none: {},
  // Mapping current shadow keys to DS exact equivalents
  xs: sh(1, 0.04, 1, 3),      // subtle
  sm: sh(4, 0.07, 4, 16),     // medium
  md: sh(12, 0.10, 12, 40),   // strong
  lg: sh(12, 0.10, 12, 40),
  xl: sh(12, 0.10, 12, 40),
  xxl: sh(12, 0.10, 12, 40),
  
  // DS Shadows explicitly named
  subtle: sh(1, 0.04, 1, 3),
  medium: sh(4, 0.07, 4, 16),
  strong: sh(12, 0.10, 12, 40),

  primary: brandSh(6, 0.25, 4, 14),
  primaryStrong: brandSh(10, 0.30, 8, 20),
  brand: brandSh(6, 0.25, 4, 14),
  brandStrong: brandSh(10, 0.30, 8, 20),

  floating: sh(12, 0.10, 12, 40),
  card: sh(2, 0.05, 1, 4),
  cardHover: sh(4, 0.07, 4, 16),
  
  premium: Platform.select({
    ios: { shadowColor: '#7C3AED', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.20, shadowRadius: 12 },
    android: { elevation: 6 },
  }) ?? {},
  
  inner: { boxShadow: 'inset 0 2px 4px rgba(46, 139, 74, 0.06)' },
  focus: { boxShadow: '0 0 0 3px rgba(46, 139, 74, 0.15)' },
  focusRing: { boxShadow: '0 0 0 2px rgba(46, 139, 74, 0.3)' },
} as const;

// ============================================
// 🔤 TYPOGRAPHY (DS v3.0)
// ============================================

export const fontFamilies = {
  primary: 'PlusJakartaSans',
  arabic: 'NotoSansArabic',
  mono: 'JetBrainsMono',
} as const;

export const fontWeights = {
  light: '300',
  regular: '400',
  medium: '500',
  semiBold: '600',
  bold: '700',
  extraBold: '800',
} as const;

export const typography = {
  // DS v3.0 Tokens
  display: { fontSize: 40, fontWeight: 800 as const, lineHeight: 48, letterSpacing: -0.8 },
  h1: { fontSize: 32, fontWeight: 800 as const, lineHeight: 40, letterSpacing: -0.6 },
  h2: { fontSize: 26, fontWeight: 800 as const, lineHeight: 33, letterSpacing: -0.4 },
  h3: { fontSize: 22, fontWeight: 700 as const, lineHeight: 29, letterSpacing: -0.3 },
  h4: { fontSize: 18, fontWeight: 700 as const, lineHeight: 25, letterSpacing: -0.2 },
  h5: { fontSize: 16, fontWeight: 600 as const, lineHeight: 22, letterSpacing: -0.1 },
  bodyLg: { fontSize: 15, fontWeight: 400 as const, lineHeight: 24 },
  body: { fontSize: 14, fontWeight: 400 as const, lineHeight: 22 },
  bodyMd: { fontSize: 14, fontWeight: 500 as const, lineHeight: 22 },
  bodyBold: { fontSize: 14, fontWeight: 700 as const, lineHeight: 22 },
  label: { fontSize: 13, fontWeight: 600 as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: 500 as const, lineHeight: 18 },
  micro: { fontSize: 10, fontWeight: 700 as const, lineHeight: 14, letterSpacing: 0.5 },
  price: { fontSize: 18, fontWeight: 800 as const, lineHeight: 24, letterSpacing: -0.3 },
  time: { fontSize: 28, fontWeight: 800 as const, lineHeight: 34, letterSpacing: -0.5 },

  // Legacy mappings for backwards compatibility
  bodyMedium: { fontSize: 14, fontWeight: 500 as const, lineHeight: 22 },
  bodyLarge: { fontSize: 15, fontWeight: 400 as const, lineHeight: 24 },
  bodyLargeBold: { fontSize: 15, fontWeight: 600 as const, lineHeight: 24 },
  labelBold: { fontSize: 13, fontWeight: 600 as const, lineHeight: 20 },
  captionMedium: { fontSize: 13, fontWeight: 500 as const, lineHeight: 18 },
  captionBold: { fontSize: 13, fontWeight: 600 as const, lineHeight: 18 },
  microBold: { fontSize: 11, fontWeight: 600 as const, lineHeight: 16 },
  
  hero: { fontSize: 32, fontWeight: 800 as const, lineHeight: 40, letterSpacing: -0.5 },
  sectionTitle: { fontSize: 24, fontWeight: 700 as const, lineHeight: 32, letterSpacing: -0.3 },
  cardTitle: { fontSize: 18, fontWeight: 600 as const, lineHeight: 26 },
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
