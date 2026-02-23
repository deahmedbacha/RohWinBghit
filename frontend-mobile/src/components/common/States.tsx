import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, Animated } from 'react-native';
import { Typography } from './Typography';
import { Button } from './Button';
import { colors, spacing, radius } from '../../constants/theme';
import { AlertCircle, Inbox, Loader2, SearchX, WifiOff } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface LoadingStateProps {
    message?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ message }) => (
    <View style={styles.container}>
        <View style={styles.loadingWrapper}>
            <ActivityIndicator size="large" color={colors.primary} />
            <View style={styles.loadingRing} />
        </View>
        {message && (
            <Typography variant="bodyMedium" color={colors.textSecondary} style={styles.mt}>
                {message}
            </Typography>
        )}
    </View>
);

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
}) => (
    <View style={styles.container}>
        <LinearGradient
            colors={[colors.backgroundLight, colors.textWhite]}
            style={styles.iconCircleLarge}
        >
            {icon || <SearchX size={48} color={colors.textMuted} strokeWidth={1.5} />}
        </LinearGradient>
        <Typography variant="sectionTitle" align="center" style={styles.title}>
            {title}
        </Typography>
        {subtitle && (
            <Typography
                variant="bodyMedium"
                color={colors.textSecondary}
                align="center"
                style={styles.subtitle}
            >
                {subtitle}
            </Typography>
        )}
        {actionLabel && onAction && (
            <Button
                title={actionLabel}
                onPress={onAction}
                variant="primary"
                style={styles.button}
                haptic
            />
        )}
    </View>
);

interface ErrorStateProps {
    icon?: React.ReactNode;
    message: string;
    onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
    icon,
    message,
    onRetry,
}) => (
    <View style={styles.container}>
        <View style={[styles.iconCircleLarge, { backgroundColor: colors.danger + '10' }]}>
            {icon || <WifiOff size={48} color={colors.danger} strokeWidth={1.5} />}
        </View>
        <Typography variant="bodyMedium" align="center" style={styles.errorText}>
            {message}
        </Typography>
        {onRetry && (
            <Button
                title="Réessayer maintenant"
                onPress={onRetry}
                variant="outline"
                style={styles.button}
                haptic
            />
        )}
    </View>
);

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
                    toValue: 0.7,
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

    return (
        <Animated.View
            style={[
                {
                    width,
                    height,
                    borderRadius,
                    backgroundColor: colors.border,
                    opacity: fadeAnim,
                },
                style,
            ]}
        />
    );
};

const styles = StyleSheet.create({
    container: {
        padding: spacing.xxxl,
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
        borderColor: colors.primary + '20',
    },
    iconCircleLarge: {
        width: 120,
        height: 120,
        borderRadius: 60,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.xxl,
        borderWidth: 1,
        borderColor: colors.border + '60',
    },
    title: {
        fontWeight: '900',
        fontSize: 24,
        letterSpacing: -0.5,
    },
    subtitle: {
        marginTop: spacing.md,
        marginBottom: spacing.xxxl,
        paddingHorizontal: spacing.xl,
        lineHeight: 22,
    },
    errorText: {
        marginTop: spacing.md,
        marginBottom: spacing.xxl,
        color: colors.textSecondary,
    },
    button: {
        minWidth: 200,
        height: 54,
    },
    mt: {
        marginTop: spacing.xl,
        fontWeight: '600',
    },
});
