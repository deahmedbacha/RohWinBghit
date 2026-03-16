/**
 * CreateTripRequestScreen.tsx
 *
 * A passenger posts a "trip request" (demande de trajet) when no
 * driver offers exist for their route. Drivers are notified via
 * push/in-app. The request is stored via POST /api/trips/request.
 *
 * Pre-filled from SearchResultsScreen params:
 *   initialFrom, initialTo, initialDate, initialSeats
 */

import React, { useState, useCallback } from 'react'
import {
    View, StyleSheet, ScrollView, TouchableOpacity,
    Alert, ActivityIndicator, Platform,
} from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import {
    ArrowLeft, MapPin, Navigation, Calendar,
    Users, Megaphone, CheckCircle,
} from 'lucide-react-native'

import { Typography } from '../../components/common/Typography'
import http from '../../services/http'
import { colors as defaultColors, spacing, radius, shadows } from '../../constants/theme'
import { useTheme } from '../../context/ThemeContext'
import { useMemo } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────

interface Wilaya {
    code: number
    name: string
    name_ar?: string
    latitude?: number
    longitude?: number
}

interface RouteParams {
    initialFrom?: Wilaya
    initialTo?: Wilaya
    initialDate?: string
    initialSeats?: number
}

// ── Main Screen ────────────────────────────────────────────────────────────

