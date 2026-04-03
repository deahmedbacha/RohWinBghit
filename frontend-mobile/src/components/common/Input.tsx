import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    Animated,
    StyleSheet,
    Pressable,
    TextInputProps,
} from 'react-native';
import { Eye, EyeOff, X } from 'lucide-react-native';
import { colors, spacing, radius } from '../../constants/theme';

// ============================================
// TYPES
// ============================================

export interface InputProps extends Omit<TextInputProps, 'onChangeText'> {
    label?: string;
    error?: string;
    hint?: string;
    helperText?: string;
    state?: 'default' | 'error' | 'success';
    icon?: React.ElementType<any>;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    required?: boolean;
    fullWidth?: boolean;
    inputSize?: 'sm' | 'md' | 'lg';
    clearable?: boolean;
    onClear?: () => void;
    onChangeText?: (text: string) => void;
    value?: string;
}

// ============================================
// STYLE CONFIGS
// ============================================

const sizeStyles = {
    sm: { height: 40, padding: spacing.md, fontSize: 13, iconSize: 14, labelSize: 11 },
    md: { height: 48, padding: spacing.lg, fontSize: 15, iconSize: 18, labelSize: 13 },
    lg: { height: 56, padding: spacing.xl, fontSize: 16, iconSize: 20, labelSize: 13 },
} as const;

// ============================================
// INPUT COMPONENT
// ============================================

export const Input = React.forwardRef<TextInput, InputProps>(
    (
        {
            style,
            label,
            error,
            hint,
            helperText,
            state = 'default',
            icon: Icon,
            leftIcon,
            rightIcon,
            required,
            fullWidth = false,
            inputSize = 'md',
            clearable = false,
            onClear,
            secureTextEntry,
            value,
            onChangeText,
            onFocus,
            onBlur,
            ...props
        },
        ref
    ) => {
        const [isFocused, setIsFocused] = useState(false);
        const [showPassword, setShowPassword] = useState(false);

        // Manage internal value to render clear icon and track emptiness correctly
        const [internalValue, setInternalValue] = useState(value || '');

        useEffect(() => {
            if (value !== undefined) {
                setInternalValue(value);
            }
        }, [value]);

        const sizeConfig = sizeStyles[inputSize];
        const hasValue = internalValue && internalValue.length > 0;
        const isPassword = secureTextEntry;
        const isActualSecure = isPassword && !showPassword;

        // Animations
        const focusAnim = useRef(new Animated.Value(0)).current;

        useEffect(() => {
            Animated.timing(focusAnim, {
                toValue: isFocused ? 1 : 0,
                duration: 200,
                useNativeDriver: false, // Colors/Borders require useNativeDriver: false
            }).start();
        }, [isFocused]);

        const handleChangeText = (text: string) => {
            if (value === undefined) {
                setInternalValue(text);
            }
            onChangeText?.(text);
        };

        const handleClear = () => {
            if (value === undefined) {
                setInternalValue('');
            }
            onClear?.();
            onChangeText?.('');
        };

        // State-driven colors
        const stateColor = state === 'error' ? colors.danger : state === 'success' ? colors.success : undefined;

        // Interpolations
        const labelColor = stateColor
            ? stateColor
            : focusAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [colors.textMuted, colors.primary]
            });

        const borderColor = stateColor
            ? stateColor
            : focusAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['transparent', colors.primary]
            });

        const bgColor = focusAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [colors.offWhite, colors.white]
        });

        const iconScale = focusAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 1.1]
        });

        return (
            <View style={[styles.container, fullWidth && styles.fullWidth, style]}>
                {label && (
                    <Animated.Text
                        style={[
                            styles.label,
                            { fontSize: sizeConfig.labelSize, color: labelColor }
                        ]}
                    >
                        {label}
                        {required && <Text style={{ color: colors.danger }}> *</Text>}
                    </Animated.Text>
                )}

                <View style={{ height: sizeConfig.height, justifyContent: 'center' }}>
                    <Animated.View
                        style={[
                            styles.inputWrapper,
                            {
                                backgroundColor: bgColor,
                                borderColor: borderColor,
                                borderWidth: 1.5,
                                borderRadius: radius.lg,
                                height: sizeConfig.height,
                                paddingHorizontal: sizeConfig.padding,
                            }
                        ]}
                    >
                        {Icon && (
                            <Animated.View style={{ marginRight: spacing.sm, transform: [{ scale: iconScale }] }}>
                                <Icon size={sizeConfig.iconSize} color={isFocused ? colors.primary : colors.grey} />
                            </Animated.View>
                        )}
                        {leftIcon && (
                            <View style={{ marginRight: spacing.sm }}>
                                {leftIcon}
                            </View>
                        )}

                        <TextInput
                            ref={ref}
                            value={value !== undefined ? value : internalValue}
                            onChangeText={handleChangeText}
                            secureTextEntry={isActualSecure}
                            onFocus={(e) => {
                                setIsFocused(true);
                                onFocus?.(e);
                            }}
                            onBlur={(e) => {
                                setIsFocused(false);
                                onBlur?.(e);
                            }}
                            style={[
                                styles.input,
                                { fontSize: sizeConfig.fontSize, color: colors.textPrimary }
                            ]}
                            placeholderTextColor={colors.grey}
                            {...props}
                        />

                        <View style={styles.rightIcons}>
                            {rightIcon && (
                                <View style={{ marginLeft: spacing.sm }}>
                                    {rightIcon}
                                </View>
                            )}
                            {clearable && hasValue && !isPassword && (
                                <Pressable
                                    onPress={handleClear}
                                    style={({ pressed }) => [
                                        styles.clearButton,
                                        pressed && styles.pressed
                                    ]}
                                >
                                    <X size={10} color={colors.textSecondary} />
                                </Pressable>
                            )}

                            {isPassword && (
                                <Pressable
                                    onPress={() => setShowPassword(!showPassword)}
                                    style={({ pressed }) => [
                                        styles.iconButton,
                                        pressed && styles.pressed
                                    ]}
                                >
                                    {showPassword ? (
                                        <EyeOff size={sizeConfig.iconSize} color={colors.grey} />
                                    ) : (
                                        <Eye size={sizeConfig.iconSize} color={colors.grey} />
                                    )}
                                </Pressable>
                            )}
                        </View>
                    </Animated.View>
                </View>

                {(error || hint || helperText) && (
                    <Text
                        style={[
                            styles.helperText,
                            error || state === 'error' ? styles.errorText
                                : state === 'success' ? styles.successText
                                : styles.normalHelperText
                        ]}
                    >
                        {error || hint || helperText}
                    </Text>
                )}
            </View>
        );
    }
);

Input.displayName = 'Input';

const styles = StyleSheet.create({
    container: {
        marginBottom: spacing.md,
    },
    fullWidth: {
        width: '100%',
    },
    label: {
        fontWeight: '500',
        marginBottom: spacing.xs,
        letterSpacing: 0.5,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        overflow: 'hidden',
    },
    input: {
        flex: 1,
        height: '100%',
        padding: 0,
        margin: 0,
        fontWeight: '500',
    },
    rightIcons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginLeft: spacing.sm,
    },
    clearButton: {
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: colors.border,
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconButton: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xs,
    },
    pressed: {
        opacity: 0.7,
        transform: [{ scale: 0.95 }]
    },
    helperText: {
        fontSize: 13,
        marginTop: spacing.xs,
    },
    errorText: {
        color: colors.danger,
        fontWeight: '500',
    },
    successText: {
        color: colors.success,
        fontWeight: '500',
    },
    normalHelperText: {
        color: colors.grey,
    }
});
