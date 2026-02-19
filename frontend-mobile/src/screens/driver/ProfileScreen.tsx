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

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : 'Utilisateur';

    const menuSections = [
        {
            title: 'Compte',
            items: [
                { id: 'edit', title: 'Modifier le profil', icon: 'person-outline', color: colors.primary },
                { id: 'payment', title: 'Moyens de paiement', icon: 'card-outline', color: '#6366f1' },
                { id: 'history', title: 'Mes trajets', icon: 'time-outline', color: '#f59e0b' },
            ]
        },
        ...(user?.role === 'driver' ? [{
            title: 'Véhicule & Documents',
            items: [
                { id: 'car', title: 'Mon véhicule', icon: 'car-outline', color: colors.success },
                { id: 'insurance', title: 'Documents & Assurance', icon: 'document-text-outline', color: colors.info },
                { id: 'verify_car', title: 'Vérification technique', icon: 'shield-checkmark-outline', color: '#8b5cf6' },
            ]
        }] : []),
        {
            title: 'Préférences',
            items: [
                { id: 'notifications', title: 'Notifications', icon: 'notifications-outline', type: 'switch', value: notifications, onToggle: setNotifications, color: '#ec4899' },
                { id: 'darkMode', title: 'Mode sombre', icon: 'moon-outline', type: 'switch', value: isDarkMode, onToggle: setIsDarkMode, color: colors.darkSecondary },
            ]
        },
        {
            title: 'Autres',
            items: [
                { id: 'security', title: 'Sécurité', icon: 'lock-closed-outline', color: colors.success },
                { id: 'help', title: 'Aide & Support', icon: 'help-circle-outline', color: colors.info },
            ]
        }
    ];

    const handleMenuPress = (itemId: string, title: string) => {
        if (itemId === 'history') {
            navigation.navigate('DriverTrips');
        } else if (itemId === 'car') {
            navigation.navigate('DriverVehicles');
        } else if (itemId === 'insurance') {
            navigation.navigate('DriverDocuments');
        } else if (itemId === 'verify_car') {
            navigation.navigate('TechnicalVerification');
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
                            source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${displayName}&background=10b981&color=fff` }}
                            style={styles.avatar}
                        />
                        {user?.isVerified && (
                            <View style={styles.verifiedBadge}>
                                <Ionicons name="checkmark" size={14} color="white" />
                            </View>
                        )}
                    </View>
                    <Typography variant="sectionTitle" style={styles.userName}>{displayName}</Typography>
                    <View style={[
                        styles.roleTag,
                        user?.role === 'admin' && { backgroundColor: 'rgba(239, 68, 68, 0.1)' },
                        user?.role === 'driver' && { backgroundColor: 'rgba(22, 163, 74, 0.1)' }
                    ]}>
                        <Typography
                            variant="micro"
                            color={user?.role === 'admin' ? colors.danger : colors.primary}
                            style={{ fontWeight: '700' }}
                        >
                            {user?.role === 'admin' ? 'ADMINISTRATEUR' : user?.role === 'driver' ? 'CONDUCTEUR' : 'PASSAGER'}
                        </Typography>
                    </View>

                    {/* Quick Stats */}
                    <View style={styles.statsCard}>
                        <View style={styles.statBox}>
                            <Typography variant="cardTitle">4.8</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Note</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}>
                            <Typography variant="cardTitle">24</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Trajets</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}>
                            <Typography variant="cardTitle">A+</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Niveau</Typography>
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

                    <Typography variant="micro" align="center" color={colors.textMuted} style={styles.footerText}>RohWinBghit v1.0.0</Typography>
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
        borderColor: 'rgba(22, 163, 74, 0.1)',
    },
    verifiedBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: colors.primary,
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
