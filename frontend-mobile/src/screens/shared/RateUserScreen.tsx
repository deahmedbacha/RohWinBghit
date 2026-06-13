import React, { useState, useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert, Platform, KeyboardAvoidingView, TextInput, ActivityIndicator } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Star, CheckCircle2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Typography, Button, Card } from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { reviewsApi } from '../../services/api';

type Params = {
    bookingId: string;
    reviewee: { id: string; name?: string; photo?: string | null; role: 'driver' | 'passenger' };
};

const RATING_LABELS: Record<number, string> = {
    1: 'Très décevant',
    2: 'Décevant',
    3: 'Correct',
    4: 'Très bien',
    5: 'Excellent !',
};

/**
 * Mutual post-trip rating: the passenger rates the driver (with comment,
 * shown publicly on the driver's profile) and the driver rates the
 * passenger. One review per booking per reviewer, enforced server-side.
 */
const RateUserScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const queryClient = useQueryClient();
    const { bookingId, reviewee } = (route.params || {}) as Params;
    const isDriverTarget = reviewee?.role === 'driver';

    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');

    // Already rated / not ratable yet → show the state instead of the form
    const { data: canReview, isLoading: checkingEligibility } = useQuery({
        queryKey: ['can-review', bookingId],
        queryFn: async () => {
            const res = await reviewsApi.getCanReview(bookingId);
            return res.data?.data?.canReview ?? true;
        },
        enabled: !!bookingId,
    });

    const submitMutation = useMutation({
        mutationFn: () => reviewsApi.create({
            booking_id: bookingId,
            rating,
            comment: comment.trim() || undefined,
        }),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['can-review', bookingId] });
            queryClient.invalidateQueries({ queryKey: ['userReviews', reviewee?.id] });
            Alert.alert('Merci ! ⭐', 'Votre évaluation a été enregistrée.', [
                { text: 'OK', onPress: () => navigation.goBack() },
            ]);
        },
        onError: (e: any) => {
            const code = e?.response?.data?.errors?.code;
            if (code === 'ALREADY_REVIEWED') {
                Alert.alert('Déjà noté', 'Vous avez déjà évalué ce trajet.', [
                    { text: 'OK', onPress: () => navigation.goBack() },
                ]);
                return;
            }
            Alert.alert('Erreur', e?.response?.data?.message || "Impossible d'envoyer l'évaluation.");
        },
    });

    const handleSubmit = () => {
        if (rating === 0) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Note requise', 'Sélectionnez un nombre d\'étoiles.');
            return;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        submitMutation.mutate();
    };

    const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <ChevronLeft size={24} color={colors.primary} />
                </TouchableOpacity>
                <Typography variant="h3">
                    {isDriverTarget ? 'Noter le conducteur' : 'Noter le passager'}
                </Typography>
                <View style={{ width: 40 }} />
            </View>

            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                    {/* Who you're rating */}
                    <View style={styles.userBox}>
                        {reviewee?.photo ? (
                            <Image source={{ uri: reviewee.photo }} style={styles.avatar} contentFit="cover" />
                        ) : (
                            <View style={[styles.avatar, { backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center' }]}>
                                <Typography variant="h2" color={colors.primary}>
                                    {(reviewee?.name || '?').charAt(0).toUpperCase()}
                                </Typography>
                            </View>
                        )}
                        <Typography variant="h3" style={{ marginTop: 12 }}>{reviewee?.name || (isDriverTarget ? 'Conducteur' : 'Passager')}</Typography>
                        <Typography variant="caption" color={colors.textSecondary}>
                            Comment s'est passé votre trajet ?
                        </Typography>
                    </View>

                    {checkingEligibility ? (
                        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
                    ) : canReview === false ? (
                        <Card variant="outlined" style={styles.doneCard}>
                            <CheckCircle2 size={42} color={colors.primary} />
                            <Typography variant="bodyBold" style={{ marginTop: 10 }}>Trajet déjà évalué</Typography>
                            <Typography variant="caption" color={colors.textSecondary} align="center" style={{ marginTop: 4 }}>
                                Vous avez déjà laissé votre note pour ce trajet — merci !
                            </Typography>
                        </Card>
                    ) : (
                        <>
                            {/* Stars */}
                            <View style={styles.starsRow}>
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <TouchableOpacity
                                        key={n}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            setRating(n);
                                        }}
                                        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                                    >
                                        <Star
                                            size={44}
                                            color={n <= rating ? '#F59E0B' : colors.border}
                                            fill={n <= rating ? '#F59E0B' : 'transparent'}
                                        />
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <Typography variant="bodyBold" align="center" color={rating > 0 ? colors.textPrimary : colors.textMuted} style={{ marginTop: 10, height: 22 }}>
                                {rating > 0 ? RATING_LABELS[rating] : 'Touchez une étoile'}
                            </Typography>

                            {/* Comment — public on the reviewee's profile */}
                            <View style={{ marginTop: 28 }}>
                                <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                                    {isDriverTarget ? 'COMMENTAIRE (VISIBLE SUR SON PROFIL)' : 'COMMENTAIRE (OPTIONNEL)'}
                                </Typography>
                                <TextInput
                                    style={[styles.commentInput, {
                                        backgroundColor: isDark ? colors.surfaceElevated : '#FFF',
                                        borderColor: colors.border,
                                        color: colors.textPrimary,
                                    }]}
                                    placeholder={isDriverTarget
                                        ? 'Conduite, ponctualité, ambiance... Aidez les autres passagers !'
                                        : 'Ponctualité, respect...'}
                                    placeholderTextColor={colors.textMuted}
                                    value={comment}
                                    onChangeText={setComment}
                                    multiline
                                    maxLength={1000}
                                    textAlignVertical="top"
                                />
                                <Typography variant="micro" color={colors.textMuted} align="right" style={{ marginTop: 4 }}>
                                    {comment.length}/1000
                                </Typography>
                            </View>

                            <Button
                                label="Envoyer l'évaluation"
                                onPress={handleSubmit}
                                loading={submitMutation.isPending}
                                fullWidth
                                size="lg"
                                style={{ marginTop: 24 }}
                            />
                        </>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
};

const getStyles = (colors: any, isDark: boolean) => StyleSheet.create({
    container: { flex: 1 },
    header: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: colors.surface,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    scroll: { padding: spacing.xl, paddingBottom: 60 },
    userBox: { alignItems: 'center', marginTop: 10, marginBottom: 24 },
    avatar: { width: 84, height: 84, borderRadius: 42 },
    starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 10 },
    label: { letterSpacing: 0.5, marginBottom: 10, marginLeft: 4 },
    commentInput: {
        borderWidth: 1.5,
        borderRadius: 16,
        padding: 14,
        minHeight: 110,
        fontSize: 15,
    },
    doneCard: { alignItems: 'center', padding: 30, marginTop: 20 },
});

export default RateUserScreen;
