/**
 * RatingModal.tsx
 * Post-trip bidirectional rating bottom sheet.
 * Fires after payment confirmation for both Passenger→Driver and Driver→Passenger.
 *
 * Usage:
 *   <RatingModal
 *     visible={showRating}
 *     rideId={completedRideId}
 *     reviewee={{ name: 'Yacine', avatarUrl: null, role: 'driver' }}
 *     onDismiss={() => setShowRating(false)}
 *   />
 *
 * Trigger from your payment confirmation handler:
 *   setCompletedRideId(ride.id)
 *   setReviewee({ name: driver.firstName, avatarUrl: driver.avatarUrl, role: 'driver' })
 *   setShowRating(true)
 *
 * Uses project's:
 *   - http (Axios instance with auth interceptor) from services/http
 *   - colors / radius / spacing / shadows from constants/theme
 */

import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
    View, StyleSheet, Modal, TouchableOpacity, TextInput,
    Animated, Keyboard, TouchableWithoutFeedback, ActivityIndicator,
    KeyboardAvoidingView, Platform, Image, Text,
} from 'react-native'
import { colors, radius, spacing, shadows } from '../../constants/theme'
import http from '../../services/http'

// ── Types ──────────────────────────────────────────────────────────────────

export interface RatingReviewee {
    name: string
    avatarUrl: string | null
    role: 'driver' | 'passenger'
}

export interface RatingModalProps {
    visible: boolean
    rideId: string | null
    reviewee: RatingReviewee | null
    onDismiss: () => void
}

// ── Constants ──────────────────────────────────────────────────────────────

const STAR_LABELS: Record<number, string> = {
    1: 'Très mauvais',
    2: 'Mauvais',
    3: 'Correct',
    4: 'Bien',
    5: 'Excellent !',
}

/** Star fill color interpolated from red → green as score increases */
const STAR_COLORS: Record<number, string> = {
    1: '#E74C3C',
    2: '#E67E22',
    3: '#F1C40F',
    4: '#2ECC71',
    5: '#27AE60',
}

// ── StarRow ────────────────────────────────────────────────────────────────

interface StarRowProps {
    score: number
    onPress: (s: number) => void
    disabled: boolean
}

function StarRow({ score, onPress, disabled }: StarRowProps) {
    // One Animated.Value per star for independent bounce animations
    const scales = useRef(
        Array.from({ length: 5 }, () => new Animated.Value(1))
    ).current

    const handlePress = (s: number) => {
        if (disabled) return
        Animated.sequence([
            Animated.timing(scales[s - 1], { toValue: 1.45, duration: 90, useNativeDriver: true }),
            Animated.spring(scales[s - 1], { toValue: 1.0, friction: 4, useNativeDriver: true }),
        ]).start()
        onPress(s)
    }

    const activeColor = score > 0 ? STAR_COLORS[score] : '#444'

    return (
        <View style={starStyles.row}>
            {[1, 2, 3, 4, 5].map(s => (
                <TouchableOpacity
                    key={s}
                    activeOpacity={0.7}
                    onPress={() => handlePress(s)}
                    disabled={disabled}
                    accessibilityLabel={`Note ${s} sur 5`}
                >
                    <Animated.Text
                        style={[
                            starStyles.star,
                            { transform: [{ scale: scales[s - 1] }] },
                            s <= score
                                ? { color: activeColor }
                                : { color: '#2C3E50' },
                        ]}
                    >
                        ★
                    </Animated.Text>
                </TouchableOpacity>
            ))}
        </View>
    )
}

const starStyles = StyleSheet.create({
    row: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginVertical: 10 },
    star: { fontSize: 46 },
})

// ── Avatar ─────────────────────────────────────────────────────────────────

function Avatar({ avatarUrl, name }: { avatarUrl: string | null; name: string }) {
    const initials = name
        .split(' ')
        .slice(0, 2)
        .map(w => w[0]?.toUpperCase() ?? '')
        .join('')

    if (avatarUrl) {
        return <Image source={{ uri: avatarUrl }} style={avatarStyles.img} />
    }
    return (
        <View style={avatarStyles.placeholder}>
            <Text style={avatarStyles.initials}>{initials}</Text>
        </View>
    )
}

