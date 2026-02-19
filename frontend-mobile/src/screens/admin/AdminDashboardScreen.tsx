import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import UnauthorizedScreen from '../UnauthorizedScreen';

const StatCard = ({ title, value, icon, color }: any) => (
    <View style={styles.statCard}>
        <View style={[styles.iconBox, { backgroundColor: color + '15' }]}>
            <Ionicons name={icon} size={24} color={color} />
        </View>
        <View>
            <Typography variant="caption" color={colors.textSecondary}>{title}</Typography>
            <Typography variant="sectionTitle">{value}</Typography>
        </View>
    </View>
);

const AdminDashboardScreen = () => {
    const { user } = useAuthStore();

    if (user?.role !== 'admin') {
        return <UnauthorizedScreen />;
    }

    return (
        <Container scrollable padding={0} style={styles.container}>
            <View style={styles.header}>
                <Typography variant="hero">Admin Console</Typography>
                <Typography variant="body" color={colors.textMuted}>RohWinBghit Overview</Typography>
            </View>

            <View style={styles.statsGrid}>
                <StatCard title="Total Users" value="1,284" icon="people" color="#6366f1" />
                <StatCard title="Active Trips" value="42" icon="car" color={colors.success} />
                <StatCard title="Pending Verif." value="15" icon="shield-checkmark" color={colors.warning} />
                <StatCard title="Revenue" value="DZD 45k" icon="wallet" color="#ec4899" />
            </View>

            <View style={styles.section}>
                <Typography variant="cardTitle" style={styles.sectionTitle}>Recent Activities</Typography>
                {[1, 2, 3].map((i) => (
                    <View key={i} style={styles.activityItem}>
                        <View style={styles.activityIcon}>
                            <Ionicons name="person-add" size={18} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Typography variant="bodyMedium">New user registered</Typography>
                            <Typography variant="caption" color={colors.textSecondary}>Amine Benali joined as Passenger</Typography>
                        </View>
                        <Typography variant="micro" color={colors.textMuted}>2m ago</Typography>
                    </View>
                ))}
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
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        padding: spacing.lg,
        gap: spacing.md,
    },
    statCard: {
        flex: 1,
        minWidth: '45%',
        backgroundColor: colors.backgroundCard,
        padding: spacing.md,
        borderRadius: radius.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        borderWidth: 1,
        borderColor: colors.border,
        ...shadows.sm,
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: radius.md,
        justifyContent: 'center',
        alignItems: 'center',
    },
    section: {
        padding: spacing.lg,
    },
    sectionTitle: {
        marginBottom: spacing.md,
    },
    activityItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        padding: spacing.md,
        borderRadius: radius.md,
        marginBottom: spacing.sm,
        gap: spacing.md,
        borderWidth: 1,
        borderColor: colors.border,
    },
    activityIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: colors.primary + '15',
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default AdminDashboardScreen;
