/**
 * RohWinBghit Design System v3.0 — Border Radius Tokens
 * Extracted from --r-* CSS variables in design-system.html
 */

export const radius = {
  none: 0,
  xs:   4,
  sm:   8,    // --r-sm
  md:   12,   // --r-md
  lg:   16,   // --r-lg
  xl:   24,   // --r-xl
  xxl:  32,   // --r-2xl
  xxxl: 32,   // alias of xxl for legacy compat
  full: 9999, // --r-full

  // Component-specific
  btn:    { sm: 10, md: 12, lg: 14 },
  card:   18,
  input:  13,
  chip:   9999,
  badge:  9999,
  avatar: 9999,
  modal:  24,
  sheet:  24,
} as const;

export type Radius = typeof radius;
