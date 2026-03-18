'use client';

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * PREMIUM BUTTON - Pill Design with Gradient & Glow
 * VTC/Covoiturage Premium Design System
 * ═══════════════════════════════════════════════════════════════════════════
 */

import * as React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { Loader2, LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn'; // Assuming this is the correct path for cn based on previous Button
import { colors, spacing, radius, shadows, gradients, animation } from './tokens';

// ============================================
// TYPES
// ============================================

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
    title: string;
    onPress?: () => void;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    disabled?: boolean;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    fullWidth?: boolean;
}

// ============================================
// STYLE CONFIGS
// ============================================

const sizeStyles = {
    sm: { height: 40, padding: spacing.lg, fontSize: 13, fontWeight: 600, iconSize: 14 },
    md: { height: 52, padding: spacing.xl, fontSize: 16, fontWeight: 700, iconSize: 18 },
    lg: { height: 60, padding: spacing.xxl, fontSize: 16, fontWeight: 700, iconSize: 20 },
} as const;

const variantStyles = {
    primary: {
        background: `linear-gradient(135deg, ${gradients.primary[0]} 0%, ${gradients.primary[1]} 100%)`,
        textColor: colors.white,
        borderColor: 'transparent',
        shadow: shadows.primary.boxShadow,
    },
    secondary: {
        background: colors.slateSoft,
        textColor: colors.textPrimary,
        borderColor: 'transparent',
        shadow: 'none',
    },
    outline: {
        background: 'transparent',
        textColor: colors.textPrimary,
        borderColor: colors.border,
        shadow: 'none',
    },
    ghost: {
        background: 'transparent',
        textColor: colors.textPrimary,
        borderColor: 'transparent',
        shadow: 'none',
    },
    danger: {
        background: colors.danger,
        textColor: colors.white,
        borderColor: 'transparent',
        shadow: 'none',
    },
} as const;

// ============================================
// BUTTON COMPONENT
// ============================================

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            className,
            title,
            onPress,
            onClick,
            variant = 'primary',
            size = 'md',
            loading = false,
            disabled = false,
            leftIcon,
            rightIcon,
            fullWidth = false,
            ...props
        },
        ref
    ) => {
        const sizeConfig = sizeStyles[size];
        const variantConfig = variantStyles[variant];

        const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
            if (onPress) onPress();
            if (onClick) onClick(e);
        };

        return (
            <motion.button
                ref={ref}
                className={cn(
                    'relative inline-flex items-center justify-center overflow-hidden select-none outline-none',
                    fullWidth && 'w-full',
                    (disabled || loading) && 'opacity-50 cursor-not-allowed pointer-events-none',
                    className
                )}
                style={{
                    height: sizeConfig.height,
                    paddingLeft: sizeConfig.padding,
                    paddingRight: sizeConfig.padding,
                    fontSize: sizeConfig.fontSize,
                    fontWeight: sizeConfig.fontWeight,
                    color: variantConfig.textColor,
                    border: `1.5px solid ${variantConfig.borderColor}`,
                    borderRadius: radius.full,
                    background: variantConfig.background,
                    boxShadow: variantConfig.shadow,
                }}
                disabled={disabled || loading}
                whileHover={{ scale: disabled ? 1 : 1.02 }}
                whileTap={{ scale: disabled ? 1 : 0.96 }}
                transition={animation.springs.button}
                onClick={handleClick}
                {...props}
            >
                <span className="relative z-10 flex items-center justify-center gap-2">
                    {loading ? (
                        <Loader2 className="animate-spin" style={{ width: sizeConfig.iconSize, height: sizeConfig.iconSize }} />
                    ) : (
                        <>
                            {leftIcon}
                            <span>{title}</span>
                            {rightIcon}
                        </>
                    )}
                </span>
            </motion.button>
        );
    }
);

Button.displayName = 'Button';

// ============================================
// ICON BUTTON
// ============================================

export interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
    icon: LucideIcon;
    variant?: 'primary' | 'secondary' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    loading?: boolean;
    'aria-label': string;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
    ({ className, icon: Icon, variant = 'ghost', size = 'md', disabled = false, loading = false, ...props }, ref) => {
        const sizeConfig = {
            sm: { size: 32, iconSize: 14 },
            md: { size: 40, iconSize: 18 },
            lg: { size: 48, iconSize: 22 },
        }[size];

        const bgConfig = {
            primary: colors.primary,
            secondary: colors.slateSoft,
            ghost: 'transparent',
        };

        return (
            <motion.button
                ref={ref}
                className={cn('flex items-center justify-center rounded-full', disabled && 'opacity-50 cursor-not-allowed', className)}
                style={{
                    width: sizeConfig.size,
                    height: sizeConfig.size,
                    background: bgConfig[variant],
                    color: variant === 'primary' ? colors.white : colors.textPrimary,
                }}
                disabled={disabled || loading}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                transition={animation.springs.button}
                {...props}
            >
                {loading ? (
                    <Loader2 className="animate-spin" style={{ width: sizeConfig.iconSize, height: sizeConfig.iconSize }} />
                ) : (
                    <Icon style={{ width: sizeConfig.iconSize, height: sizeConfig.iconSize }} />
                )}
            </motion.button>
        );
    }
);

IconButton.displayName = 'IconButton';
