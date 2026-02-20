import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Typography } from './Typography';
import { Button } from './Button';
import { colors, spacing, radius } from '../../constants/theme';
import { ShieldAlert } from 'lucide-react-native';

interface ErrorBoundaryProps {
    children: React.ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        // Here you would typically log the error to Sentry or another service
        console.error("ErrorBoundary caught an error:", error, errorInfo);
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            return (
                <View style={styles.container}>
                    <ShieldAlert size={64} color={colors.danger} style={styles.icon} />
                    <Typography variant="sectionTitle" style={styles.title} align="center">
                        Oups, une erreur est survenue !
                    </Typography>
                    <Typography variant="bodyMedium" color={colors.textSecondary} style={styles.subtitle} align="center">
                        Nous sommes désolés, l'application a rencontré un problème inattendu. Notre équipe a été alertée.
                    </Typography>
                    <Button
                        title="Réessayer"
                        onPress={this.handleReset}
                        style={styles.button}
                    />
                </View>
            );
        }

        return this.props.children;
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.backgroundLight,
        padding: spacing.xxxl,
    },
    icon: {
        marginBottom: spacing.xxl,
    },
    title: {
        marginBottom: spacing.md,
    },
    subtitle: {
        marginBottom: spacing.xxxl,
    },
    button: {
        width: '100%',
        maxWidth: 300,
    },
});
