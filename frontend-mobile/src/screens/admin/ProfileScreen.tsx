import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    Image,
    Switch,
    Platform,
    Alert,
} from 'react-native';
import { useAuthStore } from '../../store/authStore';
import { colors, spacing, radius } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';

const ProfileScreen = () => {
    const { user, logout } = useAuthStore();
    const navigation = useNavigation<any>();
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [notifications, setNotifications] = useState(true);

    const handleLogout = () => {
        if (Platform.OS === 'web') {
            logout();
        } else {
            Alert.alert(
                'Déconnexion',
                'Êtes-vous sûr de vouloir vous déconnecter ?',
                [
                    { text: 'Annuler', style: 'cancel' },
                    {
                        text: 'Se déconnecter',
                        style: 'destructive',
                        onPress: () => logout()
                    },
                ]
            );
        }
    };

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : 'Administrateur';

    const menuSections = [
        {
            title: 'Administration',
            items: [
                { id: 'dashboard', title: 'Tableau de bord', icon: 'stats-chart-outline', color: colors.primary },
                { id: 'users', title: 'Gestion Utilisateurs', icon: 'people-outline', color: '#6366f1' },
                { id: 'trips', title: 'Gestion Trajets', icon: 'map-outline', color: '#f59e0b' },
            ]
        },
        {
            title: 'Compte',
            items: [
                { id: 'edit', title: 'Modifier le profil', icon: 'person-outline', color: colors.primary },
                { id: 'security', title: 'Sécurité', icon: 'lock-closed-outline', color: colors.success },
            ]
        },
        {
            title: 'Préférences',
            items: [
                { id: 'notifications', title: 'Notifications', icon: 'notifications-outline', type: 'switch', value: notifications, onToggle: setNotifications, color: '#ec4899' },
                { id: 'darkMode', title: 'Mode sombre', icon: 'moon-outline', type: 'switch', value: isDarkMode, onToggle: setIsDarkMode, color: colors.darkSecondary },
            ]
        }
    ];

    const handleMenuPress = (itemId: string, title: string) => {
        if (itemId === 'dashboard') {
            navigation.navigate('AdminDashboard');
        } else if (itemId === 'users') {
            navigation.navigate('AdminUsers');
        } else {
            Alert.alert('Information', `${title} sera disponible bientôt.`);
        }
    };

    return (
        <View style={styles.wrapper}>
            <Container scrollable padding={0} style={styles.container}>
                {/* Header Profile */}
                <View style={styles.header}>
                    <View style={styles.avatarWrapper}>
                        <Image
                            source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${displayName}&background=EF4444&color=fff` }}
                            style={styles.avatar}
                        />
                        <View style={styles.verifiedBadge}>
                            <Ionicons name="shield-checkmark" size={14} color="white" />
                        </View>
                    </View>
                    <Typography variant="sectionTitle" style={styles.userName}>{displayName}</Typography>
                    <View style={styles.roleTag}>
                        <Typography
                            variant="micro"
                            color={colors.danger}
                            style={{ fontWeight: '700' }}
                        >
                            ADMINISTRATEUR
                        </Typography>
                    </View>

                    {/* Quick Stats */}
                    <View style={styles.statsCard}>
                        <View style={styles.statBox}>
                            <Typography variant="cardTitle">1.2k</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Users</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}>
                            <Typography variant="cardTitle">850</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Trajets</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}>
                            <Typography variant="cardTitle">98%</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Uptime</Typography>
                        </View>
                    </View>
                </View>

                {/* Settings List */}
                <View style={styles.settingsContent}>
                    {menuSections.map((section) => (
                        <View key={section.title} style={styles.section}>
                            <Typography variant="captionBold" color={colors.textMuted} style={styles.sectionTitle}>{section.title}</Typography>
                            <View style={styles.sectionCard}>
                                {section.items.map((item, iIndex) => (
                                    <View key={item.id}>
                                        <TouchableOpacity
                                            style={styles.menuItem}
                                            activeOpacity={0.7}
                                            onPress={() => item.type !== 'switch' && handleMenuPress(item.id, item.title)}
                                        >
                                            <View style={styles.itemLeft}>
                                                <View style={[styles.iconBox, { backgroundColor: (item.color || colors.primary) + '15' }]}>
                                                    <Ionicons name={item.icon as any} size={20} color={item.color || colors.primary} />
                                                </View>
                                                <Typography variant="bodyMedium" style={styles.itemTitle}>{item.title}</Typography>
                                            </View>

                                            {item.type === 'switch' ? (
                                                <Switch
                                                    value={item.value}
                                                    onValueChange={item.onToggle}
                                                    trackColor={{ false: '#e2e8f0', true: colors.primary }}
                                                    thumbColor="white"
                                                />
                                            ) : (
                                                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                                            )}
                                        </TouchableOpacity>
                                        {iIndex < section.items.length - 1 && <View style={styles.itemDivider} />}
                                    </View>
                                ))}
                            </View>
                        </View>
                    ))}

                    <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                        <Ionicons name="log-out-outline" size={22} color={colors.danger} />
                        <Typography variant="bodyMedium" color={colors.danger} style={{ fontWeight: '700' }}>Se déconnecter</Typography>
                    </TouchableOpacity>

                    <Typography variant="micro" align="center" color={colors.textMuted} style={styles.footerText}>RohWinBghit Admin v1.0.0</Typography>
                </View>
                <View style={{ height: 40 }} />
            </Container>
        </View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        flex: 1,
        backgroundColor: colors.backgroundLight,
    },
    container: {
    },
    header: {
        alignItems: 'center',
        paddingTop: 80,
        paddingBottom: 40,
        backgroundColor: colors.backgroundCard,
        borderBottomLeftRadius: radius.xxl,
        borderBottomRightRadius: radius.xxl,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: spacing.md,
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 3,
        borderColor: 'rgba(239, 68, 68, 0.1)',
    },
    verifiedBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: colors.danger,
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: 3,
        borderColor: colors.backgroundCard,
        alignItems: 'center',
        justifyContent: 'center',
    },
    userName: {
        marginBottom: 4,
        fontWeight: '800',
    },
    roleTag: {
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: radius.full,
        marginBottom: spacing.lg,
    },
    statsCard: {
        flexDirection: 'row',
        backgroundColor: colors.backgroundCard,
        padding: spacing.md,
        borderRadius: radius.lg,
        width: '85%',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 10,
    },
    statBox: {
        flex: 1,
        alignItems: 'center',
    },
    statDivider: {
        width: 1,
        height: 30,
        backgroundColor: colors.border,
        alignSelf: 'center',
    },
    settingsContent: {
        padding: spacing.lg,
    },
    section: {
        marginBottom: spacing.lg,
    },
    sectionTitle: {
        marginBottom: spacing.sm,
        marginLeft: spacing.sm,
        textTransform: 'uppercase',
        letterSpacing: 1,
        fontSize: 10,
    },
    sectionCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.lg,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.lg,
    },
    itemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    itemTitle: {
        fontWeight: '600',
    },
    itemDivider: {
        height: 1,
        backgroundColor: colors.backgroundLight,
        marginLeft: 68,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        padding: spacing.lg,
        borderRadius: radius.md,
        marginTop: spacing.md,
        gap: spacing.sm,
    },
    footerText: {
        marginTop: spacing.xl,
    },
});

export default ProfileScreen;
