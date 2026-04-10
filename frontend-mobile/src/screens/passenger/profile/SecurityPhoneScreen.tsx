import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TextInput,
    TouchableOpacity,
    Alert,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Phone, Smartphone, LogOut, ShieldAlert } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../../context/ThemeContext';
import { useAuthStore } from '../../../store/authStore';
import { userApi } from '../../../services/user.service';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import { Modal } from '../../../components/index';
import ScreenHeader from './_shared/ScreenHeader';

const SecurityPhoneScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const navigation = useNavigation<any>();
    const { user, logout } = useAuthStore();

    const [phoneChangeOpen, setPhoneChangeOpen] = useState(false);
    const [newPhone, setNewPhone] = useState('');
    const [sending, setSending] = useState(false);
    const [logoutAllOpen, setLogoutAllOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    const maskedPhone = user?.phone
        ? `+213 ${user.phone.slice(0, 2)} ** ** ${user.phone.slice(-2)}`
        : '—';

    const handleSendOtp = async () => {
        const cleaned = newPhone.replace(/\D/g, '');
        if (!/^[567]\d{8}$/.test(cleaned)) {
            Alert.alert(t('common.error'), 'Format: 5/6/7 suivi de 8 chiffres');
            return;
        }
        setSending(true);
        try {
            await userApi.requestPhoneChange(cleaned);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setPhoneChangeOpen(false);
            navigation.navigate('ChangePhoneOtp', { newPhone: cleaned });
            setNewPhone('');
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(t('common.error'), error?.response?.data?.message || 'Send OTP failed');
        } finally {
            setSending(false);
        }
    };

    const handleLogoutAll = async () => {
        setLoggingOut(true);
        try {
            await userApi.logoutAllDevices();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await logout();
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(t('common.error'), 'Logout failed');
        } finally {
            setLoggingOut(false);
            setLogoutAllOpen(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScreenHeader title={t('security.title')} />

            <ScrollView contentContainerStyle={styles.content}>
                {/* Current phone card */}
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                    <View style={[styles.cardIconBg, { backgroundColor: colors.primary + '15' }]}>
                        <Phone size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700', letterSpacing: 0.6 }}>
                            {t('security.currentPhone').toUpperCase()}
                        </Typography>
                        <Typography variant="body" color={colors.textPrimary} style={{ fontWeight: '700', marginTop: 2 }}>
                            {maskedPhone}
                        </Typography>
                    </View>
                </View>

                <Button
                    title={t('security.changePhone')}
                    onPress={() => setPhoneChangeOpen(true)}
                    variant="outline"
                    fullWidth
                    style={{ marginTop: spacing.md }}
                />

                {/* Active sessions */}
                <Typography
                    variant="caption"
                    color={colors.textMuted}
                    style={{ fontWeight: '700', letterSpacing: 1, marginTop: spacing.xxl, marginBottom: spacing.md }}
                >
                    {t('security.sessions').toUpperCase()}
                </Typography>
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                    <View style={[styles.cardIconBg, { backgroundColor: colors.success + '15' }]}>
                        <Smartphone size={20} color={colors.success} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Typography variant="body" color={colors.textPrimary} style={{ fontWeight: '700' }}>
                            {t('security.currentDevice')}
                        </Typography>
                        <Typography variant="micro" color={colors.textMuted}>
                            {Platform.OS === 'ios' ? 'iOS' : 'Android'}
                        </Typography>
                    </View>
                </View>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setLogoutAllOpen(true)}
                    style={[styles.dangerBtn, { borderColor: colors.danger + '40' }]}
                >
                    <LogOut size={18} color={colors.danger} />
                    <Typography variant="bodyBold" color={colors.danger} style={{ marginLeft: spacing.sm }}>
                        {t('security.logoutAll')}
                    </Typography>
                </TouchableOpacity>
            </ScrollView>

            {/* Phone change modal */}
            <Modal
                visible={phoneChangeOpen}
                onClose={() => setPhoneChangeOpen(false)}
                title={t('security.changePhone')}
            >
                <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700', marginBottom: 6 }}>
                    {t('security.newPhone').toUpperCase()}
                </Typography>
                <View
                    style={[
                        styles.phoneInputRow,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                >
                    <Typography variant="bodyBold" color={colors.textPrimary}>+213</Typography>
                    <TextInput
                        value={newPhone}
                        onChangeText={(v) => setNewPhone(v.replace(/\D/g, '').slice(0, 9))}
                        keyboardType="number-pad"
                        placeholder="512345678"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.phoneInput, { color: colors.textPrimary }]}
                    />
                </View>
                <Button
                    title={t('security.sendOtp')}
                    onPress={handleSendOtp}
                    loading={sending}
                    disabled={newPhone.length !== 9}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: spacing.lg }}
                />
            </Modal>

            {/* Logout-all confirmation */}
            <Modal
                visible={logoutAllOpen}
                onClose={() => setLogoutAllOpen(false)}
                title={t('security.logoutAll')}
                variant="dialog"
            >
                <View style={{ alignItems: 'center', paddingVertical: spacing.md }}>
                    <View style={[styles.warningIconBg, { backgroundColor: colors.danger + '15' }]}>
                        <ShieldAlert size={28} color={colors.danger} />
                    </View>
                    <Typography
                        variant="body"
                        color={colors.textSecondary}
                        align="center"
                        style={{ marginTop: spacing.lg, marginBottom: spacing.xl }}
                    >
                        {t('security.logoutAllConfirm')}
                    </Typography>
                    <Button
                        title={t('common.confirm')}
                        onPress={handleLogoutAll}
                        loading={loggingOut}
                        variant="danger"
                        fullWidth
                    />
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: 120 },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderRadius: radius.lg,
        borderWidth: 1,
        ...shadows.sm,
    },
    cardIconBg: {
        width: 44,
        height: 44,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.md,
    },
    dangerBtn: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 14,
        borderRadius: radius.lg,
        borderWidth: 1,
        marginTop: spacing.lg,
    },
    phoneInputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderRadius: radius.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: 14,
    },
    phoneInput: {
        flex: 1,
        fontSize: 16,
        fontWeight: '600',
        padding: 0,
    },
    warningIconBg: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default SecurityPhoneScreen;
