import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing, radius } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { Ionicons } from '@expo/vector-icons';

const AdminSettingsScreen = () => {
    const { logout } = useAuthStore();

    return (
        <Container scrollable padding={0} style={styles.container}>
            <View style={styles.header}>
                <Typography variant="hero">Configuration</Typography>
                <Typography variant="body" color={colors.textMuted}>Paramètres système</Typography>
            </View>
            <View style={{ padding: spacing.lg }}>
                <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
                    <Ionicons name="log-out-outline" size={22} color={colors.danger} />
                    <Typography variant="bodyMedium" color={colors.danger} style={{ fontWeight: '700' }}>Se déconnecter (Admin)</Typography>
                </TouchableOpacity>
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
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.danger + '15',
        padding: spacing.lg,
        borderRadius: radius.md,
        gap: spacing.sm,
        marginTop: spacing.xl,
    },
});

export default AdminSettingsScreen;
