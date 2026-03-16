'use client';

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * PREMIUM INPUT - Filled Style with Green Focus
 * VTC/Covoiturage Premium Design System
 * ═══════════════════════════════════════════════════════════════════════════
 */

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LucideIcon, Eye, EyeOff, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { colors, spacing, radius, animation } from './tokens';

// ============================================
// TYPES
// ============================================

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
    label?: string;
    error?: string;
    helperText?: string;
    icon?: LucideIcon;
    fullWidth?: boolean;
    inputSize?: 'sm' | 'md' | 'lg';
    clearable?: boolean;
    onClear?: () => void;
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

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
    (
        {
            className,
            label,
            error,
            helperText,
            icon: Icon,
            fullWidth = false,
            inputSize = 'md',
            clearable = false,
            onClear,
            type = 'text',
            value,
            ...props
        },
        ref
    ) => {
        const [isFocused, setIsFocused] = React.useState(false);
        const [showPassword, setShowPassword] = React.useState(false);
        const [internalValue, setInternalValue] = React.useState((value as string) || '');

        const sizeConfig = sizeStyles[inputSize];
        const hasValue = internalValue && internalValue.length > 0;
        const isPassword = type === 'password';
        const actualType = isPassword ? (showPassword ? 'text' : 'password') : type;

        const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            setInternalValue(e.target.value);
            props.onChange?.(e);
        };

        const handleClear = () => {
            setInternalValue('');
            onClear?.();

            // Also manually trigger onChange with empty value if provided
            if (props.onChange) {
                const event = {
                    target: { value: '' }
                } as React.ChangeEvent<HTMLInputElement>;
                props.onChange(event);
            }
        };

        // Sync with external value if controlled
        React.useEffect(() => {
            if (value !== undefined) {
                setInternalValue(value as string);
            }
        }, [value]);

        return (
            <motion.div
                className={cn('flex flex-col', fullWidth && 'w-full')}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
            >
                {label && (
                    <motion.label
                        className="font-medium mb-2"
                        style={{
                            fontSize: sizeConfig.labelSize,
                            color: isFocused ? colors.primary : colors.textMuted,
                            letterSpacing: 0.5,
                        }}
                        animate={{ color: isFocused ? colors.primary : colors.textMuted }}
                        transition={{ duration: 0.2 }}
                    >
                        {label}
                    </motion.label>
                )}

                <div className="relative" style={{ height: sizeConfig.height }}>
                    {Icon && (
                        <motion.div
                            className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center justify-center"
                            animate={{
                                color: isFocused ? colors.primary : colors.grey,
                                scale: isFocused ? 1.1 : 1,
                            }}
                            transition={{ duration: 0.2 }}
                        >
                            <Icon style={{ width: sizeConfig.iconSize, height: sizeConfig.iconSize }} />
                        </motion.div>
                    )}

                    <motion.input
                        ref={ref}
                        type={actualType}
                        value={value !== undefined ? value : internalValue}
                        onChange={handleChange}
                        className={cn('w-full h-full outline-none transition-colors duration-200', Icon && 'pl-11', (isPassword || clearable) && 'pr-11', className)}
                        style={{
                            fontSize: sizeConfig.fontSize,
                            fontWeight: 500,
                            color: colors.textPrimary,
                            borderRadius: radius.lg,
                            background: isFocused ? colors.white : colors.offWhite,
                            border: `1.5px solid ${isFocused ? colors.primary : 'transparent'}`,
                            boxShadow: isFocused ? `0 0 0 3px ${colors.primaryDim}` : 'none',
                            padding: `0 ${sizeConfig.padding}px`,
                        }}
                        onFocus={(e) => {
                            setIsFocused(true);
                            props.onFocus?.(e);
                        }}
                        onBlur={(e) => {
                            setIsFocused(false);
                            props.onBlur?.(e);
                        }}
                        placeholder={props.placeholder}
                        {...(props as any)}
                    />

                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                        {isPassword && (
                            <motion.button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="flex items-center justify-center cursor-pointer"
                                style={{ color: colors.grey }}
                                whileHover={{ scale: 1.1, color: colors.primary }}
                                whileTap={{ scale: 0.9 }}
                                tabIndex={-1}
                            >
                                {showPassword ? <EyeOff style={{ width: sizeConfig.iconSize, height: sizeConfig.iconSize }} /> : <Eye style={{ width: sizeConfig.iconSize, height: sizeConfig.iconSize }} />}
                            </motion.button>
                        )}

                        {clearable && hasValue && !isPassword && (
                            <motion.button
                                type="button"
                                onClick={handleClear}
                                className="flex items-center justify-center rounded-full cursor-pointer"
                                style={{ width: 18, height: 18, background: colors.border, color: '#4A4A4A' }}
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0, opacity: 0 }}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                tabIndex={-1}
                            >
                                <X style={{ width: 10, height: 10 }} />
                            </motion.button>
                        )}
                    </div>
                </div>

                <AnimatePresence mode="wait">
                    {error ? (
                        <motion.p key="error" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-2 font-medium" style={{ fontSize: 13, color: colors.danger }}>
                            {error}
                        </motion.p>
                    ) : helperText ? (
                        <motion.p key="helper" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-2" style={{ fontSize: 13, color: colors.grey }}>
                            {helperText}
                        </motion.p>
                    ) : null}
                </AnimatePresence>
            </motion.div>
        );
    }
);

Input.displayName = 'Input';