const avatarStyles = StyleSheet.create({
    img: {
        width: 72, height: 72, borderRadius: 36,
        borderWidth: 2, borderColor: colors.primary,
    },
    placeholder: {
        width: 72, height: 72, borderRadius: 36,
        backgroundColor: colors.backgroundCard,
        borderWidth: 2, borderColor: colors.border,
        alignItems: 'center', justifyContent: 'center',
    },
    initials: { color: colors.textPrimary, fontSize: 26, fontWeight: '700' },
})

// ── Main Modal ─────────────────────────────────────────────────────────────

export default function RatingModal({ visible, rideId, reviewee, onDismiss }: RatingModalProps) {
    const [score, setScore] = useState(0)
    const [comment, setComment] = useState('')
    const [loading, setLoading] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const slideAnim = useRef(new Animated.Value(500)).current

    // Reset and animate in on each new ride open
    useEffect(() => {
        if (visible) {
            setScore(0)
            setComment('')
            setSubmitted(false)
            setError(null)
            Animated.spring(slideAnim, {
                toValue: 0, useNativeDriver: true,
                friction: 8, tension: 65,
            }).start()
        } else {
            slideAnim.setValue(500)
        }
    }, [visible, rideId])

    const dismiss = useCallback(() => {
        Keyboard.dismiss()
        Animated.timing(slideAnim, {
            toValue: 500, duration: 240, useNativeDriver: true,
        }).start(() => onDismiss())
    }, [onDismiss, slideAnim])

    const handleSubmit = useCallback(async () => {
        if (score === 0) {
            setError('Veuillez sélectionner une note avant de continuer.')
            return
        }
        if (!rideId) return

        try {
            setLoading(true)
            setError(null)
            await http.post('/ratings/ride', {
                rideId,
                score,
                comment: comment.trim() || undefined,
            })
            setSubmitted(true)
            // Auto-dismiss after 2.2s success display
            setTimeout(() => dismiss(), 2200)
        } catch (err: any) {
            const msg = err?.response?.data?.error
                ?? err?.response?.data?.message
                ?? 'Une erreur est survenue. Réessayez.'
            setError(msg)
        } finally {
            setLoading(false)
        }
    }, [score, comment, rideId, dismiss])

    if (!visible || !reviewee) return null

    const roleLabel = reviewee.role === 'driver' ? 'votre chauffeur' : 'votre passager'

    return (
        <Modal
            transparent
            visible={visible}
            animationType="none"
            onRequestClose={dismiss}
            statusBarTranslucent
        >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <View style={styles.overlay}>
                    {/* Tap outside to dismiss */}
                    <TouchableWithoutFeedback onPress={dismiss}>
                        <View style={StyleSheet.absoluteFill} />
                    </TouchableWithoutFeedback>

                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                        style={styles.kavWrap}
                    >
                        <Animated.View
                            style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}
                        >
                            {/* Drag handle */}
                            <View style={styles.handle} />

                            {submitted ? (
                                // ── Success state ─────────────────────────────────────
                                <View style={styles.successWrap}>
                                    <Text style={styles.successIcon}>✅</Text>
                                    <Text style={styles.successTitle}>Merci pour votre avis !</Text>
                                    <Text style={styles.successSub}>
                                        Votre évaluation aide à améliorer la qualité du service.
                                    </Text>
                                </View>
                            ) : (
                                // ── Rating form ───────────────────────────────────────
                                <>
                                    <Text style={styles.title}>Évaluer la course</Text>
                                    <Text style={styles.subtitle}>
                                        Comment s'est passée votre course avec{' '}
                                        <Text style={styles.subtitleBold}>{reviewee.name}</Text>
                                        {', '}{roleLabel} ?
                                    </Text>

                                    {/* Avatar + name */}
                                    <View style={styles.revieweeRow}>
                                        <Avatar avatarUrl={reviewee.avatarUrl} name={reviewee.name} />
                                        <Text style={styles.revieweeName}>{reviewee.name}</Text>
                                        <View style={styles.roleBadge}>
                                            <Text style={styles.roleBadgeText}>
                                                {reviewee.role === 'driver' ? '🚗 Chauffeur' : '👤 Passager'}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Stars */}
                                    <StarRow score={score} onPress={setScore} disabled={loading} />

                                    {/* Dynamic label */}
                                    <Text style={[
                                        styles.starLabel,
                                        score > 0 && { color: STAR_COLORS[score] },
                                    ]}>
                                        {score > 0 ? STAR_LABELS[score] : 'Touchez une étoile'}
                                    </Text>

                                    {/* Comment */}
                                    <TextInput
                                        style={styles.input}
                                        placeholder={`Un commentaire sur ${reviewee.name} ? (facultatif)`}
                                        placeholderTextColor={colors.textMuted}
                                        value={comment}
                                        onChangeText={setComment}
                                        multiline
                                        maxLength={500}
                                        editable={!loading}
                                        returnKeyType="done"
                                        onSubmitEditing={Keyboard.dismiss}
                                        textAlignVertical="top"
                                    />
                                    <Text style={styles.charCount}>{comment.length}/500</Text>

                                    {error && (
                                        <Text style={styles.errorText}>{error}</Text>
                                    )}

                                    {/* Submit */}
                                    <TouchableOpacity
                                        style={[styles.submitBtn, score === 0 && styles.submitBtnDisabled]}
                                        onPress={handleSubmit}
                                        disabled={loading || score === 0}
                                        activeOpacity={0.85}
                                    >
                                        {loading
                                            ? <ActivityIndicator color="#fff" />
                                            : <Text style={styles.submitText}>Envoyer l'évaluation</Text>
                                        }
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={styles.skipBtn}
                                        onPress={dismiss}
                                        disabled={loading}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={styles.skipText}>Passer</Text>
                                    </TouchableOpacity>
                                </>
                            )}
                        </Animated.View>
                    </KeyboardAvoidingView>
                </View>
            </TouchableWithoutFeedback>
        </Modal>
    )
}

// ── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.65)',
        justifyContent: 'flex-end',
    },
    kavWrap: { width: '100%' },
    sheet: {
        backgroundColor: colors.backgroundCard,
        borderTopLeftRadius: radius.xxl ?? 28,
        borderTopRightRadius: radius.xxl ?? 28,
        paddingHorizontal: spacing.xl,
        paddingBottom: Platform.OS === 'ios' ? 44 : 28,
        paddingTop: spacing.sm,
        borderTopWidth: 1,
        borderColor: colors.border,
        ...shadows.xl,
    },
    handle: {
        width: 40, height: 4,
        backgroundColor: colors.border,
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: spacing.lg,
    },

    // Header text
    title: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', textAlign: 'center' },
    subtitle: { color: colors.textMuted, fontSize: 14, textAlign: 'center', marginTop: 6, marginBottom: spacing.lg, lineHeight: 20 },
    subtitleBold: { color: colors.textPrimary, fontWeight: '600' },

    // Reviewee card
    revieweeRow: { alignItems: 'center', marginBottom: spacing.md },
    revieweeName: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 10 },
    roleBadge: {
        backgroundColor: colors.primary + '20',
        borderRadius: radius.full ?? 50,
        paddingHorizontal: 12, paddingVertical: 3,
        marginTop: 4,
    },
    roleBadgeText: { color: colors.primary, fontSize: 12, fontWeight: '600' },

    // Star label
    starLabel: {
        color: colors.textMuted,
        fontSize: 14, textAlign: 'center',
        marginTop: 4, marginBottom: spacing.lg,
        minHeight: 20, fontWeight: '600',
    },

    // Comment input
    input: {
        backgroundColor: colors.backgroundLight,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        color: colors.textPrimary,
        fontSize: 14,
        padding: spacing.md,
        minHeight: 80,
        marginBottom: 4,
    },
    charCount: { color: colors.textMuted, fontSize: 11, textAlign: 'right', marginBottom: spacing.md },

    // Error
    errorText: {
        color: '#E74C3C',
        fontSize: 13, textAlign: 'center',
        marginBottom: spacing.sm, lineHeight: 18,
    },

    // Submit button
    submitBtn: {
        backgroundColor: colors.primary,
        borderRadius: radius.lg,
        paddingVertical: 15,
        alignItems: 'center',
        marginBottom: spacing.sm,
        ...shadows.lg,
    },
    submitBtnDisabled: { opacity: 0.45 },
    submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },

    // Skip
    skipBtn: { alignItems: 'center', paddingVertical: 10 },
    skipText: { color: colors.textMuted, fontSize: 14 },

    // Success state
    successWrap: { alignItems: 'center', paddingVertical: 36 },
    successIcon: { fontSize: 52, marginBottom: 16 },
    successTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: 8 },
    successSub: { color: colors.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
})
