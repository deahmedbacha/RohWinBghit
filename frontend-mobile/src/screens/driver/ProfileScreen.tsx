import React, { useCallback, useState } from 'react';
import {
    StyleSheet,
    View,
    TouchableOpacity,
    ScrollView,
    Switch,
    Platform,
    Dimensions,
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import {
    User,
    Lock,
    CreditCard,
    Bell,
    Moon,
    HelpCircle,
    LogOut,
    Car,
    FileText,
    ShieldCheck,
    Activity,
    Languages,
    Wallet,
    FileCheck,
    ChevronRight,
    Star,
    MapPin,
    Award,
    TrendingUp,
    Camera,
    Gift,
    LifeBuoy,
} from 'lucide-react-native';

import { spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Avatar, Modal, Button } from '../../components/index';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../context/ThemeContext';
import { userApi } from '../../services/user.service';
import { SupportedLanguage } from '../../i18n';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const LANGUAGE_LABEL: Record<SupportedLanguage, string> = {
    fr: 'Français',
    ar: 'العربية',
    en: 'English',
};

const MEMBER_I18N_KEY = {
    nouveau: 'profile.memberNew',
    privilege: 'profile.memberPrivilege',
    or: 'profile.memberGold',
    platine: 'profile.memberPlatine',
} as const;

const DriverProfileScreen = () => {
    const { t, i18n } = useTranslation();
    const { user, logout, updateUser, refreshMe } = useAuthStore();
    const { colors, isDark, themeMode, setThemeMode } = useTheme();
    const navigation = useNavigation<any>();

    const [firstLoad, setFirstLoad] = useState(!user?.membershipLevel);
    const [refreshing, setRefreshing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [notifPending, setNotifPending] = useState(false);
    const [logoutOpen, setLogoutOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    useFocusEffect(
        useCallback(() => {
            (async () => {
                await refreshMe();
                setFirstLoad(false);
            })();
        }, [refreshMe]),
    );

    const onRefresh = async () => {
        setRefreshing(true);
        await refreshMe();
        setRefreshing(false);
    };

    const handlePickAvatar = async () => {
        Haptics.selectionAsync();
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return;
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const asset = result.assets[0];
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('avatar', {
                uri: asset.uri,
                name: `avatar-${Date.now()}.jpg`,
                type: 'image/jpeg',
            } as any);
            const res = await userApi.uploadAvatar(formData);
            const newUrl = res.data?.data?.avatarUrl || res.data?.avatarUrl;
            if (newUrl) updateUser({ avatarUrl: newUrl });
            await refreshMe();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } finally {
            setUploading(false);
        }
    };

    const handleToggleNotifications = async (value: boolean) => {
        if (notifPending) return;
        setNotifPending(true);
        updateUser({ notificationsEnabled: value });
        try {
            await userApi.updatePreferences({ notificationsEnabled: value });
        } catch {
            updateUser({ notificationsEnabled: !value });
        } finally {
            setNotifPending(false);
        }
    };

    const handleToggleTheme = async (value: boolean) => {
        await setThemeMode(value ? 'dark' : 'light');
    };

    const handleNavigate = (screen: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.navigate(screen);
    };

    const handleConfirmLogout = async () => {
        setLoggingOut(true);
        try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            await logout();
        } finally {
            setLoggingOut(false);
            setLogoutOpen(false);
        }
    };

    // ─── Derived data ────────────────────────────────────────────
    const displayName = user?.firstName
        ? `${user.firstName} ${user.lastName || ''}`.trim()
        : 'Conducteur';
    const avatarUri = user?.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}`;
    const membershipKey = user?.membershipLevel || 'nouveau';
    const memberLabel = t(MEMBER_I18N_KEY[membershipKey] || 'profile.memberNew');
    const ratingLabel = !user?.ratingCount
        ? t('profile.stats.noRating')
        : (user.ratingAvg ?? 0).toFixed(1);
    const ridesCount = user?.completedRidesCount ?? 0;
    const progress = Math.max(0, Math.min(1, user?.membershipProgress ?? 0));
    const progressPct = Math.round(progress * 100);
    const tripsToNext = user?.tripsToNext ?? null;
    const nextLevelKey = user?.nextLevel;
    const nextLevelLabel = nextLevelKey ? t(MEMBER_I18N_KEY[nextLevelKey]) : null;
    const langCode = (i18n.language?.split('-')[0] || 'fr') as SupportedLanguage;
    const langLabel = LANGUAGE_LABEL[langCode] || 'Français';
    const notificationsEnabled = user?.notificationsEnabled ?? true;

    // Driver-specific enriched fields from GET /users/me
    const walletBalance = (user as any)?.walletBalance ?? (user as any)?.wallet?.balance ?? 0;
    const todayEarnings = (user as any)?.todayEarnings ?? 0;
    const totalEarnings = (user as any)?.totalEarnings ?? 0;
    const vehiclesCount = (user as any)?.vehiclesCount ?? 0;
    const docsVerified = (user as any)?.documentsVerifiedCount ?? 0;
    const docsTotal = (user as any)?.documentsTotal ?? 0;
    const acceptanceRate = (user as any)?.acceptanceRate ?? 100;

    if (firstLoad && !user) {
        return (
            <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Image
                source={require('../../Image/background.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.15 : 0.08 }]}
                contentFit="cover"
            />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={colors.primary}
                    />
                }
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

                    <View style={styles.headerTop}>
                        <Typography variant="h3" color="white" style={{ fontWeight: '800' }}>
                            Profil Conducteur
                        </Typography>
                    </View>

                    <View style={styles.profileHero}>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handlePickAvatar}
                            disabled={uploading}
                            style={styles.avatarWrapper}
                        >
                            <View style={[styles.avatarGlow, { backgroundColor: colors.primary + '40' }]} />
                            <View style={styles.avatarRing}>
                                <Avatar uri={avatarUri} size="xl" />
                                {uploading && (
                                    <View style={styles.avatarLoading}>
                                        <ActivityIndicator color="white" />
                                    </View>
                                )}
                            </View>
                            <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: 'white' }]}>
                                <Camera size={12} color="white" />
                            </View>
                        </TouchableOpacity>

                        <View style={styles.nameRow}>
                            <Typography
                                variant="h3"
                                color="white"
                                align="center"
                                style={styles.displayName}
                                numberOfLines={2}
                            >
                                {displayName}
                            </Typography>
                            {user?.hasVerifiedIdentity && (
                                <View style={styles.verifiedBadge}>
                                    <ShieldCheck size={14} color="#34D399" fill="rgba(52,211,153,0.18)" />
                                </View>
                            )}
                        </View>

                        {user?.hasVerifiedIdentity && (
                            <Typography variant="micro" color="white" style={{ opacity: 0.85, marginTop: 4 }}>
                                {t('profile.verifiedAccount')}
                            </Typography>
                        )}

                        <View style={styles.memberBadge}>
                            <Star size={11} color="#FBBF24" fill="#FBBF24" />
                            <Typography variant="micro" color="white" style={styles.memberText}>
                                {memberLabel}
                            </Typography>
                        </View>
                    </View>
                </View>

                {/* ── Stats Card — 2×2 Grid ───────────────────────── */}
                <View style={[styles.statsCardOuter]}>
                    <View
                        style={[
                            styles.statsCard,
                            {
                                backgroundColor: colors.card,
                                borderColor: isDark ? colors.border : 'rgba(255,255,255,0.6)',
                            },
                        ]}
                    >
                        <View style={styles.statsGrid}>
                            {/* Row 1 */}
                            <View style={styles.statsGridRow}>
                                <View style={styles.statItem}>
                                    <View style={[styles.statIconBg, { backgroundColor: '#FBBF24' + '18' }]}>
                                        <Star size={14} color="#FBBF24" fill="#FBBF24" />
                                    </View>
                                    <Typography variant="h3" style={{ color: colors.textPrimary, fontWeight: '800' }}>
                                        {String(ratingLabel)}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        {t('profile.stats.rating')}
                                    </Typography>
                                </View>
                                <View style={[styles.statDivider, { backgroundColor: colors.border + '60' }]} />
                                <View style={styles.statItem}>
                                    <View style={[styles.statIconBg, { backgroundColor: colors.primary + '18' }]}>
                                        <MapPin size={14} color={colors.primary} />
                                    </View>
                                    <Typography variant="h3" style={{ color: colors.textPrimary, fontWeight: '800' }}>
                                        {ridesCount}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        Trajets
                                    </Typography>
                                </View>
                            </View>

                            <View style={[styles.statsGridDividerH, { backgroundColor: colors.border + '40' }]} />

                            {/* Row 2 */}
                            <View style={styles.statsGridRow}>
                                <View style={styles.statItem}>
                                    <View style={[styles.statIconBg, { backgroundColor: colors.success + '18' }]}>
                                        <TrendingUp size={14} color={colors.success} />
                                    </View>
                                    <Typography variant="h3" style={{ color: colors.textPrimary, fontWeight: '800' }} numberOfLines={1}>
                                        {totalEarnings > 0 ? `${Math.round(totalEarnings).toLocaleString('fr-DZ')}` : '0'}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        Gains (DA)
                                    </Typography>
                                </View>
                                <View style={[styles.statDivider, { backgroundColor: colors.border + '60' }]} />
                                <View style={styles.statItem}>
                                    <View style={[styles.statIconBg, { backgroundColor: colors.info + '18' }]}>
                                        <Activity size={14} color={colors.info} />
                                    </View>
                                    <Typography variant="h3" style={{ color: colors.textPrimary, fontWeight: '800' }}>
                                        {acceptanceRate}%
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        Acceptation
                                    </Typography>
                                </View>
                            </View>
                        </View>

                        <View style={[styles.progressSection, { borderTopColor: colors.border + '40' }]}>
                            <View style={styles.progressHeader}>
                                <View style={styles.progressLeft}>
                                    <TrendingUp size={14} color={colors.primary} />
                                    <Typography
                                        variant="caption"
                                        style={{ color: colors.textPrimary, fontWeight: '700', marginLeft: 6 }}
                                    >
                                        {nextLevelKey
                                            ? t(MEMBER_I18N_KEY[nextLevelKey]).toUpperCase()
                                            : memberLabel.toUpperCase()}
                                    </Typography>
                                </View>
                                <View style={[styles.progressBadge, { backgroundColor: colors.primary + '15' }]}>
                                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>
                                        {progressPct}%
                                    </Typography>
                                </View>
                            </View>

                            <View style={[styles.progressBarBg, { backgroundColor: colors.border + '30' }]}>
                                <LinearGradient
                                    colors={[colors.primary, '#34D399']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={[styles.progressBarFill, { width: `${progressPct}%` }]}
                                />
                            </View>

                            <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 10 }}>
                                {tripsToNext === null || !nextLevelKey
                                    ? t('profile.progress.maxReached')
                                    : t('profile.progress.toNext', {
                                          count: tripsToNext,
                                          level: nextLevelLabel,
                                      })}
                            </Typography>
                        </View>
                    </View>
                </View>

                {/* ── Referral Card ──────────────────────────────── */}
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleNavigate('Referral')}
                    style={[
                        styles.referralCard,
                        { backgroundColor: colors.primary + '12', borderColor: colors.primary + '30' },
                    ]}
                >
                    <View style={[styles.referralIconBg, { backgroundColor: colors.primary + '20' }]}>
                        <Gift size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Typography variant="body" color={colors.textPrimary} style={{ fontWeight: '800' }}>
                            {t('profile.menu.referral')}
                        </Typography>
                        <Typography variant="micro" color={colors.textSecondary} style={{ marginTop: 2 }}>
                            {user?.referralCode
                                ? `${t('referral.yourCode')}: ${user.referralCode}`
                                : t('profile.menu.referralDesc')}
                        </Typography>
                    </View>
                    <ChevronRight size={18} color={colors.primary} />
                </TouchableOpacity>

                {/* ── Menu: Driver Management (live data subtitles) ── */}
                <View style={styles.menuContainer}>
                    <MenuSection
                        title="Gestion Conducteur"
                        items={[
                            {
                                id: 'Wallet',
                                label: 'Mon Portefeuille',
                                desc: `Solde: ${walletBalance.toLocaleString('fr-DZ')} DZD`,
                                icon: Wallet,
                                color: colors.success,
                            },
                            {
                                id: 'DriverEarnings',
                                label: 'Mes Gains',
                                desc: todayEarnings > 0 ? `Aujourd'hui: +${todayEarnings.toLocaleString('fr-DZ')} DZD` : 'Aucun gain aujourd\'hui',
                                icon: Activity,
                                color: colors.primary,
                            },
                            {
                                id: 'DriverDocuments',
                                label: 'Documents & Assurance',
                                desc: docsTotal > 0 ? `${docsVerified}/${docsTotal} documents vérifiés` : 'Aucun document',
                                icon: FileCheck,
                                color: colors.info || colors.primary,
                            },
                            {
                                id: 'DriverVehicles',
                                label: 'Mes Véhicules',
                                desc: vehiclesCount > 0 ? `${vehiclesCount} véhicule(s) enregistré(s)` : 'Aucun véhicule',
                                icon: Car,
                                color: colors.primary,
                            },
                        ]}
                        onPress={handleNavigate}
                        colors={colors}
                    />

                    <MenuSection
                        title={t('profile.sections.account')}
                        items={[
                            {
                                id: 'EditProfile',
                                label: t('profile.menu.edit'),
                                desc: t('profile.menu.editDesc'),
                                icon: User,
                                color: colors.primary,
                            },
                            {
                                id: 'PaymentMethods',
                                label: t('profile.menu.paymentMethods'),
                                desc: t('profile.menu.paymentMethodsDesc'),
                                icon: CreditCard,
                                color: colors.warning,
                            },
                            {
                                id: 'SecurityPhone',
                                label: t('profile.menu.security'),
                                desc: t('profile.menu.securityDesc'),
                                icon: Lock,
                                color: colors.success,
                            },
                        ]}
                        onPress={handleNavigate}
                        colors={colors}
                    />

                    {/* Préférences */}
                    <View style={styles.sectionBlock}>
                        <Typography
                            variant="caption"
                            style={[styles.sectionTitle, { color: colors.textMuted }]}
                        >
                            {t('profile.sections.preferences').toUpperCase()}
                        </Typography>
                        <View
                            style={[
                                styles.sectionCard,
                                {
                                    backgroundColor: colors.card,
                                    borderColor: isDark ? colors.border + '40' : colors.border,
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.menuItem,
                                    {
                                        borderBottomWidth: StyleSheet.hairlineWidth,
                                        borderBottomColor: colors.border + '50',
                                    },
                                ]}
                            >
                                <View style={[styles.menuIconBg, { backgroundColor: colors.primary + '12' }]}>
                                    <Bell size={18} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Typography
                                        variant="body"
                                        style={{ color: colors.textPrimary, fontWeight: '600' }}
                                    >
                                        {t('profile.menu.notifications')}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        {t('profile.menu.notificationsDesc')}
                                    </Typography>
                                </View>
                                <Switch
                                    value={notificationsEnabled}
                                    onValueChange={handleToggleNotifications}
                                    disabled={notifPending}
                                    trackColor={{ false: colors.border, true: colors.primary }}
                                    thumbColor="white"
                                />
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleNavigate('LanguageSelect')}
                                style={[
                                    styles.menuItem,
                                    {
                                        borderBottomWidth: StyleSheet.hairlineWidth,
                                        borderBottomColor: colors.border + '50',
                                    },
                                ]}
                            >
                                <View style={[styles.menuIconBg, { backgroundColor: colors.primary + '12' }]}>
                                    <Languages size={18} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Typography
                                        variant="body"
                                        style={{ color: colors.textPrimary, fontWeight: '600' }}
                                    >
                                        {t('profile.menu.language')}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        {langLabel}
                                    </Typography>
                                </View>
                                <ChevronRight size={16} color={colors.textMuted} />
                            </TouchableOpacity>

                            <View style={styles.menuItem}>
                                <View style={[styles.menuIconBg, { backgroundColor: '#1E293B' + '12' }]}>
                                    <Moon size={18} color="#1E293B" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Typography
                                        variant="body"
                                        style={{ color: colors.textPrimary, fontWeight: '600' }}
                                    >
                                        {t('profile.menu.theme')}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        {t('profile.menu.themeDesc')}
                                    </Typography>
                                </View>
                                <Switch
                                    value={themeMode === 'dark' || (themeMode === 'system' && isDark)}
                                    onValueChange={handleToggleTheme}
                                    trackColor={{ false: colors.border, true: colors.primary }}
                                    thumbColor="white"
                                />
                            </View>
                        </View>
                    </View>

                    <MenuSection
                        title={t('profile.sections.support')}
                        items={[
                            {
                                id: 'HelpCenter',
                                label: t('profile.menu.help'),
                                desc: t('profile.menu.helpDesc'),
                                icon: HelpCircle,
                                color: colors.textSecondary,
                            },
                            {
                                id: 'ContactSupport',
                                label: t('profile.menu.contactSupport'),
                                desc: t('profile.menu.contactSupportDesc'),
                                icon: LifeBuoy,
                                color: colors.info,
                            },
                            {
                                id: 'TermsLegal',
                                label: t('profile.menu.terms'),
                                desc: t('profile.menu.termsDesc'),
                                icon: FileText,
                                color: colors.textSecondary,
                            },
                        ]}
                        onPress={handleNavigate}
                        colors={colors}
                    />
                </View>

                <View style={styles.logoutContainer}>
                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setLogoutOpen(true)}
                        style={[styles.logoutBtn, { borderColor: colors.danger + '30' }]}
                    >
                        <LogOut size={18} color={colors.danger} />
                        <Typography
                            variant="body"
                            style={{ color: colors.danger, fontWeight: '700', marginLeft: 10 }}
                        >
                            {t('profile.logout')}
                        </Typography>
                    </TouchableOpacity>
                </View>

                <View style={styles.footer}>
                    <Typography variant="micro" color={colors.textMuted} align="center" style={{ opacity: 0.6 }}>
                        RohWinBghit • Driver v2.4.0
                    </Typography>
                </View>
            </ScrollView>

            <Modal
                visible={logoutOpen}
                onClose={() => setLogoutOpen(false)}
                title={t('profile.logoutConfirmTitle')}
                variant="dialog"
            >
                <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                    <View style={[styles.logoutIconBg, { backgroundColor: colors.danger + '15' }]}>
                        <LogOut size={28} color={colors.danger} />
                    </View>
                    <Typography
                        variant="body"
                        color={colors.textSecondary}
                        align="center"
                        style={{ marginTop: spacing.lg, marginBottom: spacing.xl }}
                    >
                        {t('profile.logoutConfirmMessage')}
                    </Typography>
                    <Button
                        title={t('profile.logout')}
                        onPress={handleConfirmLogout}
                        loading={loggingOut}
                        variant="danger"
                        fullWidth
                    />
                </View>
            </Modal>
        </View>
    );
};

