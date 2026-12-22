import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Updates from 'expo-updates';
import { Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { useAuthStore } from '../../../store/authStore';
import { userApi } from '../../../services/user.service';
import { setAppLanguage, SupportedLanguage } from '../../../i18n';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import ScreenHeader from './_shared/ScreenHeader';

const LANGUAGES: Array<{ code: SupportedLanguage; label: string; short: string }> = [
    { code: 'fr', label: 'Français', short: 'FR' },
    { code: 'ar', label: 'العربية', short: 'AR' },
    { code: 'en', label: 'English', short: 'EN' },
];

const LanguageSelectScreen: React.FC = () => {
    const { t, i18n } = useTranslation();
    const { colors } = useTheme();
    const { updateUser } = useAuthStore();
    const [working, setWorking] = useState(false);

    const current = i18n.language as SupportedLanguage;

    const handleSelect = async (lang: SupportedLanguage) => {
        if (working || lang === current) return;
        setWorking(true);
        Haptics.selectionAsync();
        try {
            const rtlChanged = await setAppLanguage(lang);
            updateUser({ language: lang });
            userApi.updatePreferences({ language: lang }).catch(() => {});

            if (rtlChanged) {
                Alert.alert(
                    t('language.title'),
                    t('language.restart'),
                    [
                        {
                            text: t('common.continue'),
                            onPress: async () => {
                                try {
                                    await Updates.reloadAsync();
                                } catch {
                                    // Dev builds without expo-updates native module — no-op
                                }
                            },
                        },
                    ],
                );
            }
        } catch (error) {
            console.error('Language change failed:', error);
        } finally {
            setWorking(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScreenHeader title={t('language.title')} />

            <ScrollView contentContainerStyle={styles.content}>
                <View style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                    {LANGUAGES.map((lang, idx) => {
                        const selected = current === lang.code;
                        return (
                            <TouchableOpacity
                                key={lang.code}
                                activeOpacity={0.7}
                                onPress={() => handleSelect(lang.code)}
                                style={[
                                    styles.row,
                                    idx < LANGUAGES.length - 1 && {
                                        borderBottomWidth: StyleSheet.hairlineWidth,
                                        borderBottomColor: colors.border + '40',
                                    },
                                ]}
                            >
                                <Typography variant="bodyBold" color={colors.textSecondary} style={{ marginRight: spacing.md, width: 28 }}>
                                    {lang.short}
                                </Typography>
                                <Typography
                                    variant="body"
                                    color={colors.textPrimary}
                                    style={{ flex: 1, fontWeight: '700' }}
                                >
                                    {lang.label}
                                </Typography>
                                {selected && (
                                    <View style={[styles.checkBg, { backgroundColor: colors.primary + '15' }]}>
                                        <Check size={18} color={colors.primary} />
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl },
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
    checkBg: {
        width: 32,
        height: 32,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default LanguageSelectScreen;
