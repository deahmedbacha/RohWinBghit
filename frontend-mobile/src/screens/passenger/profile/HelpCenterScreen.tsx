import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    LayoutAnimation,
    Platform,
    UIManager,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
    ChevronDown,
    ChevronUp,
    CalendarCheck,
    CreditCard,
    ShieldCheck,
    Lock,
    LifeBuoy,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import ScreenHeader from './_shared/ScreenHeader';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Category = {
    key: 'bookings' | 'payments' | 'verification' | 'security';
    icon: React.ComponentType<{ size?: number; color?: string }>;
    faqKeys: number[];
};

const CATEGORIES: Category[] = [
    { key: 'bookings', icon: CalendarCheck, faqKeys: [1, 2] },
    { key: 'payments', icon: CreditCard, faqKeys: [3, 4, 5] },
    { key: 'verification', icon: ShieldCheck, faqKeys: [6, 7] },
    { key: 'security', icon: Lock, faqKeys: [8, 9, 10] },
];

const HelpCenterScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const navigation = useNavigation<any>();

    const [expanded, setExpanded] = useState<number | null>(null);

    const toggle = (index: number) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        Haptics.selectionAsync();
        setExpanded((prev) => (prev === index ? null : index));
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScreenHeader title={t('help.title')} />

            <ScrollView contentContainerStyle={styles.content}>
                {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    return (
                        <View key={cat.key} style={{ marginBottom: spacing.xxl }}>
                            <View style={styles.categoryHeader}>
                                <View style={[styles.catIconBg, { backgroundColor: colors.primary + '15' }]}>
                                    <Icon size={18} color={colors.primary} />
                                </View>
                                <Typography
                                    variant="bodyBold"
                                    color={colors.textPrimary}
                                    style={{ fontWeight: '800', letterSpacing: 0.3 }}
                                >
                                    {t(`help.categories.${cat.key}`)}
                                </Typography>
                            </View>

                            <View style={[styles.faqCard, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                                {cat.faqKeys.map((n, idx) => {
                                    const isOpen = expanded === n;
                                    const question = t(`help.faq.q${n}`);
                                    const answer = t(`help.faq.a${n}`);
                                    return (
                                        <View key={n}>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                onPress={() => toggle(n)}
                                                style={styles.faqRow}
                                            >
                                                <Typography
                                                    variant="body"
                                                    color={colors.textPrimary}
                                                    style={{ flex: 1, fontWeight: '700', marginRight: spacing.md }}
                                                >
                                                    {question}
                                                </Typography>
                                                {isOpen ? (
                                                    <ChevronUp size={18} color={colors.textSecondary} />
                                                ) : (
                                                    <ChevronDown size={18} color={colors.textSecondary} />
                                                )}
                                            </TouchableOpacity>
                                            {isOpen && (
                                                <View style={styles.answerWrap}>
                                                    <Typography
                                                        variant="body"
                                                        color={colors.textSecondary}
                                                        style={{ lineHeight: 22 }}
                                                    >
                                                        {answer}
                                                    </Typography>
                                                </View>
                                            )}
                                            {idx < cat.faqKeys.length - 1 && (
                                                <View
                                                    style={[
                                                        styles.divider,
                                                        { backgroundColor: colors.border + '30' },
                                                    ]}
                                                />
                                            )}
                                        </View>
                                    );
                                })}
                            </View>
                        </View>
                    );
                })}

                <View style={[styles.contactCard, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '30' }]}>
                    <View style={[styles.contactIconBg, { backgroundColor: colors.primary + '20' }]}>
                        <LifeBuoy size={26} color={colors.primary} />
                    </View>
                    <Typography
                        variant="body"
                        color={colors.textPrimary}
                        align="center"
                        style={{ fontWeight: '700', marginTop: spacing.md }}
                    >
                        {t('help.contactCta')}
                    </Typography>
                    <Button
                        title={t('help.contactButton')}
                        onPress={() => navigation.navigate('ContactSupport')}
                        variant="primary"
                        fullWidth
                        style={{ marginTop: spacing.lg }}
                    />
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: spacing.xxxl * 2 },
    categoryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    catIconBg: {
        width: 32,
        height: 32,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.md,
    },
    faqCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        overflow: 'hidden',
        ...shadows.sm,
    },
    faqRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.lg,
    },
    answerWrap: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.lg,
        marginTop: -spacing.sm,
    },
    divider: {
        height: StyleSheet.hairlineWidth,
        marginHorizontal: spacing.lg,
    },
    contactCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.xl,
        alignItems: 'center',
        marginTop: spacing.md,
    },
    contactIconBg: {
        width: 56,
        height: 56,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default HelpCenterScreen;
