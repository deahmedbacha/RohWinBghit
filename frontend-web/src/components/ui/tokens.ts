/**
 * ═══════════════════════════════════════════════════════════════════════════
 * PREMIUM DESIGN TOKENS - VTC/Covoiturage Premium
 * Adapté du design React Native vers Next.js
 * ═══════════════════════════════════════════════════════════════════════════
 */

// ============================================
// 🎨 COLORS
// ============================================

export const colors = {
    // Primary - Emerald Green
    primary: '#46C96B',
    primaryDark: '#32A855',
    primaryLight: '#D0F2DA',
    primaryLighter: '#E8F8EE',
    primaryDim: 'rgba(70, 201, 107, 0.12)',
    primaryBorder: 'rgba(70, 201, 107, 0.25)',

    // Neutrals
    white: '#FFFFFF',
    offWhite: '#F2F2F2',
    border: '#E8E8E8',
    borderLight: '#F3F4F6',
    grey: '#8E8E8E',
    greyLight: '#C8C8C8',
    lightGray: '#F9FAFB',
    dark: '#232323',
    darkMid: '#4A4A4A',

    // Semantic
    success: '#46C96B',
    successLight: '#D0F2DA',
    danger: '#E74C3C',
    dangerLight: 'rgba(231, 76, 60, 0.10)',
    warning: '#F59E0B',
    warningLight: 'rgba(245, 158, 11, 0.10)',
    info: '#3B82F6',
    infoLight: 'rgba(59, 130, 246, 0.10)',
    infoBg: '#EFF6FF',

    // Backgrounds
    background: '#F9FFF9',
    surface: '#FFFFFF',
    card: '#FFFFFF',
    backgroundCard: '#FFFFFF',
    backgroundLight: '#FFFFFF',

    // Text
    textPrimary: '#1A2E20',
    textSecondary: '#4A4A4A',
    textMuted: '#8E8E8E',
    textWhite: '#FFFFFF',
    textDisabled: '#C8C8C8',

    // Extended
    slate: '#64748B',
    slateLight: '#94A3B8',
    slateSoft: '#F1F5F9',
    sand: '#F0FAF3',
    sandDark: '#D0F2DA',
    cream: '#F9FFF9',
} as const;

// ============================================
// 📐 SIZES
// ============================================

export const sizes = {
    buttonSm: 40,
    buttonMd: 52,
    buttonLg: 60,
} as const;

// ============================================
// 🎨 GRADIENTS
// ============================================

export const gradients = {
    primary: ['#46C96B', '#32A855'] as const,
    primarySoft: ['#D0F2DA', '#F0FAF3'] as const,
    card: ['#FFFFFF', '#F9FFF9'] as const,
    dark: ['#232323', '#1A1A1A'] as const,
} as const;

// ============================================
// 📏 SPACING
// ============================================

export const spacing = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    huge: 48,
    screenBase: 20,
} as const;

// ============================================
// ⭕ BORDER RADIUS
// ============================================

export const radius = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    full: 999,
} as const;

// ============================================
// 🌑 SHADOWS - Green-tinted premium shadows
// ============================================

export const shadows = {
    none: { boxShadow: 'none' },
    xs: { boxShadow: '0px 1px 4px rgba(70, 201, 107, 0.05)' },
    sm: { boxShadow: '0px 2px 8px rgba(70, 201, 107, 0.08)' },
    md: { boxShadow: '0px 4px 16px rgba(70, 201, 107, 0.12)' },
    lg: { boxShadow: '0px 8px 24px rgba(70, 201, 107, 0.16)' },
    xl: { boxShadow: '0px 12px 32px rgba(70, 201, 107, 0.20)' },
    primary: { boxShadow: '0px 10px 20px rgba(70, 201, 107, 0.30)' },
    card: { boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.04)' },
    cardHover: { boxShadow: '0px 16px 32px rgba(70, 201, 107, 0.12)' },
    floating: { boxShadow: '0px 12px 32px rgba(70, 201, 107, 0.20)' },
    inner: { boxShadow: 'inset 0 2px 4px 0 rgba(70, 201, 107, 0.06)' },
} as const;

// ============================================
// 🔤 TYPOGRAPHY
// ============================================

export const typography = {
    hero: { fontSize: 32, fontWeight: 800 as const, lineHeight: 40, letterSpacing: -0.5 },
    h2: { fontSize: 28, fontWeight: 800 as const, lineHeight: 36, letterSpacing: -0.4 },
    h3: { fontSize: 20, fontWeight: 800 as const, lineHeight: 28, letterSpacing: -0.2 },
    time: { fontSize: 32, fontWeight: 800 as const, lineHeight: 40, letterSpacing: -0.5 },
    price: { fontSize: 28, fontWeight: 800 as const, lineHeight: 36, letterSpacing: -0.4 },
    sectionTitle: { fontSize: 24, fontWeight: 700 as const, lineHeight: 32, letterSpacing: -0.3 },
    cardTitle: { fontSize: 18, fontWeight: 600 as const, lineHeight: 26 },
    body: { fontSize: 16, fontWeight: 400 as const, lineHeight: 24 },
    bodyMedium: { fontSize: 16, fontWeight: 500 as const, lineHeight: 24 },
    bodyBold: { fontSize: 16, fontWeight: 700 as const, lineHeight: 24 },
    caption: { fontSize: 13, fontWeight: 400 as const, lineHeight: 18 },
    captionBold: { fontSize: 13, fontWeight: 600 as const, lineHeight: 18 },
    micro: { fontSize: 11, fontWeight: 500 as const, lineHeight: 16 },
} as const;

// ============================================
// ⏱️ ANIMATION
// ============================================

export const animation = {
    durations: {
        instant: 0,
        fast: 0.15,
        normal: 0.25,
        slow: 0.4,
        slower: 0.6,
    },
    easings: {
        easeOut: [0.16, 1, 0.3, 1] as const, // Custom spring-like easing
        easeInOut: [0.65, 0, 0.35, 1] as const,
    },
    springs: {
        button: { type: 'spring' as const, stiffness: 100, damping: 10 },
        card: { type: 'spring' as const, stiffness: 100, damping: 10 },
        gentle: { type: 'spring' as const, stiffness: 200, damping: 28 },
        snappy: { type: 'spring' as const, stiffness: 400, damping: 30 },
        bouncy: { type: 'spring' as const, stiffness: 600, damping: 20 },
    },
} as const;

