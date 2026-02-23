import React, { useState } from 'react';
import {
    StyleSheet,
    View,
    TouchableOpacity,
    ScrollView,
    Switch,
    Alert,
    Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
    User,
    Lock,
    CreditCard,
    Bell,
    Moon,
    HelpCircle,
    LogOut,
    Camera,
    CheckCircle2,
    ChevronRight,
    Car,
    FileText,
    ShieldCheck,
    Settings,
    MapPin,
    History,
    FileCheck,
    Activity
} from 'lucide-react-native';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useAuthStore } from '../../store/authStore';

const DriverProfileScreen = () => {
    const { user, logout } = useAuthStore();
    const navigation = useNavigation<any>();
    const [notifications, setNotifications] = useState(true);
    const [darkMode, setDarkMode] = useState(false);

    const handleLogout = () => {
        if (Platform.OS === 'web') {
            logout();
        } else {
            Alert.alert(
                'Déconnexion',
                'Voulez-vous vraiment vous déconnecter ?',
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Déconnexion', style: 'destructive', onPress: () => logout() }
                ]
            );
        }
    };

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : 'Conducteur';

    const menuSections = [
        {
            title: 'Gestion Conducteur',
            items: [
                { id: 'history', label: 'Historique des trajets', icon: History, color: '#6366F1' },
                { id: 'car', label: 'Mon véhicule', icon: Car, color: colors.primary },
                { id: 'docs', label: 'Documents & Assurance', icon: FileCheck, color: colors.info },
                { id: 'verify', label: 'Vérification technique', icon: Activity, color: '#8B5CF6' },
            ]
        },
        {
            title: 'Compte & Sécurité',
            items: [
                { id: 'edit', label: 'Modifier le profil', icon: User, color: colors.primary },
                { id: 'payments', label: 'Moyens de retrait', icon: CreditCard, color: colors.warning },
                { id: 'security', label: 'Sécurité de connexion', icon: Lock, color: colors.success },
            ]
        },
        {
            title: 'Préférences',
            items: [
                { id: 'notifs', label: 'Notifications', icon: Bell, type: 'switch', value: notifications, onToggle: setNotifications, color: '#EC4899' },
                { id: 'theme', label: 'Mode sombre', icon: Moon, type: 'switch', value: darkMode, onToggle: setDarkMode, color: '#1E293B' },
            ]
        },
        {
            title: 'Assistance',
            items: [
                { id: 'help', label: 'Centre d\'aide', icon: HelpCircle, color: colors.textSecondary },
                { id: 'terms', label: 'Conditions & Légal', icon: FileText, color: colors.textSecondary },
            ]
        }
    ];

    const handleMenuPress = (itemId: string) => {
        switch (itemId) {
            case 'history': navigation.navigate('DriverTrips'); break;
            case 'car': navigation.navigate('DriverVehicles'); break;
            case 'docs': navigation.navigate('DriverDocuments'); break;
            case 'verify': navigation.navigate('TechnicalVerification'); break;
            default: Alert.alert('Information', 'Cette fonctionnalité sera bientôt disponible.');
        }
    };

    return (
        <View style={styles.container}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* 1. Premium Header with Driver Gradient */}
                <View style={styles.headerContainer}>
                    <LinearGradient
                        colors={[colors.secondary || '#16A34A', '#059669']}
                        style={styles.headerGradient}
                    />
                    <View style={styles.headerTop}>
                        <Typography variant="sectionTitle" color={colors.textWhite}>Profil Conducteur</Typography>
                        <TouchableOpacity style={styles.settingsBtn}>
                            <Settings size={22} color={colors.textWhite} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.profileHero}>
                        <View style={styles.avatarWrapper}>
                            <Image
                                source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${displayName}` }}
                                style={styles.avatar}
                                contentFit="cover"
                            />
                            <TouchableOpacity style={styles.editAvatarBtn}>
                                <Camera size={14} color={colors.textWhite} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.heroText}>
                            <View style={styles.nameRow}>
                                <Typography variant="cardTitle" color={colors.textWhite}>{displayName}</Typography>
                                <CheckCircle2 size={16} color={colors.textWhite} style={{ marginLeft: 6 }} />
                            </View>
                            <View style={styles.badgeRow}>
                                <View style={styles.roleBadge}>
                                    <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '800' }}>CONDUCTEUR PRO</Typography>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>

                {/* 2. Enhanced Stats Bar */}
                <View style={styles.levelCard}>
                    <View style={styles.statsRow}>
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle">4.9</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Note</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle">124</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Trajets</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle">A+</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Niveau</Typography>
                        </View>
                    </View>
                    <View style={styles.performanceBox}>
                        <LinearGradient colors={['#F0FDF4', '#DCFCE7']} style={styles.perfGradient}>
                            <Activity size={18} color="#16A34A" />
                            <Typography variant="captionBold" color="#16A34A" style={{ marginLeft: 10 }}>Excellent taux d'acceptation (98%)</Typography>
                        </LinearGradient>
                    </View>
                </View>

                {/* 3. Dynamic Menu Sections */}
                <View style={styles.menuContainer}>
                    {menuSections.map((section, idx) => (
                        <View key={idx} style={styles.section}>
                            <Typography variant="captionBold" color={colors.textMuted} style={styles.sectionTitle}>
                                {section.title.toUpperCase()}
                            </Typography>
                            <View style={styles.sectionCard}>
                                {section.items.map((item, iidx) => (
                                    <View key={item.id}>
                                        <TouchableOpacity
                                            style={styles.menuItem}
                                            onPress={() => item.type !== 'switch' && handleMenuPress(item.id)}
                                        >
                                            <View style={[styles.iconBox, { backgroundColor: item.color + '10' }]}>
                                                <item.icon size={20} color={item.color} />
                                            </View>
                                            <Typography variant="bodyMedium" style={styles.menuLabel}>{item.label}</Typography>
                                            {item.type === 'switch' ? (
                                                <Switch
                                                    value={item.value}
                                                    onValueChange={item.onToggle}
                                                    trackColor={{ false: '#E2E8F0', true: colors.primary }}
                                                    thumbColor={colors.textWhite}
                                                />
                                            ) : (
                                                <ChevronRight size={18} color={colors.border} />
                                            )}
                                        </TouchableOpacity>
                                        {iidx < section.items.length - 1 && <View style={styles.itemDivider} />}
                                    </View>
                                ))}
                            </View>
                        </View>
                    ))}
                </View>

                {/* 4. Logout & Footer */}
                <View style={styles.footerActions}>
                    <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                        <LogOut size={20} color={colors.danger} />
                        <Typography variant="bodyMedium" color={colors.danger} style={{ marginLeft: 12, fontWeight: '700' }}>
                            DÉCONNEXION
                        </Typography>
                    </TouchableOpacity>

                    <View style={styles.trustBadge}>
                        <ShieldCheck size={16} color={colors.success} />
                        <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 6 }}>
                            Compte certifié par RohWinBghit Sécurité
                        </Typography>
                    </View>

                    <Typography variant="micro" color={colors.textMuted} align="center" style={styles.version}>
                        Version 2.4.0 (Driver Edition)
                    </Typography>
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.backgroundLight,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    headerContainer: {
        height: 240,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        position: 'relative',
    },
    headerGradient: {
        ...StyleSheet.absoluteFillObject,
        borderBottomLeftRadius: 40,
        borderBottomRightRadius: 40,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.xl,
    },
    settingsBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    profileHero: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    avatarWrapper: {
        position: 'relative',
    },
    avatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        borderWidth: 3,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    editAvatarBtn: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: '#10B981',
        width: 28,
        height: 28,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: colors.textWhite,
    },
    heroText: {
        marginLeft: spacing.lg,
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    badgeRow: {
        marginTop: 6,
    },
    roleBadge: {
        backgroundColor: 'rgba(255,255,255,0.25)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.sm,
    },
    levelCard: {
        backgroundColor: colors.backgroundCard,
        marginHorizontal: spacing.xl,
        marginTop: -50,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.lg,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    statItem: {
        alignItems: 'center',
        flex: 1,
    },
    statDivider: {
        width: 1,
        height: 30,
        backgroundColor: colors.border,
    },
    performanceBox: {
        borderRadius: radius.xl,
        overflow: 'hidden',
    },
    perfGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
    },
    menuContainer: {
        paddingTop: spacing.xl,
    },
    section: {
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.xl,
    },
    sectionTitle: {
        marginBottom: spacing.md,
        marginLeft: 4,
        letterSpacing: 1.5,
    },
    sectionCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border + '40',
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    menuLabel: {
        flex: 1,
        marginLeft: spacing.lg,
        fontWeight: '600',
    },
    itemDivider: {
        height: 1,
        backgroundColor: colors.border + '40',
        marginLeft: 68,
    },
    footerActions: {
        paddingHorizontal: spacing.xl,
        marginTop: spacing.lg,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.danger + '10',
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.danger + '30',
    },
    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: spacing.xl,
        opacity: 0.7,
    },
    version: {
        marginTop: spacing.xxl,
        marginBottom: spacing.lg,
    },
});

export default DriverProfileScreen;
