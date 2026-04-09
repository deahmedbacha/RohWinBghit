import React, { useState } from 'react';
import {
    StyleSheet,
    View,
    TouchableOpacity,
    ScrollView,
    Switch,
    Alert,
    Platform,
    Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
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
    ChevronRight,
    FileText,
    ShieldCheck,
    Settings,
    History,
    Languages,
    Wallet,
    Star,
    Award,
    TrendingUp,
    MapPin,
} from 'lucide-react-native';
import { colors as defaultColors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../context/ThemeContext';
import { Card, Button, Avatar, Badge, ListItem, Section } from '../../components/index';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PROGRESS_PERCENT = 85;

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
                'Deconnexion',
                'Voulez-vous vraiment vous deconnecter ?',
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Deconnexion', style: 'destructive', onPress: () => logout() }
                ]
            );
        }
    };

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : 'Passager';

    const menuSections = [
        {
            title: 'Mon Activite',
            items: [
                { id: 'bookings', label: 'Mes Reservations', icon: Wallet, color: colors.primary },
                { id: 'history', label: 'Historique des trajets', icon: History, color: colors.info },
            ]
        },
        {
            title: 'Compte & Securite',
            items: [
                { id: 'edit', label: 'Modifier le profil', icon: User, color: colors.primary },
                { id: 'payments', label: 'Moyens de paiement', icon: CreditCard, color: colors.warning },
                { id: 'security', label: 'Securite & Mot de passe', icon: Lock, color: colors.success },
            ]
        },
        {
            title: 'Preferences',
            items: [
                { id: 'notifs', label: 'Notifications', icon: Bell, type: 'switch' as const, value: notifications, onToggle: setNotifications, color: colors.primary },
                { id: 'lang', label: 'Langue (Francais)', icon: Languages, color: colors.primary },
                { id: 'theme', label: 'Mode sombre', icon: Moon, type: 'switch' as const, value: isDark, onToggle: toggleTheme, color: '#1E293B' },
            ]
        },
        {
            title: 'Assistance',
            items: [
                { id: 'help', label: 'Centre d\'aide', icon: HelpCircle, color: colors.textSecondary },
                { id: 'terms', label: 'Conditions & Legal', icon: FileText, color: colors.textSecondary },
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

    const stats = [
        { value: '4.8', label: 'Note', icon: Star, iconColor: '#FBBF24' },
        { value: '32', label: 'Voyages', icon: MapPin, iconColor: colors.primary },
        { value: 'Or', label: 'Niveau', icon: Award, iconColor: '#F59E0B' },
    ];

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Subtle background pattern */}
            <Image
                source={require('../../Image/background.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.15 : 0.08 }]}
                contentFit="cover"
            />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* ── Header ────────────────────────────────────── */}
                <View style={styles.headerContainer}>
                    <Image
                        source={require('../../Image/full_page_zellige_background_image.png')}
                        style={[StyleSheet.absoluteFill, { opacity: 0.12 }]}
                        contentFit="cover"
                    />
                    <LinearGradient
                        colors={[colors.primary, colors.primaryDark, 'rgba(0,0,0,0.5)']}
                        locations={[0, 0.6, 1]}
                        style={StyleSheet.absoluteFill}
                    />

                    {/* Top bar */}
                    <View style={styles.headerTop}>
                        <Typography variant="h3" color="white" style={{ fontWeight: '800' }}>
                            Mon Profil
                        </Typography>
                        <TouchableOpacity
                            style={styles.settingsBtn}
                            activeOpacity={0.7}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <Settings size={20} color="white" />
                        </TouchableOpacity>
                    </View>

                    {/* Centered avatar + name */}
                    <View style={styles.profileHero}>
                        <View style={styles.avatarWrapper}>
                            <View style={[styles.avatarGlow, { backgroundColor: colors.primary + '40' }]} />
                            <View style={styles.avatarRing}>
                                <Avatar
                                    uri={user?.avatarUrl || `https://ui-avatars.com/api/?name=${displayName}`}
                                    size="xl"
                                />
                            </View>
                        </View>

                        <Typography
                            variant="h3"
                            color="white"
                            align="center"
                            style={styles.displayName}
                            numberOfLines={2}
                        >
                            {displayName}
                        </Typography>

                        <View style={styles.memberBadge}>
                            <Star size={11} color="#FBBF24" fill="#FBBF24" />
                            <Typography variant="micro" color="white" style={styles.memberText}>
                                Membre Privilege
                            </Typography>
                        </View>
                    </View>
                </View>

                {/* ── Stats Card (Glassmorphic) ──────────────────── */}
                <View style={styles.statsCardOuter}>
                    <BlurBox
                        intensity={40}
                        tint={isDark ? 'dark' : 'light'}
                        fallbackColor={isDark ? 'rgba(39,39,42,0.95)' : 'rgba(255,255,255,0.95)'}
                        style={[
                            styles.statsCard,
                            {
                                borderColor: isDark ? colors.border : 'rgba(255,255,255,0.6)',
                            },
                        ]}
                    >
                        <View style={styles.statsRow}>
                            {stats.map((stat, i) => (
                                <React.Fragment key={stat.label}>
                                    {i > 0 && (
                                        <View style={[styles.statDivider, { backgroundColor: colors.border + '60' }]} />
                                    )}
                                    <View style={styles.statItem}>
                                        <View style={[styles.statIconBg, { backgroundColor: stat.iconColor + '18' }]}>
                                            <stat.icon size={14} color={stat.iconColor} fill={stat.label === 'Note' ? stat.iconColor : undefined} />
                                        </View>
                                        <Typography variant="h3" style={{ color: colors.textPrimary, fontWeight: '800' }}>
                                            {stat.value}
                                        </Typography>
                                        <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2 }}>
                                            {stat.label}
                                        </Typography>
                                    </View>
                                </React.Fragment>
                            ))}
                        </View>

                        {/* Progress section */}
                        <View style={[styles.progressSection, { borderTopColor: colors.border + '40' }]}>
                            <View style={styles.progressHeader}>
                                <View style={styles.progressLeft}>
                                    <TrendingUp size={14} color={colors.primary} />
                                    <Typography variant="caption" style={{ color: colors.textPrimary, fontWeight: '700', marginLeft: 6 }}>
                                        Progression
                                    </Typography>
                                </View>
                                <View style={[styles.progressBadge, { backgroundColor: colors.primary + '15' }]}>
                                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>
                                        PLATINE {PROGRESS_PERCENT}%
                                    </Typography>
                                </View>
                            </View>

                            <View style={[styles.progressBarBg, { backgroundColor: colors.border + '30' }]}>
                                <LinearGradient
                                    colors={[colors.primary, '#34D399']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={[styles.progressBarFill, { width: `${PROGRESS_PERCENT}%` }]}
                                />
                                {/* Glow dot at the end */}
                                <View style={[styles.progressDot, { left: `${PROGRESS_PERCENT - 1}%`, backgroundColor: '#34D399' }]}>
                                    <View style={[styles.progressDotInner, { backgroundColor: '#34D399' }]} />
                                </View>
                            </View>

                            <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 10 }}>
                                Encore 5 voyages pour le statut Platine
                            </Typography>
                        </View>
                    </BlurBox>
                </View>

                {/* ── Menu Sections ──────────────────────────────── */}
                <View style={styles.menuContainer}>
                    {menuSections.map((section, idx) => (
                        <View key={idx} style={styles.sectionBlock}>
                            <Typography
                                variant="caption"
                                style={[styles.sectionTitle, { color: colors.textMuted }]}
                            >
                                {section.title.toUpperCase()}
                            </Typography>

                            <View style={[
                                styles.sectionCard,
                                {
                                    backgroundColor: colors.card,
                                    borderColor: isDark ? colors.border + '40' : colors.border,
                                },
                            ]}>
                                {section.items.map((item, iidx) => (
                                    <TouchableOpacity
                                        key={item.id}
                                        activeOpacity={item.type === 'switch' ? 1 : 0.6}
                                        onPress={() => item.type !== 'switch' && handleMenuPress(item.id)}
                                        style={[
                                            styles.menuItem,
                                            iidx < section.items.length - 1 && {
                                                borderBottomWidth: StyleSheet.hairlineWidth,
                                                borderBottomColor: colors.border + '50',
                                            },
                                        ]}
                                    >
                                        <View style={[styles.menuIconBg, { backgroundColor: item.color + '12' }]}>
                                            <item.icon size={18} color={item.color} />
                                        </View>

                                        <Typography
                                            variant="body"
                                            style={{ flex: 1, color: colors.textPrimary, fontWeight: '600' }}
                                        >
                                            {item.label}
                                        </Typography>

                                        {item.type === 'switch' ? (
                                            <Switch
                                                value={item.value}
                                                onValueChange={item.onToggle}
                                                trackColor={{ false: colors.border, true: colors.primary }}
                                                thumbColor="white"
                                            />
                                        ) : (
                                            <ChevronRight size={16} color={colors.textMuted} />
                                        )}
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    ))}
                </View>

                {/* ── Logout ─────────────────────────────────────── */}
                <View style={styles.logoutContainer}>
                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleLogout}
                        style={[styles.logoutBtn, { borderColor: colors.danger + '30' }]}
                    >
                        <LogOut size={18} color={colors.danger} />
                        <Typography
                            variant="body"
                            style={{ color: colors.danger, fontWeight: '700', marginLeft: 10 }}
                        >
                            Deconnexion
                        </Typography>
                    </TouchableOpacity>
                </View>

                {/* ── Footer ─────────────────────────────────────── */}
                <View style={styles.footer}>
                    <View style={styles.trustBadge}>
                        <ShieldCheck size={14} color={colors.success} />
                        <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 6 }}>
                            Compte verifie & securise par RohWinBghit
                        </Typography>
                    </View>
                    <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 12, opacity: 0.6 }}>
                        Version 2.4.0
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
        paddingBottom: 100,
    },

    // ── Header ──────────────────────────────────
    headerContainer: {
        paddingTop: Platform.OS === 'ios' ? 60 : 44,
        paddingBottom: 60,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        overflow: 'hidden',
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.xxl,
    },
    settingsBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    profileHero: {
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: 16,
    },
    avatarGlow: {
        position: 'absolute',
        top: -8,
        left: -8,
        right: -8,
        bottom: -8,
        borderRadius: 999,
    },
    avatarRing: {
        borderWidth: 3,
        borderColor: 'rgba(255,255,255,0.3)',
        borderRadius: 999,
        padding: 3,
    },
    displayName: {
        fontWeight: '800',
        maxWidth: SCREEN_WIDTH - 80,
    },
    memberBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
        backgroundColor: 'rgba(255,255,255,0.12)',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 20,
    },
    memberText: {
        marginLeft: 5,
        fontWeight: '700',
        letterSpacing: 0.5,
    },

    // ── Stats Card ──────────────────────────────
    statsCardOuter: {
        marginHorizontal: spacing.xl,
        marginTop: -36,
    },
    statsCard: {
        borderRadius: radius.xl,
        padding: spacing.xl,
        borderWidth: 1,
        overflow: 'hidden',
        ...shadows.md,
    },
    statsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        marginBottom: spacing.lg,
    },
    statItem: {
        alignItems: 'center',
        flex: 1,
    },
    statIconBg: {
        width: 28,
        height: 28,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 6,
    },
    statDivider: {
        width: 1,
        height: 40,
        borderRadius: 1,
    },

    // ── Progress ────────────────────────────────
    progressSection: {
        borderTopWidth: 1,
        paddingTop: spacing.lg,
    },
    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    progressLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    progressBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    progressBarBg: {
        height: 6,
        borderRadius: 3,
        overflow: 'visible',
        position: 'relative',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3,
    },
    progressDot: {
        position: 'absolute',
        top: -4,
        width: 14,
        height: 14,
        borderRadius: 7,
        opacity: 0.3,
        justifyContent: 'center',
        alignItems: 'center',
    },
    progressDotInner: {
        width: 6,
        height: 6,
        borderRadius: 3,
        opacity: 1,
    },

    // ── Menu ────────────────────────────────────
    menuContainer: {
        paddingHorizontal: spacing.xl,
        marginTop: spacing.xxl,
    },
    sectionBlock: {
        marginBottom: spacing.xl,
    },
    sectionTitle: {
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: 10,
        marginLeft: 4,
    },
    sectionCard: {
        borderRadius: radius.lg,
        borderWidth: StyleSheet.hairlineWidth,
        overflow: 'hidden',
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
    },
    menuIconBg: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
    },

    // ── Logout ──────────────────────────────────
    logoutContainer: {
        paddingHorizontal: spacing.xl,
        marginTop: spacing.sm,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        borderRadius: radius.lg,
        borderWidth: 1,
    },

    // ── Footer ──────────────────────────────────
    footer: {
        alignItems: 'center',
        marginTop: spacing.xxxl,
        paddingBottom: spacing.xl,
    },
    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        opacity: 0.6,
    },
});

export default ProfileScreen;
