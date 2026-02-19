import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing } from '../../constants/theme';

const TripsMonitoringScreen = () => {
    return (
        <Container scrollable padding={0} style={styles.container}>
            <View style={styles.header}>
                <Typography variant="hero">Trajets</Typography>
                <Typography variant="body" color={colors.textMuted}>Surveillance en temps réel</Typography>
            </View>
            <View style={{ padding: spacing.lg }}>
                <Typography variant="body">Liste de tous les trajets en cours et passés.</Typography>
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

export default TripsMonitoringScreen;

