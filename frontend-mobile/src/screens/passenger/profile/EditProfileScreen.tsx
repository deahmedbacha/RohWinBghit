import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
    KeyboardAvoidingView,
    Platform,
    TextInput,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Camera, ChevronDown } from 'lucide-react-native';

import { useTheme } from '../../../context/ThemeContext';
import { useAuthStore } from '../../../store/authStore';
import { userApi } from '../../../services/user.service';
import { WILAYAS } from '../../../constants/wilayas';
import { spacing, radius, shadows } from '../../../constants/theme';

import { Typography } from '../../../components/common/Typography';
import { Button } from '../../../components/common/Button';
import { Avatar, Modal } from '../../../components/index';
import ScreenHeader from './_shared/ScreenHeader';

const EditProfileScreen: React.FC = () => {
    const { t } = useTranslation();
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const { user, updateUser, refreshMe } = useAuthStore();

    const identityLocked = Boolean(user?.identityLocked) || user?.identityStatus === 'verified' || user?.identityStatus === 'pending';
    const [firstName, setFirstName] = useState(user?.firstName || '');
    const [lastName, setLastName] = useState(user?.lastName || '');
    const [bio, setBio] = useState(user?.bio || '');
    const [city, setCity] = useState(user?.city || '');
    const [wilayaCode, setWilayaCode] = useState(user?.wilayaCode || '');
    const [wilayaPickerOpen, setWilayaPickerOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);

    const wilayaName = WILAYAS.find((w) => w.code === wilayaCode)?.name || '';
    const displayName = firstName || user?.firstName || 'U';

    const handleSave = async () => {
        if (!identityLocked && (!firstName.trim() || !lastName.trim())) {
            Alert.alert(t('common.error'), 'Nom et prénom requis');
            return;
        }
        setSaving(true);
        try {
            await userApi.updateProfile({
                ...(!identityLocked && { firstName: firstName.trim(), lastName: lastName.trim() }),
                bio: bio.trim(),
                city: city.trim(),
                wilayaCode: wilayaCode || undefined,
            });
            updateUser({ firstName, lastName, bio, city, wilayaCode });
            await refreshMe();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert(t('common.success'), t('edit.saveSuccess'));
            navigation.goBack();
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(t('common.error'), error?.response?.data?.message || 'Update failed');
        } finally {
            setSaving(false);
        }
    };

    const handlePickAvatar = async () => {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
            Alert.alert(t('common.error'), 'Permission refusée');
            return;
        }
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const asset = result.assets[0];
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('avatar', {
                uri: asset.uri,
                name: `avatar-${Date.now()}.jpg`,
                type: 'image/jpeg',
            } as any);
            const res = await userApi.uploadAvatar(formData);
            const newUrl = res.data?.data?.avatarUrl || res.data?.avatarUrl;
            if (newUrl) updateUser({ avatarUrl: newUrl });
            await refreshMe();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (error: any) {
            Alert.alert(t('common.error'), 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <ScreenHeader title={t('edit.title')} />

            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                {/* Avatar */}
                <View style={styles.avatarSection}>
                    <TouchableOpacity onPress={handlePickAvatar} activeOpacity={0.8} disabled={uploading}>
                        <View style={styles.avatarWrapper}>
                            <Avatar uri={user?.avatarUrl} name={displayName} size="xl" />
                            <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
                                <Camera size={16} color="white" />
                            </View>
                        </View>
                    </TouchableOpacity>
                    <Typography variant="caption" color={colors.textSecondary} style={{ marginTop: spacing.md }}>
                        {uploading ? t('common.loading') : t('edit.changeAvatar')}
                    </Typography>
                </View>

                {/* Form */}
                <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border + '40' }]}>
                    <Field
                        label={t('edit.firstName')}
                        value={firstName}
                        editable={!identityLocked}
                        onChangeText={setFirstName}
                        colors={colors}
                    />
                    <Separator colors={colors} />
                    <Field
                        label={t('edit.lastName')}
                        value={lastName}
                        editable={!identityLocked}
                        onChangeText={setLastName}
                        colors={colors}
                    />
                    <Separator colors={colors} />
                    <Field
                        label={t('edit.bio')}
                        value={bio}
                        onChangeText={setBio}
                        placeholder={t('edit.bioPlaceholder')}
                        multiline
                        colors={colors}
                    />
                    <Separator colors={colors} />

                    {/* Wilaya picker */}
                    <TouchableOpacity
                        style={styles.fieldRow}
                        activeOpacity={0.7}
                        onPress={() => setWilayaPickerOpen(true)}
                    >
                        <Typography variant="micro" color={colors.textMuted} style={styles.fieldLabel}>
                            {t('edit.wilaya').toUpperCase()}
                        </Typography>
                        <View style={styles.wilayaRow}>
                            <Typography
                                variant="body"
                                color={wilayaName ? colors.textPrimary : colors.textMuted}
                                style={{ flex: 1 }}
                            >
                                {wilayaName || '—'}
                            </Typography>
                            <ChevronDown size={18} color={colors.textMuted} />
                        </View>
                    </TouchableOpacity>
                    <Separator colors={colors} />

                    <Field
                        label={t('edit.city')}
                        value={city}
                        onChangeText={setCity}
                        colors={colors}
                    />
                </View>

                <Button
                    title={t('common.save')}
                    onPress={handleSave}
                    loading={saving}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: spacing.xxl }}
                />
            </ScrollView>

            {/* Wilaya picker modal */}
            <Modal
                visible={wilayaPickerOpen}
                onClose={() => setWilayaPickerOpen(false)}
                title={t('edit.wilaya')}
            >
                <ScrollView style={{ maxHeight: 400 }}>
                    {WILAYAS.map((w) => (
                        <TouchableOpacity
                            key={w.code}
                            style={[styles.wilayaItem, { borderBottomColor: colors.border + '40' }]}
                            onPress={() => {
                                setWilayaCode(w.code);
                                setWilayaPickerOpen(false);
                            }}
                        >
                            <Typography
                                variant="body"
                                color={wilayaCode === w.code ? colors.primary : colors.textPrimary}
                                style={{ fontWeight: wilayaCode === w.code ? '700' : '500' }}
                            >
                                {w.code} — {w.name}
                            </Typography>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </Modal>
        </KeyboardAvoidingView>
    );
};

interface FieldProps {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    editable?: boolean;
    multiline?: boolean;
    colors: any;
}
const Field: React.FC<FieldProps> = ({ label, value, onChangeText, placeholder, multiline, editable, colors }) => (
    <View style={styles.fieldRow}>
        <Typography variant="micro" color={colors.textMuted} style={styles.fieldLabel}>
            {label.toUpperCase()}
        </Typography>
        <TextInput
            editable={editable}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            multiline={multiline}
            style={[
                styles.input,
                { color: colors.textPrimary },
                multiline && { minHeight: 80, textAlignVertical: 'top' },
            ]}
        />
    </View>
);

const Separator: React.FC<{ colors: any }> = ({ colors }) => (
    <View style={[styles.separator, { backgroundColor: colors.border + '40' }]} />
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: 120 },
    avatarSection: {
        alignItems: 'center',
        marginBottom: spacing.xxl,
    },
    avatarWrapper: { position: 'relative' },
    cameraBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 3,
        justifyContent: 'center',
        alignItems: 'center',
    },
    formCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        overflow: 'hidden',
        ...shadows.sm,
    },
    fieldRow: {
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
    },
    fieldLabel: {
        fontWeight: '700',
        letterSpacing: 0.8,
        marginBottom: 4,
    },
    input: {
        fontSize: 15,
        fontWeight: '500',
        padding: 0,
    },
    separator: {
        height: StyleSheet.hairlineWidth,
        marginHorizontal: spacing.lg,
    },
    wilayaRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    wilayaItem: {
        paddingVertical: spacing.md,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
});

export default EditProfileScreen;
