/**
 * RohWinBghit Design System v3.0 — Typography Tokens
 * Fonts: Plus Jakarta Sans (Latin) + Noto Sans Arabic (RTL)
 * Scale extracted from design-system.html <style> block
 */

export const fontFamilies = {
  /** --font: Plus Jakarta Sans */
  primary: 'PlusJakartaSans',
  /** --font-ar: Noto Sans Arabic */
  arabic: 'NotoSansArabic',
  /** --font-mono: JetBrains Mono */
  mono: 'JetBrainsMono',
} as const;

/** Font weight map (string values as required by React Native TextStyle) */
export const fontWeights = {
  light:     '300',
  regular:   '400',
  medium:    '500',
  semiBold:  '600',
  bold:      '700',
  extraBold: '800',
} as const;

/**
 * Full flat type scale — the single source of truth used by all components.
 * Usage: `import { typography } from '../../constants/theme'`
 * Access: `typography.h1`, `typography.body`, `typography.caption`, …
 *
 * Includes every key that existed in the legacy constants/theme.ts so no
 * import in the codebase breaks after the migration.
 */
export const typography = {
  // ── Core scale ────────────────────────────────────────────────
  display:  { fontSize: 40, fontWeight: fontWeights.extraBold, lineHeight: 48, letterSpacing: -0.8 },
  h1:       { fontSize: 32, fontWeight: fontWeights.extraBold, lineHeight: 40, letterSpacing: -0.6 },
  h2:       { fontSize: 26, fontWeight: fontWeights.extraBold, lineHeight: 33, letterSpacing: -0.4 },
  h3:       { fontSize: 22, fontWeight: fontWeights.bold,      lineHeight: 29, letterSpacing: -0.3 },
  h4:       { fontSize: 18, fontWeight: fontWeights.bold,      lineHeight: 25, letterSpacing: -0.2 },
  h5:       { fontSize: 16, fontWeight: fontWeights.semiBold,  lineHeight: 22, letterSpacing: -0.1 },
  bodyLg:   { fontSize: 15, fontWeight: fontWeights.regular,   lineHeight: 24 },
  body:     { fontSize: 14, fontWeight: fontWeights.regular,   lineHeight: 22 },
  bodyMd:   { fontSize: 14, fontWeight: fontWeights.medium,    lineHeight: 22 },
  bodyBold: { fontSize: 14, fontWeight: fontWeights.bold,      lineHeight: 22 },
  label:    { fontSize: 13, fontWeight: fontWeights.semiBold,  lineHeight: 20 },
  caption:  { fontSize: 12, fontWeight: fontWeights.medium,    lineHeight: 18 },
  micro:    { fontSize: 10, fontWeight: fontWeights.bold,      lineHeight: 14, letterSpacing: 0.5 },
  price:    { fontSize: 18, fontWeight: fontWeights.extraBold, lineHeight: 24, letterSpacing: -0.3 },
  time:     { fontSize: 28, fontWeight: fontWeights.extraBold, lineHeight: 34, letterSpacing: -0.5 },

  // ── Legacy aliases (backward compat) ──────────────────────────
  bodyMedium:    { fontSize: 14, fontWeight: fontWeights.medium,   lineHeight: 22 },
  bodyLarge:     { fontSize: 15, fontWeight: fontWeights.regular,  lineHeight: 24 },
  bodyLargeBold: { fontSize: 15, fontWeight: fontWeights.semiBold, lineHeight: 24 },
  labelBold:     { fontSize: 13, fontWeight: fontWeights.semiBold, lineHeight: 20 },
  captionMedium: { fontSize: 13, fontWeight: fontWeights.medium,   lineHeight: 18 },
  captionBold:   { fontSize: 13, fontWeight: fontWeights.semiBold, lineHeight: 18 },
  microBold:     { fontSize: 11, fontWeight: fontWeights.semiBold, lineHeight: 16 },

  // ── Named styles ──────────────────────────────────────────────
  hero:         { fontSize: 32, fontWeight: fontWeights.extraBold, lineHeight: 40, letterSpacing: -0.5 },
  sectionTitle: { fontSize: 24, fontWeight: fontWeights.bold,      lineHeight: 32, letterSpacing: -0.3 },
  cardTitle:    { fontSize: 18, fontWeight: fontWeights.semiBold,  lineHeight: 26 },
} as const;

/** Alias for backwards compat (some files import `typeScale` directly) */
export const typeScale = typography;

export type Typography = typeof typography;