const CreateTripRequestScreen = () => {
    const navigation = useNavigation<any>()
    const route = useRoute()
    const insets = useSafeAreaInsets()
    const params = (route.params as RouteParams) ?? {}

    const { colors, isDark } = useTheme()

    const [loading, setLoading] = useState(false)
    const [success, setSuccess] = useState(false)

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        glass: isDark ? 'rgba(30, 41, 59, 0.7)' : 'rgba(255, 255, 255, 0.9)',
        noteBg: isDark ? colors.surfaceElevated : '#FFF8E7',
        noteBorder: isDark ? colors.border : '#FFE082',
    }), [colors, isDark]);

    // Read-only fields pre-filled from search
    const from = params.initialFrom
    const to = params.initialTo
    const date = params.initialDate ?? new Date().toISOString().split('T')[0]
    const seats = params.initialSeats ?? 1

    const formattedDate = new Date(date).toLocaleDateString('fr-DZ', {
        weekday: 'long', day: 'numeric', month: 'long',
    })

    const handleSubmit = useCallback(async () => {
        if (!from || !to) {
            Alert.alert('Informations manquantes', 'Départ et destination sont requis.')
            return
        }

        setLoading(true)
        try {
            await http.post('/trips/request', {
                fromWilayaCode: from.code,
                toWilayaCode: to.code,
                date,
                seats,
            })
            setSuccess(true)
        } catch (err: any) {
            const msg = err?.response?.data?.message ?? 'Une erreur est survenue. Réessayez.'
            Alert.alert('Erreur', msg)
        } finally {
            setLoading(false)
        }
    }, [from, to, date, seats])

    // ── Success state ────────────────────────────────────────────────────

    if (success) {
        return (
            <View style={[styles.successRoot, { paddingTop: insets.top + 24, backgroundColor: D.bg }]}>
                <LinearGradient
                    colors={[D.primary + '15', D.bg]}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.successIcon}>
                    <CheckCircle size={64} color={D.primary} />
                </View>
                <Typography variant="sectionTitle" style={[styles.successTitle, { color: D.text }]}>
                    Demande publiée !
                </Typography>
                <Typography variant="bodyMedium" color={D.muted} style={styles.successSub}>
                    Les conducteurs disponibles pour ce trajet seront notifiés instantanément.
                </Typography>

                <View style={[styles.successCard, { backgroundColor: D.card, borderColor: D.border }]}>
                    <RouteRow from={from?.name ?? '—'} to={to?.name ?? '—'} colors={colors} />
                    <InfoRow label="Date" value={formattedDate} colors={colors} />
                    <InfoRow label="Places" value={`${seats} passager${seats > 1 ? 's' : ''}`} colors={colors} />
                </View>

                <TouchableOpacity
                    style={styles.doneBtn}
                    onPress={() => navigation.navigate('Main')}
                >
                    <LinearGradient
                        colors={[D.primary, '#A01B44']}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                        style={styles.doneBtnGradient}
                    >
                        <Typography variant="bodyMedium" style={styles.doneBtnText}>
                            Retour à l'accueil
                        </Typography>
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        )
    }

    // ── Form state ───────────────────────────────────────────────────────

    return (
        <View style={[styles.root, { paddingTop: insets.top, backgroundColor: D.bg }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: D.bg, borderBottomColor: D.border }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ArrowLeft size={22} color={D.text} />
                </TouchableOpacity>
                <Typography variant="cardTitle" style={[styles.headerTitle, { color: D.text }]}>
                    Publier une demande
                </Typography>
                <View style={{ width: 36 }} />
            </View>

            <ScrollView
                contentContainerStyle={styles.body}
                showsVerticalScrollIndicator={false}
            >
                {/* Hero banner */}
                <LinearGradient
                    colors={[D.primary + '12', D.primary + '04']}
                    style={[styles.heroBanner, { borderColor: D.primary + '20' }]}
                >
                    <View style={[styles.heroIcon, { backgroundColor: D.primary + '15' }]}>
                        <Megaphone size={32} color={D.primary} style={{ transform: [{ rotate: '-10deg' }] }} />
                    </View>
                    <Typography variant="bodyMedium" style={[styles.heroText, { color: D.muted }]}>
                        Aucun conducteur ne propose ce trajet pour le moment.{'\n'}
                        Publiez une demande — la communauté sera alertée.
                    </Typography>
                </LinearGradient>

                {/* Summary card */}
                <View style={[styles.summaryCard, { backgroundColor: D.card, borderColor: D.border }]}>
                    <Typography variant="micro" color={D.muted} style={styles.sectionLabel}>
                        VOTRE TRAJET
                    </Typography>

                    <RouteRow from={from?.name ?? 'Non spécifié'} to={to?.name ?? 'Non spécifié'} colors={colors} />

                    <View style={[styles.divider, { backgroundColor: D.border }]} />

                    <InfoRow
                        icon={<Calendar size={16} color={D.primary} />}
                        label="Date"
                        value={formattedDate}
                        colors={colors}
                    />
                    <InfoRow
                        icon={<Users size={16} color={D.primary} />}
                        label="Places"
                        value={`${seats} passager${seats > 1 ? 's' : ''}`}
                        colors={colors}
                    />
                </View>

                {/* Info note */}
                <View style={[styles.noteCard, { backgroundColor: D.noteBg, borderColor: D.noteBorder }]}>
                    <Typography variant="micro" color={D.muted} style={{ lineHeight: 18 }}>
                        🔔 <Typography variant="micro" style={{ fontWeight: '700', color: D.text }}>Gratuit & instantané.</Typography>{' '}
                        Les conducteurs qui font régulièrement cette route recevront une notification.
                        Vous serez contacté directement sur l'application.
                    </Typography>
                </View>

                {/* Submit */}
                <TouchableOpacity
                    style={styles.submitBtn}
                    onPress={handleSubmit}
                    disabled={loading}
                    activeOpacity={0.85}
                >
                    <LinearGradient
                        colors={[D.primary, '#A01B44']}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                        style={styles.submitGradient}
                    >
                        {loading
                            ? <ActivityIndicator color="#fff" />
                            : <>
                                <Megaphone size={20} color="#fff" />
                                <Typography variant="bodyMedium" style={styles.submitText}>
                                    Publier ma demande
                                </Typography>
                            </>
                        }
                    </LinearGradient>
                </TouchableOpacity>
            </ScrollView>
        </View>
    )
}

// ── Small sub-components ───────────────────────────────────────────────────

