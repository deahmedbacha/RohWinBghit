import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, Animated } from 'react-native';
import { Typography } from './Typography';
import { Button } from './Button';
import { colors, spacing, radius } from '../../constants/theme';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react-native';

interface LoadingStateProps {
    message?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ message }) => (
    <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.primary} />
        {message && (
            <Typography variant="body" color={colors.textSecondary} style={styles.mt}>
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
        <View style={styles.iconContainer}>
            {icon || <Inbox size={64} color={colors.textMuted} strokeWidth={1.5} />}
        </View>
        <Typography variant="sectionTitle" align="center">
            {title}
        </Typography>
        {subtitle && (
            <Typography
                variant="body"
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
                variant="outline"
                style={styles.button}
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
        <View style={styles.iconContainer}>
            {icon || <AlertCircle size={64} color={colors.danger} strokeWidth={1.5} />}
        </View>
        <Typography variant="body" align="center" style={styles.subtitle}>
            {message}
        </Typography>
        {onRetry && (
            <Button
                title="Réessayer"
                onPress={onRetry}
                variant="primary"
                style={styles.button}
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
        padding: spacing.xl,
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconContainer: {
        marginBottom: spacing.lg,
    },
    subtitle: {
        marginTop: spacing.sm,
        marginBottom: spacing.xl,
        paddingHorizontal: spacing.xl,
    },
    button: {
        minWidth: 160,
    },
    mt: {
        marginTop: spacing.md,
    },
});
