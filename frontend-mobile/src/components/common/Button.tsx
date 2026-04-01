import React, { useRef } from 'react';
import {
    View,
    Animated,
    ViewStyle,
    TextStyle,
    Pressable,
    Platform,
    StyleSheet,
    ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors as defaultColors, spacing, radius, shadows, gradients, sizes } from '../../constants/theme';
import { useHaptics } from '../../hooks/useHaptics';
import { Typography } from './Typography';
import { useTheme } from '../../context/ThemeContext';


interface ButtonProps {
    title?: string;
    label?: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'glass';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    disabled?: boolean;
    fullWidth?: boolean;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    style?: ViewStyle;
    textStyle?: TextStyle;
    haptic?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
    title,
    label,
    onPress,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    style,
    textStyle,
    haptic = true,
}) => {
    const { colors } = useTheme();
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const { triggerLight, triggerMedium } = useHaptics();


    const handlePressIn = () => {
        if (haptic) triggerLight();
        Animated.spring(scaleAnim, {
            toValue: 0.96,
            useNativeDriver: Platform.OS !== 'web',
            tension: 100,
            friction: 10,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            useNativeDriver: Platform.OS !== 'web',
            tension: 100,
            friction: 10,
        }).start();
    };

    const handlePress = () => {
        if (haptic) triggerMedium();
        onPress();
    };

    const getVariantStyles = () => {
        switch (variant) {
            case 'primary':
                return {
                    container: [styles.primary, shadows.md], // Premium floating glow
                    text: colors.textWhite,
                    loaderColor: colors.textWhite,
                };
            case 'secondary':
                return {
                    container: styles.secondary,
                    text: colors.textPrimary,
                    loaderColor: colors.primary,
                };
            case 'outline':
                return {
                    container: styles.outline,
                    text: colors.textPrimary,
                    loaderColor: colors.primary,
                };
            case 'ghost':
                return {
                    container: styles.ghost,
                    text: colors.textPrimary,
                    loaderColor: colors.primary,
                };
            case 'danger':
                return {
                    container: styles.danger,
                    text: colors.textWhite,
                    loaderColor: colors.textWhite,
                };
            case 'glass':
                // Glassmorphism deprecated for opaque modern design
                return {
                    container: styles.secondary,
                    text: colors.textPrimary,
                    loaderColor: colors.primary,
                };
            default:
                return {
                    container: [styles.primary, shadows.md],
                    text: colors.textWhite,
                    loaderColor: colors.textWhite,
                };

        }
    };

    const getSizeStyles = () => {
        switch (size) {
            case 'sm':
                return {
                    container: styles.sizeSm,
                    textVariant: 'captionBold' as const,
                };
            case 'lg':
                return {
                    container: styles.sizeLg,
                    textVariant: 'bodyBold' as const,
                };
            default:
                return {
                    container: styles.sizeMd,
                    textVariant: 'bodyBold' as const,
                };
        }
    };

    const variantStyles = getVariantStyles();
    const sizeStyles = getSizeStyles();

    const renderContent = () => (
        <View style={styles.content}>
            {loading ? (
                <ActivityIndicator color={variantStyles.loaderColor} />
            ) : (
                <>
                    {leftIcon && <View style={styles.iconLeft}>{leftIcon}</View>}
                    <Typography
                        variant={sizeStyles.textVariant}
                        color={variantStyles.text}
                        style={textStyle}
                    >
                        {title || label}
                    </Typography>
                    {rightIcon && <View style={styles.iconRight}>{rightIcon}</View>}
                </>
            )}
        </View>
    );

    return (
        <Animated.View
            style={[
                { transform: [{ scale: scaleAnim }] },
                styles.base,
                sizeStyles.container,
                fullWidth && { width: '100%' },
                disabled && styles.disabled,
                style,
            ]}
        >
            <Pressable
                onPress={handlePress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={disabled || loading}
                style={({ pressed }) => [
                    styles.pressable,
                    variant !== 'primary' && variantStyles.container,
                    variant === 'secondary' && { backgroundColor: colors.slateSoft },
                    variant === 'outline' && { borderColor: colors.border },
                    variant === 'danger' && { backgroundColor: colors.danger },
                    pressed && variant === 'ghost' && { backgroundColor: colors.slateSoft },
                ]}

            >
                {variant === 'primary' ? (
                    <LinearGradient
                        colors={gradients.primary as [string, string]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[styles.gradient, sizeStyles.container, variantStyles.container]}
                    >
                        {renderContent()}
                    </LinearGradient>
                ) : (
                    renderContent()
                )}
            </Pressable>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    base: {
        borderRadius: radius.full,
    },
    pressable: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radius.full,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
    },
    gradient: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radius.full,
    },
    sizeSm: {
        height: sizes.buttonSm, // 40
        paddingHorizontal: spacing.lg,
    },
    sizeMd: {
        height: sizes.buttonMd, // 52
        paddingHorizontal: spacing.xl,
    },
    sizeLg: {
        height: sizes.buttonLg, // 60
        paddingHorizontal: spacing.xxl,
    },
    primary: {
        // Gradient handles background color
    },
    secondary: {
    },
    outline: {
        backgroundColor: 'transparent',
        borderWidth: 1.5,
    },

    ghost: {
        backgroundColor: 'transparent',
    },
    danger: {
    },

    iconLeft: {
        marginRight: spacing.sm,
    },
    iconRight: {
        marginLeft: spacing.sm,
    },
    disabled: {
        opacity: 0.5,
    },
});

