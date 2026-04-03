/**
 * ═══════════════════════════════════════════════════════════════════════════
 * constants/theme.ts — Compatibility Re-export Shim
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * ⚠️  NE PAS MODIFIER CE FICHIER DIRECTEMENT
 *
 * Ce fichier est un pont de compatibilité. Il re-exporte tout depuis
 * le dossier src/theme/ qui est la vraie source de vérité.
 *
 * Pour modifier un token :
 *   🎨 Couleurs    → src/theme/colorScales.ts
 *   🔤 Typographie → src/theme/typography.ts
 *   📏 Espacements → src/theme/spacing.ts
 *   ⭕ Radius      → src/theme/radius.ts
 *   🌑 Ombres      → src/theme/shadows.ts
 *   📐 Sizes/Grad  → src/theme/tokens.ts
 *   🎭 Paper Theme → src/theme/paperTheme.ts
 */

export {
  // Colors
  colors,
  lightColors,
  darkColors,

  // Typography
  typography,
  fontFamilies,
  fontWeights,

  // Layout
  spacing,
  radius,
  shadows,

  // Extra tokens
  sizes,
  gradients,
  animation,
  variants,
  easings,
  glassmorphism,

  // React Native Paper theme
  theme,
} from '../theme';

export type { BaseColors, ThemeColors } from '../theme';
