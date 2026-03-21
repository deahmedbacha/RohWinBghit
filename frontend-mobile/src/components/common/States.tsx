import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, Animated } from 'react-native';
import { Typography } from './Typography';
import Button from '../ui/Button';
import { spacing, radius } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { AlertCircle, Inbox, Loader2, SearchX, WifiOff } from 'lucide-react-native';

import { LinearGradient } from 'expo-linear-gradient';

interface LoadingStateProps {
    message?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ message }) => {
    const { colors } = useTheme();
    return (
        <View style={styles.container}>
            <View style={styles.loadingWrapper}>
                <ActivityIndicator size="large" color={colors.primary} />
                <View style={[styles.loadingRing, { borderColor: colors.primary + '20' }]} />
            </View>
            {message && (
                <Typography variant="bodyMd" color={colors.textSecondary} style={styles.mt}>
                    {message}
                </Typography>
            )}
        </View>
    );
};


interface EmptyStateProps {
    icon?: React.ReactNode;
    title: string;
    subtitle?: string;
    actionLabel?: string;
    onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
    icon,
    title,
    subtitle,
    actionLabel,
    onAction,
}) => {
    const { colors, isDark } = useTheme();
    return (
        <View style={styles.container}>
            <LinearGradient
                colors={isDark ? ['#2D3748', '#1A202C'] : [colors.background || '#F1F2F4', colors.white]}
                style={[styles.iconCircleLarge, { borderColor: colors.border + '60' }]}
            >
                {icon || <SearchX size={48} color={colors.textMuted} strokeWidth={1.5} />}
            </LinearGradient>
            <Typography variant="sectionTitle" align="center" style={[styles.title, { color: colors.textPrimary }]}>
                {title}
            </Typography>
            {subtitle && (
                <Typography
                    variant="bodyMd"
                    color={colors.textSecondary}
                    align="center"
                    style={styles.subtitle}
                >
                    {subtitle}
                </Typography>
            )}
            {actionLabel && onAction && (
                <Button
                    label={actionLabel}
                    onPress={onAction}
                    variant="primary"
                    style={styles.button}
                />
            )}
        </View>
    );
};


interface ErrorStateProps {
    icon?: React.ReactNode;
    message: string;
    onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
    icon,
    message,
    onRetry,
}) => {
    const { colors } = useTheme();
    return (
        <View style={styles.container}>
            <View style={[styles.iconCircleLarge, { backgroundColor: colors.danger + '10', borderColor: colors.danger + '20' }]}>
                {icon || <WifiOff size={48} color={colors.danger} strokeWidth={1.5} />}
            </View>
            <Typography variant="bodyMd" align="center" style={[styles.errorText, { color: colors.textSecondary }]}>
                {message}
            </Typography>
            {onRetry && (
                <Button
                    label="Réessayer maintenant"
                    onPress={onRetry}
                    variant="outline"
                    style={styles.button}
                />
            )}
        </View>
    );
};


export const SkeletonLoader: React.FC<{
    width?: number | string;
    height?: number | string;
    borderRadius?: number;
    style?: any;
}> = ({ width = '100%', height = 20, borderRadius = radius.md, style }) => {
    const fadeAnim = useRef(new Animated.Value(0.3)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(fadeAnim, {
                    toValue: 0.6,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(fadeAnim, {
                    toValue: 0.3,
                    duration: 800,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    }, []);

    const { colors, isDark } = useTheme();
    return (
        <Animated.View
            style={[
                {
                    width,
                    height,
                    borderRadius,
                    backgroundColor: isDark ? colors.surfaceElevated : colors.borderLight || colors.border,
                    opacity: fadeAnim,
                },
                style,
            ]}
        />
    );

};

const styles = StyleSheet.create({
    container: {
        padding: spacing.xxxl || 32,
        justifyContent: 'center',
        alignItems: 'center',
        flex: 1,
    },
    loadingWrapper: {
        width: 80,
        height: 80,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingRing: {
        position: 'absolute',
        width: 60,
        height: 60,
        borderRadius: 30,
        borderWidth: 2,
    },

    iconCircleLarge: {
        width: 120,
        height: 120,
        borderRadius: 60,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.xxl || 24,
        borderWidth: 1,
    },

    title: {
        fontWeight: '900',
        fontSize: 24,
        letterSpacing: -0.5,
    },
    subtitle: {
        marginTop: spacing.md || 12,
        marginBottom: spacing.xxxl || 32,
        paddingHorizontal: spacing.xl || 20,
        lineHeight: 22,
    },
    errorText: {
        marginTop: spacing.md || 12,
        marginBottom: spacing.xxl || 24,
    },

    button: {
        minWidth: 200,
        height: 54,
    },
    mt: {
        marginTop: spacing.xl || 20,
        fontWeight: '600',
    },
});
