import React, { useState, useMemo } from 'react';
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
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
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
    Activity,
    Languages,
    Wallet
} from 'lucide-react-native';
import { spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../context/ThemeContext';

const DriverProfileScreen = () => {
    const { colors, isDark, toggleTheme } = useTheme();
    const { user, logout } = useAuthStore();
    const navigation = useNavigation<any>();
    const [notifications, setNotifications] = useState(true);

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        surface: colors.surface,
        success: colors.success,
        danger: colors.danger,
        info: colors.info || colors.primary,
        warning: colors.warning,
        headerBg: isDark ? colors.surfaceElevated : '#064E3B',
        surfaceElevated: colors.surfaceElevated,
        glass: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.8)',
    }), [colors, isDark]);

    const styles = useMemo(() => getStyles(D, isDark), [D, isDark]);

    const handleLogout = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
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
                { id: 'wallet', label: 'Mon Portefeuille', icon: Wallet, color: D.success },
                { id: 'earnings', label: 'Mes Gains', icon: Activity, color: D.primary },
                { id: 'docs', label: 'Documents & Assurance', icon: FileCheck, color: D.info },
                { id: 'car', label: 'Mes Véhicules', icon: Car, color: D.primary },
            ]
        },
        {
            title: 'Compte & Sécurité',
            items: [
                { id: 'edit', label: 'Modifier le profil', icon: User, color: D.primary },
                { id: 'payments', label: 'Moyens de retrait', icon: CreditCard, color: D.warning },
                { id: 'security', label: 'Sécurité & Mot de passe', icon: Lock, color: D.success },
            ]
        },
        {
            title: 'Préférences',
            items: [
                { id: 'notifs', label: 'Notifications', icon: Bell, type: 'switch', value: notifications, onToggle: setNotifications, color: D.primary },
                { id: 'lang', label: 'Langue (Français)', icon: Languages, color: D.primary },
                { id: 'theme', label: 'Mode sombre', icon: Moon, type: 'switch', value: isDark, onToggle: toggleTheme, color: isDark ? D.primary : '#1E293B' },
            ]
        },
        {
            title: 'Assistance',
            items: [
                { id: 'help', label: 'Centre d\'aide', icon: HelpCircle, color: D.muted },
                { id: 'terms', label: 'Conditions & Légal', icon: FileText, color: D.muted },
            ]
        }
    ];

    const handleMenuPress = (itemId: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        switch (itemId) {
            case 'car': navigation.navigate('DriverVehicles'); break;
            case 'wallet': navigation.navigate('Wallet'); break;
            case 'docs': navigation.navigate('DriverDocuments'); break;
            case 'earnings': navigation.navigate('DriverEarnings'); break;
            case 'edit': navigation.navigate('EditProfile'); break;
            default: console.log('Press:', itemId);
        }
    };

    return (
        <View style={styles.container}>
            <Image
                source={require('../../Image/background.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.15 : 0.35 }]}
                contentFit="cover"
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <View style={styles.headerContainer}>
                    <View style={styles.glassOverlay}>
                        <LinearGradient
                            colors={isDark ? [D.surfaceElevated, D.bg] : ['rgba(50, 168, 85, 0.85)', 'rgba(22, 101, 52, 0.95)']}
                            style={styles.headerGradient}
                        />
                        <BlurBox intensity={80} tint={isDark ? "dark" : "dark"} style={StyleSheet.absoluteFill} />
                    </View>
                    <View style={styles.headerTop}>
                        <Typography variant="sectionTitle" style={[{ fontWeight: '900', color: '#FFFFFF' }, styles.textShadow]}>Profil Conducteur</Typography>
                        <TouchableOpacity style={styles.settingsBtn} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}>
                            <Settings size={22} color="#FFFFFF" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.profileHero}>
                        <View style={styles.avatarWrapper}>
                            <Image
                                source={{ uri: user?.avatarUrl || `https://ui-avatars.com/api/?name=${displayName}` }}
                                style={styles.avatar}
                                contentFit="cover"
                                transition={200}
                            />
                            <TouchableOpacity style={styles.editAvatarBtn}>
                                <Camera size={14} color="#FFFFFF" />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.heroText}>
                            <View style={styles.nameRow}>
                                <Typography variant="cardTitle" style={[{ color: '#FFFFFF' }, styles.textShadow]}>{displayName}</Typography>
                                <CheckCircle2 size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                            </View>
                            <View style={styles.locationRow}>
                                <MapPin size={12} color="#FFFFFF" />
                                <Typography variant="micro" style={[{ marginLeft: 4, color: '#FFFFFF' }, styles.textShadow]}>Conducteur Certifié</Typography>
                            </View>
                        </View>
                    </View>
                </View>

                <View style={styles.levelCard}>
                    <View style={styles.statsRow}>
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle">4.9</Typography>
                            <Typography variant="micro" color={D.muted}>Note</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle">124</Typography>
                            <Typography variant="micro" color={D.muted}>Trajets</Typography>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle">Pro</Typography>
                            <Typography variant="micro" color={D.muted}>Niveau</Typography>
                        </View>
                    </View>
                    <View style={styles.levelProgress}>
                        <View style={styles.progressHeader}>
                            <Typography variant="micro" style={{ fontWeight: '700' }}>QUALITÉ DE SERVICE</Typography>
                            <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700' }}>EXCELLENTE</Typography>
                        </View>
                        <View style={styles.progressBarBg}>
                            <LinearGradient
                                colors={[colors.primary, '#34D399']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[styles.progressBarFill, { width: '98%' }]}
                            />
                        </View>
                        <Typography variant="micro" color={D.muted} style={{ marginTop: 8 }}>
                            Votre taux d'acceptation est de 98%. Continuez ainsi !
                        </Typography>
                    </View>
                </View>

                <View style={styles.menuContainer}>
                    {menuSections?.map((section, idx) => (
                        <View key={idx} style={styles.section}>
                            <Typography variant="captionBold" color={D.muted} style={styles.sectionTitle}>
                                {section.title.toUpperCase()}
                            </Typography>
                            <View style={styles.sectionCard}>
                                {section.items?.map((item, iidx) => (
                                    <View key={item.id}>
                                        <TouchableOpacity
                                            style={styles.menuItem}
                                            onPress={() => {
                                                if (item.type !== 'switch') handleMenuPress(item.id);
                                            }}
                                        >
                                            <View style={[styles.iconBox, { backgroundColor: item.color + '15' }]}>
                                                <item.icon size={20} color={item.color} strokeWidth={2} />
                                            </View>
                                            <Typography variant="bodyMedium" style={styles.menuLabel}>{item.label}</Typography>
                                            {item.type === 'switch' ? (
                                                <Switch
                                                    value={item.value}
                                                    onValueChange={item.onToggle}
                                                    trackColor={{ false: D.border, true: colors.primary }}
                                                    thumbColor="#FFFFFF"
                                                />
                                            ) : (
                                                <ChevronRight size={18} color={D.border} />
                                            )}
                                        </TouchableOpacity>
                                        {iidx < section.items.length - 1 && <View style={styles.itemDivider} />}
                                    </View>
                                ))}
                            </View>
                        </View>
                    ))}
                </View>

                <View style={styles.footerActions}>
                    <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                        <LogOut size={20} color={D.danger} />
                        <Typography variant="bodyMedium" style={{ marginLeft: 12, fontWeight: '700', color: D.danger }}>
                            Déconnexion
                        </Typography>
                    </TouchableOpacity>

                    <View style={styles.trustBadge}>
                        <ShieldCheck size={16} color={D.success} />
                        <Typography variant="micro" color={D.muted} style={{ marginLeft: 6 }}>
                            Compte vérifié & sécurisé par RohWinBghit
                        </Typography>
                    </View>

                    <Typography variant="micro" color={D.muted} align="center" style={styles.version}>
                        Version 2.4.0 (Premium Driver Edition)
                    </Typography>
                </View>
            </ScrollView>
        </View>
    );
};

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
    container: { flex: 1, backgroundColor: D.bg },
    scrollContent: { paddingBottom: 40 },
    headerContainer: {
        height: 240,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        position: 'relative',
    },
    headerGradient: { ...StyleSheet.absoluteFillObject },
    glassOverlay: {
        ...StyleSheet.absoluteFillObject,
        borderBottomLeftRadius: 40,
        borderBottomRightRadius: 40,
        overflow: 'hidden',
        backgroundColor: D.headerBg,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.xl,
    },
    settingsBtn: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center', alignItems: 'center',
    },
    profileHero: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl },
    avatarWrapper: { position: 'relative' },
    avatar: {
        width: 80, height: 80, borderRadius: 40,
        borderWidth: 3, borderColor: 'rgba(255,255,255,0.2)',
    },
    editAvatarBtn: {
        position: 'absolute', bottom: 0, right: 0,
        width: 28, height: 28, borderRadius: 14,
        backgroundColor: D.primary, borderColor: D.card,
        justifyContent: 'center', alignItems: 'center',
        borderWidth: 2,
    },
    heroText: { marginLeft: spacing.lg },
    nameRow: { flexDirection: 'row', alignItems: 'center' },
    locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    levelCard: {
        backgroundColor: D.card,
        marginHorizontal: spacing.xl,
        marginTop: -50,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        borderWidth: 1,
        borderColor: D.border,
        ...shadows.lg,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    statItem: { alignItems: 'center', flex: 1 },
    statDivider: { width: 1, height: 30, backgroundColor: D.border },
    levelProgress: { borderTopWidth: 1, borderTopColor: D.border, paddingTop: spacing.lg },
    progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    progressBarBg: { height: 8, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', borderRadius: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4, backgroundColor: D.primary },
    menuContainer: { paddingTop: spacing.xl },
    section: { paddingHorizontal: spacing.xl, marginBottom: spacing.xl },
    sectionTitle: { marginBottom: spacing.md, marginLeft: 4, letterSpacing: 1.5 },
    sectionCard: {
        backgroundColor: D.card,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: D.border,
    },
    menuItem: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg },
    iconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    menuLabel: { flex: 1, marginLeft: spacing.lg, fontWeight: '600', color: D.text },
    itemDivider: { height: 1, marginLeft: 68, backgroundColor: D.border + '30' },
    footerActions: { paddingHorizontal: spacing.xl, marginTop: spacing.lg },
    logoutBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        padding: spacing.lg, borderRadius: radius.xl,
        borderWidth: 1, borderColor: D.danger + '30',
        backgroundColor: D.danger + '05',
    },
    trustBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: spacing.xl, opacity: 0.7 },
    version: { marginTop: spacing.xxl, marginBottom: spacing.lg },
    textShadow: {
        textShadowColor: 'rgba(0, 0, 0, 0.3)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },
});

export default DriverProfileScreen;
