/**
 * RohWinBghit Design System v3.0 — Typography Tokens
 * Fonts: Plus Jakarta Sans (Latin) + Noto Sans Arabic (RTL)
 * Scale extracted from design-system.html <style> block
 *
 * Install fonts via expo-font (see usage below):
 *   npx expo install expo-font
 */

export const fontFamilies = {
  /** --font: Plus Jakarta Sans */
  primary: 'PlusJakartaSans',
  /** --font-ar: Noto Sans Arabic */
  arabic: 'NotoSansArabic',
  /** --font-mono: JetBrains Mono */
  mono: 'JetBrainsMono',
} as const;

/** Font weight map (numeric) */
export const fontWeights = {
  light:     '300',
  regular:   '400',
  medium:    '500',
  semiBold:  '600',
  bold:      '700',
  extraBold: '800',
} as const;

/**
 * Type scale extracted from DS panel "Tokens → Typography"
 * All sizes in dp / px (same on RN)
 */
export const typeScale = {
  /** H1 — 32px/800 */
  h1: { fontSize: 32, fontWeight: fontWeights.extraBold, lineHeight: 40, letterSpacing: -0.6 },
  /** H2 — 26px/800 */
  h2: { fontSize: 26, fontWeight: fontWeights.extraBold, lineHeight: 33, letterSpacing: -0.4 },
  /** H3 — 22px/700 */
  h3: { fontSize: 22, fontWeight: fontWeights.bold, lineHeight: 29, letterSpacing: -0.3 },
  /** H4 — 18px/700 */
  h4: { fontSize: 18, fontWeight: fontWeights.bold, lineHeight: 25, letterSpacing: -0.2 },
  /** H5 — 16px/600 */
  h5: { fontSize: 16, fontWeight: fontWeights.semiBold, lineHeight: 22, letterSpacing: -0.1 },
  /** Body Large — 15px/400 */
  bodyLg: { fontSize: 15, fontWeight: fontWeights.regular, lineHeight: 24 },
  /** Body — 14px/400 */
  body: { fontSize: 14, fontWeight: fontWeights.regular, lineHeight: 22 },
  /** Body Medium — 14px/500 */
  bodyMd: { fontSize: 14, fontWeight: fontWeights.medium, lineHeight: 22 },
  /** Body Bold — 14px/700 */
  bodyBold: { fontSize: 14, fontWeight: fontWeights.bold, lineHeight: 22 },
  /** Label — 13px/600 */
  label: { fontSize: 13, fontWeight: fontWeights.semiBold, lineHeight: 20 },
  /** Caption — 12px/500 */
  caption: { fontSize: 12, fontWeight: fontWeights.medium, lineHeight: 18 },
  /** Micro / Badge — 10px/700 */
  micro: { fontSize: 10, fontWeight: fontWeights.bold, lineHeight: 14, letterSpacing: 0.5 },
  /** Price display — 18px/800 */
  price: { fontSize: 18, fontWeight: fontWeights.extraBold, lineHeight: 24, letterSpacing: -0.3 },
  /** Time display — 28px/800 */
  time: { fontSize: 28, fontWeight: fontWeights.extraBold, lineHeight: 34, letterSpacing: -0.5 },
} as const;

export const typography = {
  fontFamilies,
  fontWeights,
  typeScale,
} as const;

export type Typography = typeof typography;
