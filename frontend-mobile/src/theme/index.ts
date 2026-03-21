/**
 * RohWinBghit Design System v3.0 — Theme Index
 * Single import point: import { theme } from '@/theme'
 */

import { colors }     from './colors';
import { spacing }    from './spacing';
import { radius }     from './radius';
import { shadows }    from './shadows';
import { typography } from './typography';

export { colors }     from './colors';
export { spacing }    from './spacing';
export { radius }     from './radius';
export { shadows }    from './shadows';
export { typography } from './typography';
export type { Colors }      from './colors';
export type { Spacing }     from './spacing';
export type { Radius }      from './radius';
export type { Shadows }     from './shadows';
export type { Typography }  from './typography';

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

// ── Unified theme object ─────────────────────────────────────
export const theme = {
  colors,
  spacing,
  radius,
  shadows,
  typography,
  // Helpers
  formatDA,
  formatWilaya,
} as const;

export default theme;
