import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing } from '../../constants/theme';

const UsersManagementScreen = () => {
    return (
        <Container scrollable padding={0} style={styles.container}>
            <View style={styles.header}>
                <Typography variant="hero">Utilisateurs</Typography>
                <Typography variant="body" color={colors.textMuted}>Gestion des membres</Typography>
            </View>
            <View style={{ padding: spacing.lg }}>
                <Typography variant="body">Liste des utilisateurs sera affichée ici.</Typography>
            </View>
        </Container>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: colors.backgroundLight,
    },
    header: {
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.lg,
        backgroundColor: colors.backgroundCard,
    },
});

export default UsersManagementScreen;

