import React, { useState, useCallback } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
    Platform,
    StatusBar,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    MapPin,
    Navigation,
    Calendar,
    Users,
    Megaphone,
    CheckCircle,
    ChevronLeft,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { 
    Typography, 
    Button, 
    Card, 
} from '../../components/index';
import http from '../../services/http';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

interface Wilaya {
    code: number;
    name: string;
    name_ar?: string;
}

interface RouteParams {
    initialFrom?: Wilaya;
    initialTo?: Wilaya;
    initialDate?: string;
    initialSeats?: number;
}

const CreateTripRequestScreen = () => {
    const nav = useNavigation<any>();
    const route = useRoute();
    const insets = useSafeAreaInsets();
    const params = (route.params as RouteParams) ?? {};

    const { colors: C, isDark } = useTheme();

    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const from = params.initialFrom;
    const to = params.initialTo;
    const date = params.initialDate ?? new Date().toISOString().split('T')[0];
    const seats = params.initialSeats ?? 1;

    const formattedDate = new Date(date).toLocaleDateString('fr-DZ', {
        weekday: 'long', day: 'numeric', month: 'long',
    });

    const handleSubmit = useCallback(async () => {
        if (!from || !to) {
            Alert.alert('Informations manquantes', 'Départ et destination sont requis.');
            return;
        }

        setLoading(true);
        try {
            await http.post('/trips/request', {
                fromWilayaCode: from.code,
                toWilayaCode: to.code,
                date,
                seats,
            });
            setSuccess(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (err: any) {
            const msg = err?.response?.data?.message ?? 'Une erreur est survenue. Réessayez.';
            Alert.alert('Erreur', msg);
        } finally {
            setLoading(false);
        }
    }, [from, to, date, seats]);

    const RouteRow = ({ fromName, toName }: { fromName: string; toName: string }) => (
        <View style={styles.routeRow}>
            <View style={styles.routePoint}>
                <MapPin size={16} color={C.primary} />
                <Typography variant="bodyBold" numberOfLines={1} style={{ marginLeft: 6, flex: 1, color: C.textPrimary }}>{fromName}</Typography>
            </View>
            <View style={{ transform: [{ rotate: '180deg' }], marginHorizontal: spacing.xs }}>
                <ChevronLeft size={16} color={C.textMuted} />
            </View>
            <View style={styles.routePoint}>
                <Navigation size={16} color={C.primary} />
                <Typography variant="bodyBold" numberOfLines={1} style={{ marginLeft: 6, flex: 1, color: C.textPrimary }}>{toName}</Typography>
            </View>
        </View>
    );

    const InfoRow = ({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) => (
        <View style={styles.infoRow}>
            {icon && <View style={styles.infoIcon}>{icon}</View>}
            <Typography variant="micro" style={[styles.infoLabel, { color: C.textSecondary }]}>{label}</Typography>
            <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{value}</Typography>
        </View>
    );

    if (success) {
        return (
            <View style={[styles.successRoot, { paddingTop: insets.top + 40, backgroundColor: C.background }]}>
                <View style={styles.successIcon}>
                    <CheckCircle size={80} color={C.success} strokeWidth={1.5} />
                </View>
                <Typography variant="h2" style={{ color: C.textPrimary, marginBottom: spacing.sm }}>Demande publiée !</Typography>
                <Typography variant="body" align="center" style={{ color: C.textSecondary, marginBottom: spacing.xl, paddingHorizontal: spacing.lg }}>
                    Les conducteurs disponibles pour ce trajet seront notifiés instantanément.
                </Typography>

                <Card style={{ width: '100%', padding: spacing.lg, borderRadius: 24 }}>
                    <RouteRow fromName={from?.name ?? '—'} toName={to?.name ?? '—'} />
                    <View style={[styles.divider, { backgroundColor: C.border }]} />
                    <InfoRow label="Date" value={formattedDate} />
                    <InfoRow label="Places" value={`${seats} passager${seats > 1 ? 's' : ''}`} />
                </Card>

                <View style={{ flex: 1 }} />
                
                <Button
                    label="Retour à l'accueil"
                    onPress={() => nav.navigate('Main')}
                    fullWidth
                    style={{ marginBottom: insets.bottom + 20 }}
                />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

            <View style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
                <TouchableOpacity style={[styles.backBtn, { backgroundColor: C.surface }]} onPress={() => nav.goBack()}>
                    <ChevronLeft size={24} color={C.primary} />
                </TouchableOpacity>
                <Typography variant="h4" style={{ color: C.textPrimary }}>Publier une demande</Typography>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView
                contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 100 }]}
                showsVerticalScrollIndicator={false}
            >
                <Card style={styles.heroBanner}>
                    <View style={[styles.heroIcon, { backgroundColor: C.primaryLight + '20' }]}>
                        <Megaphone size={28} color={C.primary} />
                    </View>
                    <Typography variant="body" style={{ flex: 1, color: C.textSecondary, lineHeight: 20 }}>
                        Aucun conducteur ne propose ce trajet pour le moment. Publiez une demande — la communauté sera alertée.
                    </Typography>
                </Card>

                <Card style={styles.summaryCard}>
                    <Typography variant="label" style={{ color: C.textMuted, letterSpacing: 1, marginBottom: spacing.md }}>
                        VOTRE TRAJET
                    </Typography>

                    <RouteRow fromName={from?.name ?? 'Non spécifié'} toName={to?.name ?? 'Non spécifié'} />

                    <View style={[styles.divider, { backgroundColor: C.border }]} />

                    <InfoRow
                        icon={<Calendar size={16} color={C.primary} />}
                        label="Date"
                        value={formattedDate}
                                            />
                    <InfoRow
                        icon={<Users size={16} color={C.primary} />}
                        label="Places"
                        value={`${seats} passager${seats > 1 ? 's' : ''}`}
                                            />
                </Card>

                <Card style={[styles.noteCard, { backgroundColor: C.primaryLight + '10', borderColor: C.primaryLight + '30' }]}>
                    <Typography variant="micro" style={{ color: C.textSecondary, lineHeight: 18 }}>
                        🔔 <Typography variant="micro" style={{ fontWeight: '700', color: C.textPrimary }}>Gratuit & instantané.</Typography>{' '}
                        Les conducteurs qui font régulièrement cette route recevront une notification. Vous serez contacté directement sur l'application.
                    </Typography>
                </Card>
            </ScrollView>

            <View style={[styles.footer, { bottom: insets.bottom + 20 }]}>
                <Button
                    label="Publier ma demande"
                    onPress={handleSubmit}
                    loading={loading}
                    fullWidth
                    leftIcon={<Megaphone size={20} color="#FFF" />}
                    size="lg"
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
        borderBottomWidth: 1,
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    scroll: {
        padding: spacing.xl,
        gap: spacing.lg,
    },
    heroBanner: {
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        borderRadius: 20,
    },
    heroIcon: {
        width: 52,
        height: 52,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    summaryCard: {
        padding: spacing.lg,
        borderRadius: 24,
    },
    routeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: spacing.sm,
    },
    routePoint: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    divider: {
        height: 1,
        marginVertical: spacing.md,
        opacity: 0.5,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 4,
    },
    infoIcon: {
        width: 24,
    },
    infoLabel: {
        width: 60,
        fontWeight: '600',
    },
    noteCard: {
        padding: spacing.md,
        borderRadius: 16,
        borderWidth: 1,
    },
    footer: {
        position: 'absolute',
        left: 20,
        right: 20,
    },
    successRoot: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    successIcon: {
        marginBottom: spacing.xl,
    },
});

export default CreateTripRequestScreen;
