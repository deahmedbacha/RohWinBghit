/**
 * RohWinBghit Design System v3.0 — Shadow Tokens
 * Mapped from --sh1/sh2/sh3 + brand-shadow conventions
 * Note: React Native uses elevation + shadowColor/offset/opacity/radius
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

export const shadows = {
  /** --sh1: 0 1px 3px rgba(0,0,0,.04), 0 1px 6px rgba(0,0,0,.03) */
  subtle: sh(1, '#000', 0.04, 1, 3),

  /** --sh2: 0 4px 16px rgba(0,0,0,.07), 0 2px 6px rgba(0,0,0,.04) */
  medium: sh(4, '#000', 0.07, 4, 16),

  /** --sh3: 0 12px 40px rgba(0,0,0,.10), 0 4px 12px rgba(0,0,0,.05) */
  strong: sh(12, '#000', 0.10, 12, 40),

  /** Brand green shadow for primary buttons */
  brand: sh(6, '#2E8B4A', 0.25, 4, 14),
  brandStrong: sh(10, '#2E8B4A', 0.30, 8, 20),

  /** Card resting state */
  card: sh(2, '#000', 0.05, 1, 4),

  /** Premium / purple tint */
  premium: sh(6, '#7C3AED', 0.20, 4, 12),

  none: {},
} as const;

export type Shadows = typeof shadows;
