/**
 * ═══════════════════════════════════════════════════════════════
 * RohWinBghit Design System v3.0 — Color Tokens
 * Extracted exactly from design-system.html CSS variables
 * ═══════════════════════════════════════════════════════════════
 */

// ── Brand / Primary ──────────────────────────────────────────
export const primary      = '#2E8B4A'; // --p
export const primaryDark  = '#1B6B3A'; // --p-d
export const primaryLight = '#D0F2DA'; // --p-l
export const primaryPale  = '#F0FBF4'; // --p-xl

// ── Semantic ──────────────────────────────────────────────────
export const danger  = '#DC2626'; // --danger
export const warning = '#D97706'; // --warn
export const info    = '#1D6FA4'; // --info
export const premium = '#7C3AED'; // --prem

// ── Neutral Scale ─────────────────────────────────────────────
export const n50  = '#FAFAFA';
export const n100 = '#F4F4F5';
export const n200 = '#E4E4E7';
export const n300 = '#D1D1D6';
export const n400 = '#A1A1AA';
export const n500 = '#71717A';
export const n600 = '#52525B';
export const n700 = '#3F3F46';
export const n800 = '#27272A';
export const n900 = '#18181B';
export const white = '#FFFFFF';

// ── Semantic surface shorthands ───────────────────────────────
export const background  = '#F1F2F4'; // body bg in DS
export const surface     = white;
export const textPrimary = n900;
export const textSecondary = n500;
export const textMuted   = n400;
export const border      = n200;

// ── Chip / Badge colors (from .ch-* classes) ─────────────────
export const chipGreenBg     = primaryLight;
export const chipGreenText   = '#145430';
export const chipGreenBorder = 'rgba(46,139,74,0.2)';

export const chipRedBg     = '#FEE2E2';
export const chipRedText   = '#991B1B';
export const chipRedBorder = '#FECACA';

export const chipAmberBg     = '#FEF3C7';
export const chipAmberText   = '#92400E';
export const chipAmberBorder = '#FDE68A';

export const chipBlueBg     = '#DBEAFE';
export const chipBlueText   = '#1E40AF';
export const chipBlueBorder = '#BFDBFE';

export const chipPurpleBg     = '#EDE9FE';
export const chipPurpleText   = '#5B21B6';
export const chipPurpleBorder = '#DDD6FE';

export const chipNeutralBg     = n100;
export const chipNeutralText   = n600;
export const chipNeutralBorder = n200;

// ── Surge / Amber card variant ────────────────────────────────
export const surgeCardBorder = 'rgba(217,119,6,0.2)';
export const surgeCardShadow = 'rgba(217,119,6,0.06)';

// ── Premium card variant ──────────────────────────────────────
export const premiumCardBorder = 'rgba(124,58,237,0.2)';
export const premiumCardShadow = 'rgba(124,58,237,0.06)';

// ── Brand shadow key color ────────────────────────────────────
export const primaryShadow = 'rgba(46,139,74,0.25)';

// ── Dark mode neutrals (for dark theme support) ───────────────
export const darkSurface    = '#1E1E1E';
export const darkBackground = '#121212';
export const darkBorder     = '#2A2A2A';

// ── Unified export ────────────────────────────────────────────
export const colors = {
  // Brand
  primary,
  primaryDark,
  primaryLight,
  primaryPale,
  // Semantic
  danger,
  warning,
  info,
  premium,
  // Neutrals
  n50, n100, n200, n300, n400, n500, n600, n700, n800, n900,
  white,
  // Surfaces
  background,
  surface,
  textPrimary,
  textSecondary,
  textMuted,
  border,
  // Chips
  chipGreenBg, chipGreenText, chipGreenBorder,
  chipRedBg, chipRedText, chipRedBorder,
  chipAmberBg, chipAmberText, chipAmberBorder,
  chipBlueBg, chipBlueText, chipBlueBorder,
  chipPurpleBg, chipPurpleText, chipPurpleBorder,
  chipNeutralBg, chipNeutralText, chipNeutralBorder,
  // Card variants
  surgeCardBorder, surgeCardShadow,
  premiumCardBorder, premiumCardShadow,
  primaryShadow,
  // Dark
  darkSurface, darkBackground, darkBorder,
} as const;

export type Colors = typeof colors;
