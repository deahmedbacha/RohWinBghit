---
name: Emerald Zenith
colors:
  surface: '#101413'
  surface-dim: '#101413'
  surface-bright: '#363a39'
  surface-container-lowest: '#0b0f0e'
  surface-container-low: '#181c1b'
  surface-container: '#1c201f'
  surface-container-high: '#272b2a'
  surface-container-highest: '#313635'
  on-surface: '#e0e3e1'
  on-surface-variant: '#bfc9bf'
  inverse-surface: '#e0e3e1'
  inverse-on-surface: '#2d3130'
  outline: '#89938a'
  outline-variant: '#404941'
  surface-tint: '#8cd7a5'
  primary: '#8cd7a5'
  on-primary: '#00391e'
  primary-container: '#0f5f38'
  on-primary-container: '#8dd7a5'
  inverse-primary: '#206b43'
  secondary: '#e9c349'
  on-secondary: '#3c2f00'
  secondary-container: '#af8d11'
  on-secondary-container: '#342800'
  tertiary: '#5adf85'
  on-tertiary: '#003918'
  tertiary-container: '#00602e'
  on-tertiary-container: '#5adf85'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#a8f3c0'
  primary-fixed-dim: '#8cd7a5'
  on-primary-fixed: '#00210f'
  on-primary-fixed-variant: '#00522e'
  secondary-fixed: '#ffe088'
  secondary-fixed-dim: '#e9c349'
  on-secondary-fixed: '#241a00'
  on-secondary-fixed-variant: '#574500'
  tertiary-fixed: '#78fc9f'
  tertiary-fixed-dim: '#5adf85'
  on-tertiary-fixed: '#00210c'
  on-tertiary-fixed-variant: '#005226'
  background: '#101413'
  on-background: '#e0e3e1'
  surface-variant: '#313635'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Manrope
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Manrope
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-margin-desktop: 80px
  container-margin-mobile: 20px
  gutter: 24px
  section-gap: 64px
---

## Brand & Style

The visual identity of the design system is anchored in "Premium Algerian Hospitality." It targets a discerning audience that values safety, reliability, and cultural pride. The aesthetic is a sophisticated blend of **Glassmorphism** and **Corporate Modernity**, creating a "Unicorn Startup" feel that rivals global leaders like Apple or Uber.

The UI evokes a sense of cinematic depth, utilizing volumetric lighting and soft glows to mirror the golden hour of the Maghreb. Every interaction should feel intentional and high-end, utilizing translucent layers to maintain a connection with the rich, dark-green backgrounds. This creates a focused, immersive experience that feels both futuristic and deeply rooted in heritage.

## Colors

The palette is dominated by **Deep Emerald Green**, representing the lush landscapes of Northern Algeria and the Tlemcen region. 

*   **Primary (Deep Emerald):** Used for core brand identity and deep background foundations.
*   **Secondary (Sunset Gold):** Inspired by the Saharan horizon and artisanal brasswork; used sparingly for high-priority call-to-actions, status highlights, and premium accents.
*   **Tertiary (Vibrant Mint):** A luminous green used for interactive states, success icons, and glowing effects.
*   **Background:** A luxury dark green gradient that provides a canvas for glassmorphic elements. 
*   **Glass Layers:** White or Emerald with 10–20% opacity and a 20px background blur to create depth without clutter.

## Typography

The typographic hierarchy balances modern tech-forwardness with readability.

*   **Headlines:** **Plus Jakarta Sans** provides a geometric yet friendly personality. Large displays use extra-bold weights with tight tracking for a high-impact, editorial feel.
*   **Body:** **Manrope** is chosen for its exceptional legibility and modern proportions, ensuring that ride details and driver information are easily scannable.
*   **Labels/Technical:** **JetBrains Mono** is used for utilitarian data (plate numbers, distances, timestamps) to provide a precise, "instrument-cluster" aesthetic.

## Layout & Spacing

The design system utilizes a **Fluid Grid** model with generous margins to maintain a premium, airy feel.

*   **Desktop:** 12-column grid with 80px side margins. Elements are grouped in wide-span containers to emphasize photography and cinematic backgrounds.
*   **Mobile:** 4-column grid with 20px side margins. Vertical spacing is increased to allow the background gradient and glass textures to "breathe."
*   **Rhythm:** A strict 8px baseline grid ensures alignment across all components. Content should be grouped logically with clear hierarchical separation using whitespace rather than dividers.

## Elevation & Depth

Hierarchy is established through **Volumetric Layers** rather than standard shadows.

1.  **Floor:** The rich emerald gradient background.
2.  **Level 1 (Surface):** Translucent glass containers with a 1px inner border (white at 15% opacity) to catch "light" and define edges.
3.  **Level 2 (Active):** High-blur glowing shadows in tertiary green or secondary gold, making active cards appear as if they are emitting light onto the surface below.
4.  **Level 3 (Overlays):** Modal sheets and pop-ups use a higher opacity glass (40%) and a darker backdrop blur to focus user attention.

## Shapes

The shape language is "Squircle-inspired," avoiding harsh corners to maintain a friendly and modern startup vibe. 

*   **Standard Components:** 0.5rem (8px) radius for buttons and inputs.
*   **Cards & Containers:** 1rem (16px) to 1.5rem (24px) radius to create a soft, high-end furniture feel.
*   **Iconography:** Icons should be thick-stroked (2pt) with rounded caps and joins, mirroring the curvature of the UI elements.

## Components

*   **Primary Buttons:** Large, pill-shaped with a vibrant green-to-mint gradient. Text is bold white with a subtle drop shadow for legibility.
*   **Glass Cards:** The signature component. These feature a 20px backdrop blur, a light-catching top border, and subtle internal padding (24px).
*   **Input Fields:** Ghost-style inputs with a thin bottom border and semi-transparent backgrounds. On focus, the bottom border glows with the secondary gold color.
*   **Chips/Tags:** Used for "Verified Driver" or "Comfort Class." These use a solid secondary gold background with dark text to stand out against the green theme.
*   **Ride Progress Line:** A glowing neon-green path with pulse animations at the "current location" node, suggesting motion and real-time precision.
*   **Cultural Accents:** Subtle, low-opacity geometric patterns (Zellij) may be used as background masks within glass cards to ground the "Unicorn" tech in Algerian heritage.