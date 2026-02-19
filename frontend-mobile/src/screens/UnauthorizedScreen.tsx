import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Typography } from '../components/common/Typography';
import { Button } from '../components/common/Button';
import { colors, spacing } from '../constants/theme';
import { useAuthStore } from '../store/authStore';

const UnauthorizedScreen = () => {
    const { logout } = useAuthStore();

    return (
        <View style={styles.container}>
            <Typography variant="hero" color={colors.danger}>Accès Refusé</Typography>
            <Typography variant="body" align="center" style={styles.text}>Vous n'avez pas les permissions nécessaires pour accéder à cet espace.</Typography>
            <Button title="Déconnexion" onPress={logout} style={styles.btn} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
        backgroundColor: colors.backgroundLight,
    },
    text: {
        marginTop: spacing.sm,
        marginBottom: spacing.xl,
    },
    btn: {
        width: '100%',
    },
});

export default UnauthorizedScreen;
