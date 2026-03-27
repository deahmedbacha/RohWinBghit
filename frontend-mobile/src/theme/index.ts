/**
 * RohWinBghit Design System — Theme Index
 *
 * ⚠️  SINGLE SOURCE OF TRUTH: constants/theme.ts
 *
 * This file is a compatibility bridge so that any import from either:
 *   import { spacing } from '../theme'
 *   import { spacing } from '../../constants/theme'
 * ...returns the exact same token values.
 *
 * To modify tokens, edit: src/constants/theme.ts
 */

export {
  // Colors
  colors,
  lightColors,
  darkColors,
  // Tokens
  spacing,
  radius,
  shadows,
  typography,
  gradients,
  sizes,
  animation,
  easings,
  variants,
  glassmorphism,
  fontFamilies,
  fontWeights,
  // Theme object (React Native Paper compatible)
  theme,
} from '../constants/theme';

export type { BaseColors, ThemeColors } from '../constants/theme';

// ── Algeria helpers ──────────────────────────────────────────
/** Format price in Algerian Dinar: 1200 → "1 200 DA" */
export const formatDA = (n: number): string =>
  n.toLocaleString('fr-DZ') + ' DA';

/** Format city + wilaya number: ("Alger", 16) → "Alger (16)" */
export const formatWilaya = (city: string, n: number): string =>
  `${city} (${n})`;

/** Bilingual text type */
export type BilingualText = { fr: string; ar: string };
export const t = (text: BilingualText, lang: 'fr' | 'ar'): string =>
  text[lang];

/** Payment method order (DZ-specific) */
export const PAYMENT_ORDER = ['CIB', 'Edahabia', 'Cash', 'PayPal'] as const;
