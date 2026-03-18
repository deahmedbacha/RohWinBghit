/**
 * BlurBox — Cross-Platform Blur Component
 *
 * On iOS:    renders `expo-blur`'s BlurView (native, hardware-accelerated, safe).
 * On Android: renders a plain <View> with a semi-transparent background color.
 *
 * Why? `expo-blur` on Android creates a full Skia surface behind the component.
 * When stacked on top of large images at high intensity, it exhausts GPU memory
 * and causes hard crashes (SIGSEGV / out-of-memory). The fallback View achieves
 * the same visual result via a simple ARGB color — zero GPU cost.
 *
 * Usage (drop-in replacement for BlurView):
 *   <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
 *   <BlurBox intensity={20} tint="dark" fallbackColor="rgba(0,0,0,0.6)" style={...}>
 *     {children}
 *   </BlurBox>
 */

import React from 'react'
import { View, Platform, StyleSheet, ViewStyle } from 'react-native'
import { BlurView, BlurTint } from 'expo-blur'

interface BlurBoxProps {
    /** 0–100, same as BlurView intensity. Ignored on Android. */
    intensity?: number
    /** 'light' | 'dark' | 'default' | etc. — same as BlurView tint. Ignored on Android. */
    tint?: BlurTint
    /** Background color used on Android instead of blur. Defaults are picked by tint. */
    fallbackColor?: string
    style?: ViewStyle | ViewStyle[] | any
    children?: React.ReactNode
}

const DEFAULT_FALLBACK: Record<string, string> = {
    light: 'rgba(255, 255, 255, 0.92)',
    default: 'rgba(255, 255, 255, 0.85)',
    dark: 'rgba(15, 23, 42, 0.80)',
    extraLight: 'rgba(255, 255, 255, 0.97)',
    prominent: 'rgba(240, 240, 240, 0.95)',
    regular: 'rgba(255, 255, 255, 0.85)',
    systemUltraThinMaterial: 'rgba(255, 255, 255, 0.70)',
    systemThinMaterial: 'rgba(255, 255, 255, 0.80)',
    systemMaterial: 'rgba(255, 255, 255, 0.90)',
    systemThickMaterial: 'rgba(255, 255, 255, 0.95)',
    systemChromeMaterial: 'rgba(240, 240, 240, 0.95)',
    systemUltraThinMaterialDark: 'rgba(15, 23, 42, 0.65)',
    systemThinMaterialDark: 'rgba(15, 23, 42, 0.75)',
    systemMaterialDark: 'rgba(15, 23, 42, 0.85)',
    systemThickMaterialDark: 'rgba(15, 23, 42, 0.90)',
    systemChromeMaterialDark: 'rgba(15, 23, 42, 0.95)',
}

const BlurBox: React.FC<BlurBoxProps> = ({
    intensity = 80,
    tint = 'light',
    fallbackColor,
    style,
    children,
}) => {
    // iOS: use real BlurView
    if (Platform.OS === 'ios') {
        return (
            <BlurView intensity={intensity} tint={tint} style={style}>
                {children}
            </BlurView>
        )
    }

    // Android / Web: use a solid semi-transparent color — no GPU blur
    const bgColor = fallbackColor ?? DEFAULT_FALLBACK[tint] ?? 'rgba(255,255,255,0.92)'
    return (
        <View style={[style, { backgroundColor: bgColor }]}>
            {children}
        </View>
    )
}

export default BlurBox
