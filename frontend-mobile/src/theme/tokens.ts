/**
 * RohWinBghit Design System v3.0 — Extra Tokens
 * sizes · gradients · animation · variants · easings
 */

// ============================================
// 📐 SIZES (icon / button / avatar)
// ============================================
export const sizes = {
  buttonSm: 40,
  buttonMd: 48,
  buttonLg: 56,
  buttonXl: 64,
  inputSm:  40,
  inputMd:  48,
  inputLg:  56,
  iconXs:   12,
  iconSm:   16,
  iconMd:   20,
  iconLg:   24,
  iconXl:   32,
  avatarXs: 24,
  avatarSm: 32,
  avatarMd: 40,
  avatarLg: 48,
  avatarXl: 64,
} as const;

// ============================================
// 🎨 GRADIENTS
// ============================================
export const gradients = {
  primary:      ['#2E8B4A', '#1B6B3A'] as const,
  primaryHover: ['#1B6B3A', '#145430'] as const,
  primaryLight: ['#F0FBF4', '#D0F2DA'] as const,
  primarySoft:  ['#D0F2DA', '#F0FBF4'] as const,
  card:         ['#FFFFFF', '#FAFAFA'] as const,
  dark:         ['#18181B', '#27272A'] as const,
} as const;

// ============================================
// ⏱️ ANIMATION
// ============================================
export const animation = {
  durations: {
    instant: 0,
    fastest: 0.1,
    fast:    0.15,
    normal:  0.25,
    slow:    0.35,
    slower:  0.5,
    slowest: 0.8,
  },
  springs: {
    button: { type: 'spring' as const, stiffness: 400, damping: 25 },
    card:   { type: 'spring' as const, stiffness: 350, damping: 28 },
    modal:  { type: 'spring' as const, stiffness: 300, damping: 30 },
    gentle: { type: 'spring' as const, stiffness: 200, damping: 28 },
    snappy: { type: 'spring' as const, stiffness: 500, damping: 30 },
    bouncy: { type: 'spring' as const, stiffness: 600, damping: 15 },
    smooth: { type: 'spring' as const, stiffness: 280, damping: 32 },
  },
  easings: {
    ease:      [0.25, 0.1, 0.25, 1] as const,
    easeIn:    [0.4, 0, 1, 1] as const,
    easeOut:   [0, 0, 0.2, 1] as const,
    easeInOut: [0.4, 0, 0.2, 1] as const,
  },
} as const;

// ============================================
// 🎭 COMPONENT VARIANTS
// ============================================
export const variants = {
  button: {
    sizes: {
      sm: { height: 40, paddingHorizontal: 16, fontSize: 13, iconSize: 14 },
      md: { height: 48, paddingHorizontal: 24, fontSize: 15, iconSize: 18 },
      lg: { height: 56, paddingHorizontal: 32, fontSize: 16, iconSize: 20 },
      xl: { height: 64, paddingHorizontal: 40, fontSize: 17, iconSize: 22 },
    },
  },
  input: {
    sizes: {
      sm: { height: 40, paddingHorizontal: 12, fontSize: 13, iconSize: 14 },
      md: { height: 48, paddingHorizontal: 16, fontSize: 15, iconSize: 18 },
      lg: { height: 56, paddingHorizontal: 20, fontSize: 16, iconSize: 20 },
    },
  },
} as const;

// ============================================
// 🔧 EASINGS (top-level alias)
// ============================================
export const easings = animation.easings;

// ============================================
// 🔮 GLASSMORPHISM
// ============================================
export const glassmorphism = {
  light: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  dark: {
    backgroundColor: '#1A2E20',
    borderWidth: 1,
    borderColor: '#32A855',
  },
} as const;
