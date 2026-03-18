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
    FileText,
    ShieldCheck,
    Settings,
    MapPin,
    History,
    Languages,
    Wallet,
    ShoppingBag,
    Star
} from 'lucide-react-native';
import { colors as defaultColors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../context/ThemeContext';


const ProfileScreen = () => {
    const { user, logout } = useAuthStore();
    const { colors, isDark, toggleTheme } = useTheme();
    const navigation = useNavigation<any>();
    const [notifications, setNotifications] = useState(true);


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

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : 'Passager';

    const menuSections = [
        {
            title: 'Mon Activité',
            items: [
                { id: 'bookings', label: 'Mes Réservations', icon: Wallet, color: colors.primary },
                { id: 'history', label: 'Historique des trajets', icon: History, color: colors.info },
            ]
        },
        {
            title: 'Compte & Sécurité',
            items: [
                { id: 'edit', label: 'Modifier le profil', icon: User, color: colors.primary },
                { id: 'payments', label: 'Moyens de paiement', icon: CreditCard, color: colors.warning },
                { id: 'security', label: 'Sécurité & Mot de passe', icon: Lock, color: colors.success },
            ]
        },
        {
            title: 'Préférences',
            items: [
                { id: 'notifs', label: 'Notifications', icon: Bell, type: 'switch', value: notifications, onToggle: setNotifications, color: colors.primary },
                { id: 'lang', label: 'Langue (Français)', icon: Languages, color: colors.primary },
                { id: 'theme', label: 'Mode sombre', icon: Moon, type: 'switch', value: isDark, onToggle: toggleTheme, color: '#1E293B' },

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
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        switch (itemId) {
            case 'bookings': navigation.navigate('MyBookings'); break;
            case 'history': navigation.navigate('TripHistory'); break;
            case 'edit': navigation.navigate('EditProfile'); break;
            default: console.log('Press:', itemId);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>

            {/* Premium Background */}
            <Image
                source={require('../../Image/background.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.35 }]}
                contentFit="cover"
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* 1. Integrated Header with Gradient */}
                <View style={styles.headerContainer}>
                    <View style={styles.glassOverlay}>
                        <LinearGradient
                            colors={['rgba(50, 168, 85, 0.85)', 'rgba(22, 101, 52, 0.95)']}
                            style={styles.headerGradient}
                        />
                        <BlurBox intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
                    </View>
                    <View style={styles.headerTop}>
                        <Typography variant="sectionTitle" color={isDark ? colors.textPrimary : colors.white} style={[{ fontWeight: '900' }, styles.textShadow]}>Mon Profil</Typography>
                        <TouchableOpacity style={styles.settingsBtn} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}>
                            <Settings size={22} color={isDark ? colors.textPrimary : colors.white} />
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
                            <TouchableOpacity style={[styles.editAvatarBtn, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
                                <Camera size={14} color={colors.surface} />
                            </TouchableOpacity>


                        </View>
                        <View style={styles.heroText}>
                            <View style={styles.nameRow}>
                                <Typography variant="cardTitle" color={isDark ? colors.textPrimary : colors.white} style={styles.textShadow}>{displayName}</Typography>
                                <CheckCircle2 size={16} color={isDark ? colors.textPrimary : colors.white} style={{ marginLeft: 6 }} />

                            </View>
                            <View style={styles.locationRow}>
                                <MapPin size={12} color={isDark ? colors.textPrimary : colors.white} />
                                <Typography variant="micro" color={isDark ? colors.textPrimary : colors.white} style={[{ marginLeft: 4 }, styles.textShadow]}>Membre Voyageur</Typography>
                            </View>

                        </View>
                    </View>
                </View>

                {/* 2. Enhanced Stats Bar */}
                <View style={[styles.levelCard, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'rgba(255, 255, 255, 0.5)' }]}>

                    <View style={styles.statsRow}>
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle" style={{ color: colors.textPrimary }}>4.8</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Note</Typography>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle" style={{ color: colors.textPrimary }}>32</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Voyages</Typography>
                        </View>
                         <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle" style={{ color: colors.textPrimary }}>Or</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Niveau</Typography>
                        </View>
                    </View>

                    <View style={styles.levelProgress}>
                        <View style={styles.progressHeader}>
                            <Typography variant="micro" style={{ fontWeight: '700', color: colors.textPrimary }}>PROGRESSION VOYAGEUR</Typography>
                            <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700' }}>PLATINE À 85%</Typography>
                        </View>

                        <View style={[styles.progressBarBg, { backgroundColor: colors.border + '40' }]}>
                            <LinearGradient
                                colors={[colors.primary, '#34D399']}

                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[styles.progressBarFill, { width: '85%' }]}
                            />
                        </View>
                        <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 8 }}>
                            Encore 5 voyages pour atteindre le statut Platine !
                        </Typography>
                    </View>
                </View>

                {/* 3. Menu Sections */}
                <View style={styles.menuContainer}>
                    {menuSections?.map((section, idx) => (
                        <View key={idx} style={styles.section}>
                            <Typography variant="captionBold" color={colors.textMuted} style={styles.sectionTitle}>
                                {section.title.toUpperCase()}
                            </Typography>
                            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'rgba(255, 255, 255, 0.4)' }]}>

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
                                            <Typography variant="bodyMedium" style={[styles.menuLabel, { color: colors.textPrimary }]}>{item.label}</Typography>

                                            {item.type === 'switch' ? (
                                                <Switch
                                                    value={item.value}
                                                    onValueChange={item.onToggle}
                                                    trackColor={{ false: isDark ? colors.border : '#E2E8F0', true: colors.primary }}
                                                    thumbColor={colors.white}
                                                />
                                            ) : (
                                                <ChevronRight size={18} color={colors.border} />
                                            )}
                                        </TouchableOpacity>
                                        {iidx < section.items.length - 1 && <View style={[styles.itemDivider, { backgroundColor: colors.border + '40' }]} />}

                                    </View>
                                ))}
                            </View>
                        </View>
                    ))}
                </View>

                {/* 4. Logout & Footer */}
                <View style={styles.footerActions}>
                    <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: colors.danger + '15', borderColor: colors.danger + '30' }]} onPress={handleLogout}>
                        <LogOut size={20} color={colors.danger} />
                        <Typography variant="bodyMedium" color={colors.danger} style={{ marginLeft: 12, fontWeight: '700' }}>
                            Déconnexion
                        </Typography>
                    </TouchableOpacity>


                    <View style={styles.trustBadge}>
                        <ShieldCheck size={16} color={colors.success} />
                        <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 6 }}>
                            Compte vérifié & sécurisé par RohWinBghit
                        </Typography>
                    </View>

                    <Typography variant="micro" color={colors.textMuted} align="center" style={styles.version}>
                        Version 2.4.0 (Premium Experience Edition)
                    </Typography>
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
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
        opacity: 1,
    },
    glassOverlay: {
        ...StyleSheet.absoluteFillObject,
        borderBottomLeftRadius: 40,
        borderBottomRightRadius: 40,
        overflow: 'hidden',
        backgroundColor: '#064E3B',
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
        backgroundColor: 'rgba(255,255,255,0.25)',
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
        width: 28,
        height: 28,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
    },


    heroText: {
        marginLeft: spacing.lg,
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    levelCard: {
        marginHorizontal: spacing.xl,
        marginTop: -50,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.lg,
        borderWidth: 1,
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
    },


    levelProgress: {
        borderTopWidth: 1,
        paddingTop: spacing.lg,
    },

    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    progressBarBg: {
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
    },

    progressBarFill: {
        height: '100%',
        borderRadius: 4,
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
        borderRadius: radius.xxl,
        overflow: 'hidden',
        borderWidth: 1,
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
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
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
    textShadow: {
        textShadowColor: 'rgba(0, 0, 0, 0.3)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },
});

export default ProfileScreen;
