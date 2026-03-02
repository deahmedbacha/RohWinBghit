import React, { useRef } from 'react';
import {
    TouchableOpacity,
    Text,
    StyleSheet,
    ActivityIndicator,
    View,
    Animated,
    ViewStyle,
    TextStyle,
    Pressable,
    Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, shadows, typography, glassmorphism, gradients } from '../../constants/theme';
import * as Haptics from 'expo-haptics';

interface ButtonProps {
    title: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'glass';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    disabled?: boolean;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    style?: ViewStyle;
    textStyle?: TextStyle;
    haptic?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
    title,
    onPress,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    leftIcon,
    rightIcon,
    style,
    textStyle,
    haptic = true,
}) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
        if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
        if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
    };

    const getVariantStyles = () => {
        switch (variant) {
            case 'primary':
                return {
                    container: [styles.primary, shadows.primary],
                    text: styles.textWhite,
                    loaderColor: colors.textWhite,
                };
            case 'secondary':
                return {
                    container: styles.secondary,
                    text: styles.textPrimary,
                    loaderColor: colors.primary,
                };
            case 'outline':
                return {
                    container: styles.outline,
                    text: styles.textPrimary,
                    loaderColor: colors.primary,
                };
            case 'ghost':
                return {
                    container: styles.ghost,
                    text: styles.textPrimary,
                    loaderColor: colors.primary,
                };
            case 'danger':
                return {
                    container: styles.danger,
                    text: styles.textWhite,
                    loaderColor: colors.textWhite,
                };
            case 'glass':
                return {
                    container: styles.glass,
                    text: styles.textPrimary,
                    loaderColor: colors.primary,
                };
            default:
                return {
                    container: styles.primary,
                    text: styles.textWhite,
                    loaderColor: colors.textWhite,
                };
        }
    };

    const getSizeStyles = () => {
        switch (size) {
            case 'sm':
                return {
                    container: styles.sizeSm,
                    text: typography.captionBold,
                };
            case 'lg':
                return {
                    container: styles.sizeLg,
                    text: typography.bodyMedium,
                };
            default:
                return {
                    container: styles.sizeMd,
                    text: typography.bodyMedium,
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
                    <Text style={[sizeStyles.text, variantStyles.text, textStyle]}>
                        {title}
                    </Text>
                    {rightIcon && <View style={styles.iconRight}>{rightIcon}</View>}
                </>
            )}
        </View>
    );

    const ButtonTarget = disabled || loading ? View : Pressable;

    return (
        <Animated.View
            style={[
                { transform: [{ scale: scaleAnim }] },
                styles.base,
                sizeStyles.container,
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
                    pressed && variant === 'ghost' && { backgroundColor: 'rgba(0,0,0,0.05)' },
                ]}
            >
                {variant === 'primary' ? (
                    <LinearGradient
                        colors={gradients.primary as [string, string]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[styles.gradient, sizeStyles.container]}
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
        overflow: 'hidden',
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
        height: 40,
        paddingHorizontal: spacing.lg,
    },
    sizeMd: {
        height: 52,
        paddingHorizontal: spacing.xl,
    },
    sizeLg: {
        height: 60,
        paddingHorizontal: spacing.xxl,
    },
    primary: {
        // Gradient handles background
    },
    secondary: {
        backgroundColor: '#F1F5F9',
    },
    outline: {
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    ghost: {
        backgroundColor: 'transparent',
    },
    danger: {
        backgroundColor: colors.danger,
    },
    glass: {
        ...glassmorphism.light,
        borderWidth: 1.5,
    },
    textWhite: {
        color: colors.textWhite,
        fontWeight: '700',
    },
    textPrimary: {
        color: colors.textPrimary,
        fontWeight: '700',
    },
    iconLeft: {
        marginRight: 10,
    },
    iconRight: {
        marginLeft: 10,
    },
    disabled: {
        opacity: 0.5,
    },
});
