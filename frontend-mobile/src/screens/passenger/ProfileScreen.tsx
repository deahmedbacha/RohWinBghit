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
import {
    User,
    Lock,
    CreditCard,
    Bell,
    Languages,
    Moon,
    HelpCircle,
    FileText,
    LogOut,
    Camera,
    CheckCircle2,
    ChevronRight,
    Star,
    Car,
    Award
} from 'lucide-react-native';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { useAuthStore } from '../../store/authStore';

const ProfileScreen = () => {
    const user = useAuthStore(state => state.user);
    const logout = useAuthStore(state => state.logout);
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

    const menuSections = [
        {
            title: 'Mon Compte',
            items: [
                { id: 'edit', label: 'Modifier le profil', icon: User, color: colors.primary },
                { id: 'security', label: 'Sécurité & Mot de passe', icon: Lock, color: colors.warning },
                { id: 'payments', label: 'Méthodes de paiement', icon: CreditCard, color: colors.info },
            ]
        },
        {
            title: 'Préférences',
            items: [
                { id: 'notifs', label: 'Notifications', icon: Bell, type: 'switch', value: notifications, onToggle: setNotifications, color: colors.primary },
                { id: 'lang', label: 'Langue (Français)', icon: Languages, color: colors.primary },
                { id: 'theme', label: 'Mode sombre', icon: Moon, type: 'switch', value: darkMode, onToggle: setDarkMode, color: '#1E293B' },
            ]
        },
        {
            title: 'Assistance',
            items: [
                { id: 'help', label: 'Centre d\'aide', icon: HelpCircle, color: colors.textSecondary },
                { id: 'terms', label: 'Conditions d\'utilisation', icon: FileText, color: colors.textSecondary },
            ]
        }
    ];

    return (
        <View style={styles.container}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* Header Section */}
                <View style={styles.header}>
                    <View style={styles.avatarContainer}>
                        <Image
                            source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.firstName}` }}
                            style={styles.avatar}
                            cachePolicy="memory-disk"
                            contentFit="cover"
                            transition={200}
                        />
                        <TouchableOpacity style={styles.editAvatarBtn}>
                            <Camera size={16} color={colors.textWhite} />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.userInfo}>
                        <View style={styles.nameRow}>
                            <Typography variant="sectionTitle">{user?.firstName} {user?.lastName}</Typography>
                            <CheckCircle2 size={18} color={colors.primary} style={{ marginLeft: 6 }} />
                        </View>
                        <Typography variant="body" color={colors.textSecondary}>Passionné de voyages et de rencontres</Typography>
                    </View>
                </View>

                {/* Stats Row */}
                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <Star size={20} color="#FBBF24" fill="#FBBF24" />
                        <Typography variant="bodyMedium" style={{ marginTop: 4 }}>4.9</Typography>
                        <Typography variant="micro" color={colors.textMuted}>Note</Typography>
                    </View>
                    <View style={styles.statCard}>
                        <Car size={20} color={colors.primary} />
                        <Typography variant="bodyMedium" style={{ marginTop: 4 }}>158</Typography>
                        <Typography variant="micro" color={colors.textMuted}>Trajets</Typography>
                    </View>
                    <View style={styles.statCard}>
                        <Award size={20} color="#8B5CF6" fill="#8B5CF6" />
                        <Typography variant="bodyMedium" style={{ marginTop: 4 }}>Or</Typography>
                        <Typography variant="micro" color={colors.textMuted}>Niveau</Typography>
                    </View>
                </View>

                {/* Menu Sections */}
                {menuSections.map((section, idx) => (
                    <View key={idx} style={styles.section}>
                        <Typography variant="captionBold" color={colors.textMuted} style={styles.sectionTitle}>
                            {section.title}
                        </Typography>
                        <View style={styles.sectionCard}>
                            {section.items.map((item, iidx) => (
                                <TouchableOpacity
                                    key={item.id}
                                    style={[styles.menuItem, iidx === section.items.length - 1 && { borderBottomWidth: 0 }]}
                                    onPress={() => item.type !== 'switch' && console.log(item.id)}
                                >
                                    <View style={[styles.iconBox, { backgroundColor: item.color + '15' }]}>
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
                                        <ChevronRight size={20} color={colors.border} />
                                    )}
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                ))}

                {/* Logout Button */}
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                    <LogOut size={20} color={colors.danger} />
                    <Typography variant="bodyMedium" color={colors.danger} style={{ marginLeft: 12 }}>Déconnexion</Typography>
                </TouchableOpacity>

                <Typography variant="micro" color={colors.textMuted} align="center" style={styles.version}>
                    Version 2.4.0 (Premium)
                </Typography>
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
    header: {
        alignItems: 'center',
        paddingTop: 80,
        paddingBottom: spacing.xxl,
        backgroundColor: colors.backgroundCard,
        borderBottomLeftRadius: radius.xxl,
        borderBottomRightRadius: radius.xxl,
        ...shadows.sm,
    },
    avatarContainer: {
        position: 'relative',
        marginBottom: spacing.lg,
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 4,
        borderColor: '#F0FDF4',
    },
    editAvatarBtn: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: colors.primary,
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: colors.backgroundCard,
    },
    userInfo: {
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
    },
    statsRow: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        gap: spacing.md,
        marginTop: -30,
        marginBottom: spacing.xxl,
    },
    statCard: {
        flex: 1,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.lg,
        alignItems: 'center',
        ...shadows.md,
    },
    section: {
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.xl,
    },
    sectionTitle: {
        marginBottom: spacing.md,
        letterSpacing: 1,
    },
    sectionCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        ...shadows.sm,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: radius.lg,
        justifyContent: 'center',
        alignItems: 'center',
    },
    menuLabel: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: spacing.xl,
        marginTop: spacing.lg,
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.danger,
        borderStyle: 'dashed',
    },
    version: {
        marginTop: spacing.xxxl,
        marginBottom: spacing.lg,
    },
});

export default ProfileScreen;
