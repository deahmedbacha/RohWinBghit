/**
 * RohWinBghit Design System v3.0 — Shadow Tokens
 * Mapped from --sh1/sh2/sh3 + brand-shadow conventions.
 * Includes semantic aliases AND size-based aliases (xs/sm/md/lg/xl)
 * used throughout the codebase.
 */
import { Platform } from 'react-native';

const sh = (
  elevation: number,
  color: string,
  opacity: number,
  offsetY: number,
  radius: number,
) =>
  Platform.select({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: offsetY },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
    android: { elevation },
  }) ?? {};

// ── Named semantic shadows ────────────────────────────────────
const subtle  = sh(1,  '#000',     0.04, 1,  3);
const medium  = sh(4,  '#000',     0.07, 4,  16);
const strong  = sh(12, '#000',     0.10, 12, 40);
const brand   = sh(6,  '#2E8B4A', 0.25, 4,  14);

export const shadows = {
  none: {},

  // ── Semantic names (DS v3.0) ───────────────────────────────
  subtle,
  medium,
  strong,

  // ── Size aliases (used by most screens) ───────────────────
  xs:   subtle,
  sm:   subtle,
  md:   medium,
  lg:   strong,
  xl:   strong,
  xxl:  strong,

  // ── Brand ─────────────────────────────────────────────────
  primary:       brand,
  primaryStrong: sh(10, '#2E8B4A', 0.30, 8, 20),
  brand,
  brandStrong:   sh(10, '#2E8B4A', 0.30, 8, 20),

  // ── Component shadows ─────────────────────────────────────
  card:      sh(2,  '#000',    0.05, 1, 4),
  cardHover: sh(4,  '#000',    0.07, 4, 16),
  floating:  strong,

  // ── Premium / purple ──────────────────────────────────────
  premium: sh(6, '#7C3AED', 0.20, 4, 12),
} as const;

export type Shadows = typeof shadows;