// ─── Sub components ──────────────────────────────────────────
interface MenuItemDef {
    id: string;
    label: string;
    desc: string;
    icon: React.ComponentType<{ size?: number; color?: string }>;
    color: string;
}
interface MenuSectionProps {
    title: string;
    items: MenuItemDef[];
    onPress: (id: string) => void;
    colors: any;
}

const MenuSection: React.FC<MenuSectionProps> = ({ title, items, onPress, colors }) => (
    <View style={styles.sectionBlock}>
        <Typography
            variant="caption"
            style={[styles.sectionTitle, { color: colors.textMuted }]}
        >
            {title.toUpperCase()}
        </Typography>
        <View
            style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border + '60' },
            ]}
        >
            {items.map((item, iidx) => (
                <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.6}
                    onPress={() => onPress(item.id)}
                    style={[
                        styles.menuItem,
                        iidx < items.length - 1 && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.border + '50',
                        },
                    ]}
                >
                    <View style={[styles.menuIconBg, { backgroundColor: item.color + '12' }]}>
                        <item.icon size={18} color={item.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Typography
                            variant="body"
                            style={{ color: colors.textPrimary, fontWeight: '600' }}
                        >
                            {item.label}
                        </Typography>
                        <Typography variant="micro" color={colors.textMuted}>
                            {item.desc}
                        </Typography>
                    </View>
                    <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
            ))}
        </View>
    </View>
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    centered: { justifyContent: 'center', alignItems: 'center' },
    scrollContent: { paddingBottom: 100 },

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
    avatarLoading: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 999,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cameraBadge: {
        position: 'absolute',
        bottom: 4,
        right: 4,
        width: 26,
        height: 26,
        borderRadius: 13,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    verifiedBadge: {
        width: 22,
        height: 22,
        borderRadius: 11,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)',
    },
    displayName: {
        fontWeight: '800',
        maxWidth: SCREEN_WIDTH - 120,
    },
    memberBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 20,
    },
    memberText: {
        marginLeft: 5,
        fontWeight: '700',
        letterSpacing: 0.5,
    },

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
    statsGrid: {
        marginBottom: spacing.lg,
    },
    statsGridRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingVertical: spacing.md,
    },
    statsGridDividerH: {
        height: 1,
        marginHorizontal: spacing.md,
        borderRadius: 1,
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
        overflow: 'hidden',
        position: 'relative',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3,
    },

    referralCard: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: spacing.xl,
        marginTop: spacing.xl,
        padding: spacing.lg,
        borderRadius: radius.lg,
        borderWidth: 1,
        ...shadows.sm,
    },
    referralIconBg: {
        width: 44,
        height: 44,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.md,
    },

    menuContainer: {
        paddingHorizontal: spacing.xl,
        marginTop: spacing.xl,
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
    logoutIconBg: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },

    footer: {
        alignItems: 'center',
        marginTop: spacing.xxxl,
        paddingBottom: spacing.xl,
    },
});

export default DriverProfileScreen;