const RouteRow = ({ from, to, colors }: { from: string; to: string; colors: any }) => (
    <View style={styles.routeRow}>
        <View style={styles.routePoint}>
            <MapPin size={16} color={colors.primary} />
            <Typography variant="bodyMedium" style={[styles.routeCity, { color: colors.textPrimary }]} numberOfLines={1}>{from}</Typography>
        </View>
        <View style={[styles.routeLine, { backgroundColor: colors.primary + '40' }]} />
        <View style={styles.routePoint}>
            <Navigation size={16} color={colors.primary} />
            <Typography variant="bodyMedium" style={[styles.routeCity, { color: colors.textPrimary }]} numberOfLines={1}>{to}</Typography>
        </View>
    </View>
)

const InfoRow = ({ icon, label, value, colors }: { icon?: React.ReactNode; label: string; value: string; colors: any }) => (
    <View style={styles.infoRow}>
        {icon && <View style={styles.infoIcon}>{icon}</View>}
        <Typography variant="micro" color={colors.textSecondary} style={styles.infoLabel}>{label}</Typography>
        <Typography variant="bodyMedium" style={[styles.infoValue, { color: colors.textPrimary }]}>{value}</Typography>
    </View>
)

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
    },
    backBtn: {
        width: 36, height: 36,
        justifyContent: 'center', alignItems: 'center',
    },
    headerTitle: {
        fontSize: 17, fontWeight: '700',
    },
    body: {
        padding: spacing.lg,
        paddingBottom: 60,
        gap: spacing.lg,
    },

    // Hero
    heroBanner: {
        borderRadius: radius.xl,
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        borderWidth: 1,
    },
    heroIcon: {
        width: 52, height: 52,
        borderRadius: radius.lg,
        justifyContent: 'center', alignItems: 'center',
        flexShrink: 0,
    },
    heroText: {
        flex: 1,
        lineHeight: 20,
        fontWeight: '500',
    },

    // Summary card
    summaryCard: {
        borderRadius: radius.xl,
        padding: spacing.lg,
        borderWidth: 1,
        ...shadows.sm,
    },
    sectionLabel: {
        letterSpacing: 1,
        fontWeight: '700',
        marginBottom: spacing.md,
    },
    routeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.sm,
        gap: spacing.sm,
    },
    routePoint: {
        flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1,
    },
    routeCity: {
        fontWeight: '700', flex: 1,
    },
    routeLine: {
        width: 24, height: 2,
    },
    divider: {
        height: 1, marginVertical: spacing.md,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        gap: spacing.sm,
    },
    infoIcon: { width: 24, alignItems: 'center' },
    infoLabel: { width: 64, fontWeight: '600' },
    infoValue: { flex: 1, fontWeight: '700' },

    // Note
    noteCard: {
        borderRadius: radius.lg,
        padding: spacing.md,
        borderWidth: 1,
    },

    // Submit
    submitBtn: {
        borderRadius: radius.xl,
        overflow: 'hidden',
        ...shadows.md,
    },
    submitGradient: {
        height: 54,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
    },
    submitText: {
        color: '#fff', fontWeight: '800', fontSize: 16,
    },

    // Success
    successRoot: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    successIcon: {
        marginBottom: spacing.xl,
        marginTop: 32,
    },
    successTitle: {
        fontSize: 26,
        fontWeight: '800',
        textAlign: 'center',
        marginBottom: spacing.sm,
    },
    successSub: {
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: spacing.xl,
    },
    successCard: {
        width: '100%',
        borderRadius: radius.xl,
        padding: spacing.lg,
        borderWidth: 1,
        marginBottom: spacing.xl,
        gap: spacing.xs,
    },
    doneBtn: {
        width: '100%',
        borderRadius: radius.xl,
        overflow: 'hidden',
        ...shadows.md,
    },
    doneBtnGradient: {
        height: 54,
        alignItems: 'center',
        justifyContent: 'center',
    },
    doneBtnText: {
        color: '#fff', fontWeight: '800', fontSize: 16,
    },
})

export default CreateTripRequestScreen
