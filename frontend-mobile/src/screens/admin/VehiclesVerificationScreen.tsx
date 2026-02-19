import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing } from '../../constants/theme';

const VehiclesVerificationScreen = () => {
    return (
        <Container scrollable padding={0} style={styles.container}>
            <View style={styles.header}>
                <Typography variant="hero">Véhicules</Typography>
                <Typography variant="body" color={colors.textMuted}>Vérifications techniques</Typography>
            </View>
            <View style={{ padding: spacing.lg }}>
                <Typography variant="body">File d'attente des vérifications de véhicules.</Typography>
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

export default VehiclesVerificationScreen;

