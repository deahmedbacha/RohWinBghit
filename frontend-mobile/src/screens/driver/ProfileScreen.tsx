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
import * as Haptics from 'expo-haptics';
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
    Settings,
    MapPin,
    Activity,
    Languages,
    Wallet,
    FileCheck,
    ChevronRight,
    CheckCircle2,
    Star
} from 'lucide-react-native';
import { colors as defaultColors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../context/ThemeContext';
import { Card, Button, Avatar, Badge, ListItem, Section } from '../../components/index';

const DriverProfileScreen = () => {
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

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : 'Conducteur';

    const menuSections = [
        {
            title: 'Gestion Conducteur',
            items: [
                { id: 'wallet', label: 'Mon Portefeuille', icon: Wallet, color: colors.success },
                { id: 'earnings', label: 'Mes Gains', icon: Activity, color: colors.primary },
                { id: 'docs', label: 'Documents & Assurance', icon: FileCheck, color: colors.info || colors.primary },
                { id: 'car', label: 'Mes Véhicules', icon: Car, color: colors.primary },
            ]
        },
        {
            title: 'Compte & Sécurité',
            items: [
                { id: 'edit', label: 'Modifier le profil', icon: User, color: colors.primary },
                { id: 'payments', label: 'Moyens de retrait', icon: CreditCard, color: colors.warning },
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
            case 'car': navigation.navigate('DriverVehicles'); break;
            case 'wallet': navigation.navigate('Wallet'); break;
            case 'docs': navigation.navigate('DriverDocuments'); break;
            case 'earnings': navigation.navigate('DriverEarnings'); break;
            case 'edit': navigation.navigate('EditProfile'); break;
            default: console.log('Press:', itemId);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>

            {/* Premium Background */}
            <Image
                source={require('../../Image/background.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.15 : 0.35 }]}
                contentFit="cover"
            />
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* 1. Profile Header */}
                <View style={[styles.headerContainer, { backgroundColor: colors.primary }]}>
                    <Image
                        source={require('../../Image/full_page_zellige_background_image.png')}
                        style={[StyleSheet.absoluteFill, { opacity: 0.15 }]}
                        contentFit="cover"
                    />
                    <LinearGradient
                        colors={['transparent', 'rgba(0,0,0,0.3)']}
                        style={StyleSheet.absoluteFill}
                    />

                    <View style={styles.headerTop}>
                        <Typography variant="h2" color="white" style={{ fontWeight: '900' }}>Profil Conducteur</Typography>
                        <TouchableOpacity style={styles.settingsBtn}>
                            <Settings size={22} color="white" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.profileHero}>
                        <Avatar
                            uri={user?.avatarUrl}
                            name={displayName}
                            size="xl"
                            showRing
                        />
                        <View style={styles.heroText}>
                            <View style={styles.nameRow}>
                                <Typography variant="h3" color="white" style={{ fontWeight: '800' }}>{displayName}</Typography>
                                <Badge variant="success" label="Vérifié" style={{ marginLeft: 8 }} />
                            </View>
                            <View style={styles.locationRow}>
                                <CheckCircle2 size={12} color="white" />
                                <Typography variant="micro" color="white" style={{ marginLeft: 4, fontWeight: '700' }}>Conducteur Certifié</Typography>
                            </View>
                        </View>
                    </View>
                </View>

                {/* 2. Enhanced Stats Bar */}
                <View style={[styles.levelCard, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'rgba(255, 255, 255, 0.5)' }]}>

                    <View style={styles.statsRow}>
                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle" style={{ color: colors.textPrimary }}>4.9</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Note</Typography>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle" style={{ color: colors.textPrimary }}>124</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Trajets</Typography>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

                        <View style={styles.statItem}>
                            <Typography variant="sectionTitle" style={{ color: colors.textPrimary }}>Pro</Typography>
                            <Typography variant="micro" color={colors.textMuted}>Niveau</Typography>
                        </View>
                    </View>

                    <View style={styles.levelProgress}>
                        <View style={styles.progressHeader}>
                            <Typography variant="micro" style={{ fontWeight: '700', color: colors.textPrimary }}>QUALITÉ DE SERVICE</Typography>
                            <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700' }}>EXCELLENTE À 98%</Typography>
                        </View>

                        <View style={[styles.progressBarBg, { backgroundColor: colors.border + '40' }]}>
                            <LinearGradient
                                colors={[colors.primary, '#34D399']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[styles.progressBarFill, { width: '98%' }]}
                            />
                        </View>
                        <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 8 }}>
                            Votre taux d'acceptation est exceptionnel. Continuez ainsi !
                        </Typography>
                    </View>
                </View>

                {/* 3. Menu Sections */}
                <View style={{ padding: spacing.xl }}>
                    {menuSections?.map((section, idx) => (
                        <Section key={idx} title={section.title}>
                            <Card variant="outlined" style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
                                {section.items?.map((item, iidx) => (
                                    <ListItem
                                        key={item.id}
                                        left={<View style={{ backgroundColor: item.color + '15', padding: 8, borderRadius: 10 }}><item.icon size={20} color={item.color} /></View>}
                                        title={item.label}
                                        onPress={() => item.type !== 'switch' && handleMenuPress(item.id)}
                                        right={item.type === 'switch' ? (
                                            <Switch
                                                value={item.value}
                                                onValueChange={item.onToggle}
                                                trackColor={{ false: colors.border, true: colors.primary }}
                                                thumbColor="white"
                                            />
                                        ) : <ChevronRight size={18} color={colors.border} />}
                                        borderBottom={iidx < section.items.length - 1}
                                    />
                                ))}
                            </Card>
                        </Section>
                    ))}
                </View>

                {/* 4. Logout */}
                <View style={{ paddingHorizontal: spacing.xl, marginBottom: spacing.xxl }}>
                    <Button
                        label="Déconnexion"
                        onPress={handleLogout}
                        variant="danger"
                        leftIcon={<LogOut size={20} color="white" />}
                        size="lg"
                        fullWidth
                    />
                </View>

                <View style={styles.trustBadge}>
                    <ShieldCheck size={16} color={colors.success} />
                    <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 6 }}>
                        Compte vérifié & sécurisé par RohWinBghit
                    </Typography>
                </View>

                <Typography variant="micro" color={colors.textMuted} align="center" style={styles.version}>
                    Version 2.4.0 (Premium Driver Edition)
                </Typography>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingBottom: 40 },
    headerContainer: { height: 260, paddingTop: Platform.OS === 'ios' ? 60 : 40, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden' },
    headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, marginBottom: spacing.xl },
    settingsBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
    profileHero: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl },
    heroText: { marginLeft: spacing.lg },
    nameRow: { flexDirection: 'row', alignItems: 'center' },
    locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    levelCard: { marginHorizontal: spacing.xl, marginTop: -40, borderRadius: radius.xxl, padding: spacing.xl, ...shadows.lg, borderWidth: 1 },
    statsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl },
    statItem: { alignItems: 'center', flex: 1 },
    statDivider: { width: 1, height: 30 },
    levelProgress: { borderTopWidth: 1, paddingTop: spacing.lg },
    progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    progressBarBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4 },
    trustBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', opacity: 0.7 },
    version: { marginTop: spacing.xxl, marginBottom: spacing.lg },
});

export default DriverProfileScreen;
