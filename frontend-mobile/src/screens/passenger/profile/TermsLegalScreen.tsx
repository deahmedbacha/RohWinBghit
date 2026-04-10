import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FileText, Shield } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import ScreenHeader from './_shared/ScreenHeader';

type TabKey = 'cgu' | 'privacy';

const TermsLegalScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const [tab, setTab] = useState<TabKey>('cgu');

    const handleSelectTab = (next: TabKey) => {
        if (next === tab) return;
        Haptics.selectionAsync();
        setTab(next);
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScreenHeader title={t('terms.title')} />

            <View style={[styles.tabBar, { backgroundColor: colors.surfaceElevated, borderColor: colors.border + '40' }]}>
                {(['cgu', 'privacy'] as TabKey[]).map((key) => {
                    const active = tab === key;
                    const Icon = key === 'cgu' ? FileText : Shield;
                    return (
                        <TouchableOpacity
                            key={key}
                            activeOpacity={0.8}
                            onPress={() => handleSelectTab(key)}
                            style={[
                                styles.tabBtn,
                                active && { backgroundColor: colors.card, ...shadows.sm },
                            ]}
                        >
                            <Icon size={16} color={active ? colors.primary : colors.textSecondary} />
                            <Typography
                                variant="caption"
                                color={active ? colors.primary : colors.textSecondary}
                                style={{ fontWeight: '800', marginLeft: spacing.sm }}
                            >
                                {t(`terms.tabs.${key}`)}
                            </Typography>
                        </TouchableOpacity>
                    );
                })}
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <Typography
                    variant="h2"
                    color={colors.textPrimary}
                    style={{ fontWeight: '800', marginBottom: spacing.lg }}
                >
                    {t(`terms.${tab}.title`)}
                </Typography>
                <Typography
                    variant="body"
                    color={colors.textSecondary}
                    style={{ lineHeight: 24 }}
                >
                    {t(`terms.${tab}.body`)}
                </Typography>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    tabBar: {
        flexDirection: 'row',
        marginHorizontal: spacing.xl,
        marginTop: spacing.md,
        padding: 4,
        borderRadius: radius.lg,
        borderWidth: 1,
        gap: 4,
    },
    tabBtn: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 12,
        borderRadius: radius.md,
    },
    content: {
        padding: spacing.xl,
        paddingBottom: spacing.xxxl * 2,
    },
});

export default TermsLegalScreen;
