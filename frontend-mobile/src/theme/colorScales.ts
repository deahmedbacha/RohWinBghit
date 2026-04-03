/**
 * RohWinBghit Design System v3.0 — Color Scales
 * BaseColors interface + light/dark variants
 * This is the typed color palette used by all components.
 */

// ============================================
// 🎨 BASE COLORS INTERFACE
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

export type ThemeColors = BaseColors;

// ============================================
// ☀️  LIGHT PALETTE
// ============================================
export const lightColors: BaseColors = {
  primary: '#2E8B4A',
  primaryDark: '#1B6B3A',
  primaryDarker: '#145430',
  primaryLight: '#D0F2DA',
  primaryLighter: '#F0FBF4',
  primaryDim: 'rgba(46,139,74,0.10)',
  primaryBorder: 'rgba(46,139,74,0.20)',
  primaryGlow: 'rgba(46,139,74,0.35)',

  white: '#FFFFFF',
  offWhite: '#FAFAFA',
  lightGray: '#F4F4F5',
  inputBg: '#F4F4F5',
  border: '#E4E4E7',
  borderLight: '#F4F4F5',
  grey: '#A1A1AA',
  greyLight: '#D1D1D6',
  greyDark: '#52525B',
  dark: '#18181B',
  darkMid: '#3F3F46',

  success: '#2E8B4A',
  successLight: '#D0F2DA',
  successBg: '#F0FBF4',
  danger: '#DC2626',
  dangerLight: 'rgba(220,38,38,0.10)',
  dangerBg: '#FEE2E2',
  warning: '#D97706',
  warningLight: 'rgba(217,119,6,0.10)',
  warningBg: '#FEF3C7',
  info: '#1D6FA4',
  infoLight: 'rgba(29,111,164,0.10)',
  infoBg: '#DBEAFE',

  background: '#F1F2F4',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  elevated: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  textPrimary: '#18181B',
  textSecondary: '#71717A',
  textTertiary: '#52525B',
  textMuted: '#A1A1AA',
  textLight: '#D1D1D6',
  textWhite: '#FFFFFF',
  textDisabled: '#D1D1D6',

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

// ============================================
// 🌙 DARK PALETTE
// ============================================
export const darkColors: BaseColors = {
  primary: '#2E8B4A',
  primaryDark: '#1B6B3A',
  primaryDarker: '#145430',
  primaryLight: '#1A3A2A',
  primaryLighter: '#132A1F',
  primaryDim: 'rgba(46,139,74,0.08)',
  primaryBorder: 'rgba(46,139,74,0.15)',
  primaryGlow: 'rgba(46,139,74,0.25)',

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

  background: '#18181B',
  surface: '#27272A',
  card: '#27272A',
  elevated: '#3F3F46',
  surfaceElevated: '#3F3F46',

  textPrimary: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textTertiary: '#E4E4E7',
  textMuted: '#71717A',
  textLight: '#52525B',
  textWhite: '#FFFFFF',
  textDisabled: '#3F3F46',

  slate: '#A1A1AA',
  slateLight: '#E4E4E7',
  slateSoft: '#27272A',
  sand: '#1A3A2A',
  sandDark: '#132A1F',
  cream: '#0F172A',
  overlay: 'rgba(0, 0, 0, 0.6)',
  overlayLight: 'rgba(0, 0, 0, 0.4)',
  backgroundCard: '#1E293B',
  backgroundLight: '#0F172A',
};

/**
 * Default color palette (light mode).
 * Alias of lightColors — used by all components as the active theme.
 */
export const colors: BaseColors = lightColors;
