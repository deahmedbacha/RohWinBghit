import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TextInput,
    Alert,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { LifeBuoy } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { supportApi } from '../../../services/support.service';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import ScreenHeader from './_shared/ScreenHeader';

const ContactSupportScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const navigation = useNavigation<any>();

    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const canSubmit = subject.trim().length >= 10 && message.trim().length >= 20;

    const handleSubmit = async () => {
        if (!canSubmit || submitting) return;
        setSubmitting(true);
        try {
            await supportApi.createTicket(subject.trim(), message.trim());
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert(t('common.success'), t('contact.success'), [
                { text: t('common.continue'), onPress: () => navigation.goBack() },
            ]);
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(t('common.error'), error?.response?.data?.message || 'Submit failed');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <ScreenHeader title={t('contact.title')} />

            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <View style={[styles.heroCard, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '30' }]}>
                    <View style={[styles.heroIconBg, { backgroundColor: colors.primary + '20' }]}>
                        <LifeBuoy size={28} color={colors.primary} />
                    </View>
                    <Typography
                        variant="body"
                        color={colors.textSecondary}
                        align="center"
                        style={{ marginTop: spacing.md, lineHeight: 22 }}
                    >
                        {t('help.contactCta')}
                    </Typography>
                </View>

                <Typography variant="micro" color={colors.textMuted} style={styles.label}>
                    {t('contact.subject').toUpperCase()}
                </Typography>
                <TextInput
                    value={subject}
                    onChangeText={setSubject}
                    placeholder={t('contact.subject')}
                    placeholderTextColor={colors.textMuted}
                    maxLength={200}
                    style={[
                        styles.input,
                        { color: colors.textPrimary, backgroundColor: colors.card, borderColor: colors.border + '40' },
                    ]}
                />

                <Typography variant="micro" color={colors.textMuted} style={[styles.label, { marginTop: spacing.xl }]}>
                    {t('contact.message').toUpperCase()}
                </Typography>
                <TextInput
                    value={message}
                    onChangeText={setMessage}
                    placeholder={t('contact.messagePlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    multiline
                    textAlignVertical="top"
                    maxLength={2000}
                    style={[
                        styles.input,
                        styles.textarea,
                        { color: colors.textPrimary, backgroundColor: colors.card, borderColor: colors.border + '40' },
                    ]}
                />
                <Typography
                    variant="micro"
                    color={colors.textMuted}
                    align="right"
                    style={{ marginTop: 4 }}
                >
                    {message.length}/2000
                </Typography>

                <Button
                    title={t('contact.submit')}
                    onPress={handleSubmit}
                    loading={submitting}
                    disabled={!canSubmit}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: spacing.xxl }}
                />
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: 140 },
    heroCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.xl,
        alignItems: 'center',
        marginBottom: spacing.xxl,
    },
    heroIconBg: {
        width: 56,
        height: 56,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    label: {
        fontWeight: '700',
        letterSpacing: 0.8,
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderRadius: radius.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: 14,
        fontSize: 16,
        fontWeight: '600',
        ...shadows.sm,
    },
    textarea: {
        minHeight: 160,
        paddingTop: 14,
    },
});

export default ContactSupportScreen;
