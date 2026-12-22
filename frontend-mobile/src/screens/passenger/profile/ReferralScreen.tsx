import React, { useCallback, useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Share,
    RefreshControl,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { Gift, Copy, Share2, UserPlus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';

import { useTheme } from '../../../context/ThemeContext';
import { userApi } from '../../../services/user.service';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import { LoadingState, EmptyState, ErrorState } from '../../../components/common/States';
import ScreenHeader from './_shared/ScreenHeader';

interface ReferralEntry {
    id: string;
    firstName: string;
    lastName: string;
    joinedAt: string;
    rewarded: boolean;
}

interface ReferralInfo {
    code: string | null;
    shareUrl: string;
    rewardsEarned: number;
    rewardsCount: number;
    referrals: ReferralEntry[];
}

const ReferralScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();

    const [info, setInfo] = useState<ReferralInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(false);

    const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
        if (mode === 'initial') setLoading(true);
        else setRefreshing(true);
        setError(false);
        try {
            const res = await userApi.getReferralInfo();
            setInfo(res.data?.data as ReferralInfo);
        } catch (e) {
            console.error('Referral load failed:', e);
            setError(true);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            load('initial');
        }, [load]),
    );

    const handleCopy = async () => {
        if (!info?.code) return;
        await Clipboard.setStringAsync(info.code);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };

    const handleShare = async () => {
        if (!info?.code) return;
        Haptics.selectionAsync();
        try {
            await Share.share({
                message: t('referral.shareMessage', { code: info.code }),
            });
        } catch (e) {
            console.error('Share failed:', e);
        }
    };

    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <ScreenHeader title={t('referral.title')} />
                <LoadingState />
            </View>
        );
    }

    if (error || !info) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <ScreenHeader title={t('referral.title')} />
                <ErrorState message={t('states.retryPrompt')} onRetry={() => load('initial')} />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScreenHeader title={t('referral.title')} />

            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => load('refresh')}
                        tintColor={colors.primary}
                    />
                }
            >
                {/* Hero code card */}
                <View style={[styles.heroCard, { backgroundColor: colors.primary }]}>
                    <View style={styles.heroIconBg}>
                        <Gift size={28} color="white" />
                    </View>
                    <Typography variant="caption" color="white" style={{ opacity: 0.9, marginTop: spacing.md }}>
                        {t('referral.yourCode').toUpperCase()}
                    </Typography>
                    <Typography
                        variant="h1"
                        color="white"
                        style={{ fontWeight: '900', letterSpacing: 4, marginTop: spacing.sm }}
                    >
                        {info.code || '—'}
                    </Typography>
                    <Typography
                        variant="caption"
                        color="white"
                        align="center"
                        style={{ opacity: 0.9, marginTop: spacing.md, paddingHorizontal: spacing.xl }}
                    >
                        {t('referral.reward')}
                    </Typography>

                    <View style={styles.heroActions}>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={handleCopy}
                            style={[styles.heroBtn, { backgroundColor: 'rgba(255,255,255,0.18)' }]}
                        >
                            <Copy size={16} color="white" />
                            <Typography variant="caption" color="white" style={{ fontWeight: '700', marginLeft: 6 }}>
                                {t('common.copy')}
                            </Typography>
                        </TouchableOpacity>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={handleShare}
                            style={[styles.heroBtn, { backgroundColor: 'white' }]}
                        >
                            <Share2 size={16} color={colors.primary} />
                            <Typography
                                variant="caption"
                                color={colors.primary}
                                style={{ fontWeight: '800', marginLeft: 6 }}
                            >
                                {t('referral.shareButton')}
                            </Typography>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Stats row */}
                <View style={styles.statsRow}>
                    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700', letterSpacing: 0.6 }}>
                            {t('referral.earned').toUpperCase()}
                        </Typography>
                        <Typography
                            variant="h2"
                            color={colors.textPrimary}
                            style={{ fontWeight: '800', marginTop: 4 }}
                        >
                            {info.rewardsEarned} DZD
                        </Typography>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700', letterSpacing: 0.6 }}>
                            {t('referral.invitedFriends').toUpperCase()}
                        </Typography>
                        <Typography
                            variant="h2"
                            color={colors.textPrimary}
                            style={{ fontWeight: '800', marginTop: 4 }}
                        >
                            {info.referrals.length}
                        </Typography>
                    </View>
                </View>

                {/* Invited friends list */}
                <Typography
                    variant="caption"
                    color={colors.textMuted}
                    style={{ fontWeight: '700', letterSpacing: 1, marginTop: spacing.xxl, marginBottom: spacing.md }}
                >
                    {t('referral.invitedFriends').toUpperCase()}
                </Typography>

                {info.referrals.length === 0 ? (
                    <EmptyState title={t('referral.noInvites')} />
                ) : (
                    <View style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                        {info.referrals.map((r, idx) => (
                            <View
                                key={r.id}
                                style={[
                                    styles.row,
                                    idx < info.referrals.length - 1 && {
                                        borderBottomWidth: StyleSheet.hairlineWidth,
                                        borderBottomColor: colors.border + '40',
                                    },
                                ]}
                            >
                                <View style={[styles.avatarBg, { backgroundColor: colors.primary + '15' }]}>
                                    <UserPlus size={18} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Typography variant="body" color={colors.textPrimary} style={{ fontWeight: '700' }}>
                                        {r.firstName} {r.lastName}
                                    </Typography>
                                    <Typography variant="micro" color={colors.textMuted}>
                                        {new Date(r.joinedAt).toLocaleDateString()}
                                    </Typography>
                                </View>
                                <View style={[styles.bonusBadge, { backgroundColor: colors.success + '15' }]}>
                                    <Typography
                                        variant="caption"
                                        color={colors.success}
                                        style={{ fontWeight: '800' }}
                                    >
                                        {r.rewarded ? '+200 DZD' : '—'}
                                    </Typography>
                                </View>
                            </View>
                        ))}
                    </View>
                )}

                <Button
                    title={t('referral.shareButton')}
                    onPress={handleShare}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: spacing.xxl }}
                />
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: 140 },
    heroCard: {
        borderRadius: radius.xl,
        padding: spacing.xxl,
        alignItems: 'center',
        ...shadows.md,
    },
    heroIconBg: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.18)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    heroActions: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xl,
    },
    heroBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: radius.md,
    },
    statsRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xl,
    },
    statCard: {
        flex: 1,
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.lg,
        ...shadows.sm,
    },
    listCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        overflow: 'hidden',
        ...shadows.sm,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
    },
    avatarBg: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.md,
    },
    bonusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.md,
    },
});

export default ReferralScreen;
