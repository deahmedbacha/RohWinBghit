/**
 * RohWinBghit Design System v3.0 — Spacing Tokens
 * Based on 4px grid (--sp1 = 4px, --sp2 = 8px, ...)
 */

export const spacing = {
  sp1:  4,   // --sp1
  sp2:  8,   // --sp2
  sp3:  12,  // --sp3
  sp4:  16,  // --sp4
  sp5:  20,  // --sp5
  sp6:  24,  // --sp6
  sp7:  28,  // --sp7
  sp8:  32,  // --sp8
  sp9:  40,  // --sp9
  sp10: 48,  // --sp10

  // Semantic shorthands (map to sp values)
  xxs: 2,
  xs:  4,   // = sp1
  sm:  8,   // = sp2
  md:  12,  // = sp3
  lg:  16,  // = sp4
  xl:  20,  // = sp5
  xxl: 24,  // = sp6
  xxxl:  32, // = sp8
  xxxxl: 40, // = sp9
  huge:  48, // = sp10

  // Semantic layout
  screenBase: 20,
  screenH:    20,
  screenV:    28,
  cardPad:    22,
  sectionGap: 36,
} as const;

export type Spacing = typeof spacing;
