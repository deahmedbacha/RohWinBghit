/**
 * RohWinBghit Design System v3.0 — Theme Index
 *
 * ✅ SINGLE SOURCE OF TRUTH: src/theme/
 *
 * This barrel re-exports every token from the modular files.
 * All imports should use either:
 *   import { spacing } from '../theme'          // from within src/
 *   import { spacing } from '../../constants/theme' // legacy (still works)
 *
 * The legacy constants/theme.ts now re-exports from here.
 */

// ── Colors ────────────────────────────────────────────────────
export {
  colors,
  lightColors,
  darkColors,
} from './colorScales';
export type { BaseColors, ThemeColors } from './colorScales';

// ── Typography ────────────────────────────────────────────────
export {
  fontFamilies,
  fontWeights,
  typography,
  typeScale,
} from './typography';
export type { Typography } from './typography';

// ── Layout tokens ─────────────────────────────────────────────
export { spacing }   from './spacing';
export type { Spacing } from './spacing';

export { radius }    from './radius';
export type { Radius } from './radius';

export { shadows }   from './shadows';
export type { Shadows } from './shadows';

// ── Extra tokens ──────────────────────────────────────────────
export {
  sizes,
  gradients,
  animation,
  variants,
  easings,
  glassmorphism,
} from './tokens';

// ── React Native Paper theme ──────────────────────────────────
export { theme } from './paperTheme';

// ── Algeria helpers ───────────────────────────────────────────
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