// ============================================
// ICON BUTTON
// ============================================

export interface IconButtonProps {
    icon: React.ElementType<{ size?: number; color?: string;[key: string]: any }>;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    loading?: boolean;
    style?: ViewStyle;
    haptic?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({
    icon: Icon,
    onPress,
    variant = 'ghost',
    size = 'md',
    disabled = false,
    loading = false,
    style,
    haptic = true,
}) => {
    const { colors } = useTheme();
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const { triggerLight, triggerMedium } = useHaptics();


    const handlePressIn = () => {
        if (haptic) triggerLight();
        Animated.spring(scaleAnim, {
            toValue: 0.95,
            useNativeDriver: Platform.OS !== 'web',
            tension: 100,
            friction: 10,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            useNativeDriver: Platform.OS !== 'web',
            tension: 100,
            friction: 10,
        }).start();
    };

    const handlePress = () => {
        if (haptic) triggerMedium();
        onPress();
    };

    const sizeConfig = {
        sm: { size: 32, iconSize: 14 },
        md: { size: 40, iconSize: 18 },
        lg: { size: 48, iconSize: 22 },
    }[size];

    const bgConfig = {
        primary: colors.primary,
        secondary: colors.slateSoft,
        ghost: 'transparent' as const,
    };

    const backgroundColor = bgConfig[variant];
    const iconColor = variant === 'primary' ? colors.white : colors.textPrimary;

    return (
        <Animated.View
            style={[
                { transform: [{ scale: scaleAnim }] },
                {
                    width: sizeConfig.size,
                    height: sizeConfig.size,
                    borderRadius: radius.full,
                    backgroundColor: backgroundColor,
                    justifyContent: 'center',
                    alignItems: 'center',
                    overflow: 'hidden',
                },
                disabled && styles.disabled,
                style,
            ]}
        >
            <Pressable
                onPress={handlePress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={disabled || loading}
                style={[
                    styles.pressable,
                    { width: sizeConfig.size, height: sizeConfig.size, borderRadius: radius.full }
                ]}
            >
                {loading ? (
                    <ActivityIndicator color={iconColor} size="small" />
                ) : (
                    <Icon size={sizeConfig.iconSize} color={iconColor} />
                )}
            </Pressable>
        </Animated.View>
    );
};

