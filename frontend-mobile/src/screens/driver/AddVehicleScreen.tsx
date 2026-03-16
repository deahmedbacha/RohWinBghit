import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Alert,
    ActivityIndicator,
    Platform,
    Dimensions
} from 'react-native';
import {
    ArrowLeft,
    Car,
    Hash,
    Palette,
    Calendar,
    Users,
    Tag,
    AlertCircle,
    ChevronLeft
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { colors, spacing, radius, shadows, gradients } from '../../constants/theme';
import { vehiclesApi } from '../../services/api';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../context/ThemeContext';
import { useMemo } from 'react';

const { width } = Dimensions.get('window');

const AddVehicleScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation();
    const queryClient = useQueryClient();

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        glass: isDark ? 'rgba(30, 41, 59, 0.7)' : 'rgba(255, 255, 255, 0.9)',
        inputBg: isDark ? colors.surfaceElevated : '#FFF',
    }), [colors, isDark]);

    const [form, setForm] = useState({
        make: '',
        model: '',
        color: '',
        condition: 'bon',
        licensePlate: '',
        seats: '4',
    });

    const addMutation = useMutation({
        mutationFn: (data: any) => vehiclesApi.create(data),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] });
            navigation.goBack();
        },
        onError: (error) => {
            console.error('Add vehicle error:', error);
            Alert.alert('Erreur', 'Impossible d\'ajouter le véhicule.');
        }
    });
    const handleSubmit = () => {
        if (!form.make || !form.model || !form.licensePlate) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Erreur', 'Veuillez remplir les champs obligatoires (*).');
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const data: any = {
            ...form,
            seats: parseInt(form.seats) || 4,
        };

        addMutation.mutate(data);
    };

    const renderInput = (
        label: string,
        value: string,
        onChangeText: (t: string) => void,
        placeholder: string,
        icon: any,
        required = false,
        keyboardType: any = 'default'
    ) => {
        const Icon = icon;
        return (
            <View style={styles.inputGroup}>
                <Typography variant="micro" color={D.muted} style={styles.label}>
                    {label.toUpperCase()} {required && <Typography color={D.primary}>*</Typography>}
                </Typography>
                <View style={[styles.inputWrapper, { backgroundColor: D.inputBg, borderColor: D.border }]}>
                    <View style={[styles.iconBox, { borderRightColor: D.border }]}>
                        <Icon size={18} color={D.primary} />
                    </View>
                    <TextInput
                        style={[styles.input, { color: D.text }]}
                        value={value}
                        onChangeText={onChangeText}
                        placeholder={placeholder}
                        placeholderTextColor={D.muted}
                        keyboardType={keyboardType}
                    />
                </View>
            </View>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: D.bg }]}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.03 : 0.05 }]}
                contentFit="cover"
            />

            {/* Premium Header */}
            <View style={[styles.headerWrapper, { borderBottomColor: D.border }]}>
                <BlurBox intensity={90} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <TouchableOpacity style={[styles.backBtn, { backgroundColor: D.inputBg }]} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={D.primary} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: '900', color: D.text }}>Nouveau Véhicule</Typography>
                    <View style={{ width: 40 }} />
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scroll}
                keyboardShouldPersistTaps="handled"
            >
                <View style={[styles.infoBox, { backgroundColor: D.primary + '15' }]}>
                    <AlertCircle size={20} color={D.primary} />
                    <Typography variant="caption" color={D.muted} style={{ marginLeft: 10, flex: 1 }}>
                        Ces informations seront visibles par les passagers lors de la publication de vos trajets.
                    </Typography>
                </View>

                <View style={styles.formContainer}>
                    {renderInput('Marque', form.make, (t) => setForm({ ...form, make: t }), 'Ex: Toyota', Tag, true)}
                    {renderInput('Modèle', form.model, (t) => setForm({ ...form, model: t }), 'Ex: Corolla', Car, true)}
                    {renderInput('Couleur', form.color, (t) => setForm({ ...form, color: t }), 'Ex: Blanc', Palette)}

                    {/* Vehicle Condition Selector */}
                    <View style={styles.inputGroup}>
                        <Typography variant="micro" color={D.muted} style={styles.label}>
                            ÉTAT DU VÉHICULE <Typography color={D.primary}>*</Typography>
                        </Typography>
                        <View style={styles.conditionRow}>
                            {[
                                { id: 'excellent', label: 'Excellent' },
                                { id: 'bon', label: 'Bon' },
                                { id: 'moyen', label: 'Moyen' },
                                { id: 'mauvais', label: 'Mauvais' }
                            ].map((item) => (
                                <TouchableOpacity
                                    key={item.id}
                                    onPress={() => {
                                        setForm({ ...form, condition: item.id });
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    }}
                                    style={[
                                        styles.conditionBtn,
                                        { backgroundColor: D.inputBg, borderColor: D.border },
                                        form.condition === item.id && styles.conditionBtnActive
                                    ]}
                                >
                                    <Typography
                                        variant="micro"
                                        color={form.condition === item.id ? colors.white : D.text}
                                        style={{ fontWeight: '700' }}
                                    >
                                        {item.label}
                                    </Typography>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    {renderInput('Plaque', form.licensePlate, (t) => setForm({ ...form, licensePlate: t }), 'Ex: 123456-116-31', Hash, true)}
                    {renderInput('Places', form.seats, (t) => setForm({ ...form, seats: t.replace(/[^0-9]/g, '') }), '4', Users, true, 'numeric')}
                </View>

                <View style={styles.footer}>
                    <Button
                        title="Ajouter le véhicule"
                        onPress={handleSubmit}
                        loading={addMutation.isPending}
                        style={{ width: '100%' }}
                    />
                    <Typography
                        variant="micro"
                        color={D.muted}
                        align="center"
                        style={{ marginTop: 15 }}
                    >
                        En ajoutant un véhicule, vous acceptez nos conditions d'utilisation concernant le transport de passagers.
                    </Typography>
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    scroll: {
        padding: spacing.xl,
    },
    infoBox: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderRadius: 16,
        marginBottom: 25,
    },
    formContainer: {
        gap: 20,
    },
    inputGroup: {
        marginBottom: 5,
    },
    label: {
        fontWeight: '800',
        letterSpacing: 1,
        marginBottom: 10,
        marginLeft: 4,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: 1,
        ...shadows.sm,
    },
    iconBox: {
        width: 50,
        height: 50,
        justifyContent: 'center',
        alignItems: 'center',
        borderRightWidth: 1,
    },
    input: {
        flex: 1,
        height: 50,
        paddingHorizontal: 15,
        fontSize: 15,
        fontWeight: '600',
    },
    footer: {
        marginTop: 40,
        marginBottom: 50,
    },
    conditionRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    conditionBtn: {
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 12,
        borderWidth: 1.5,
        ...shadows.sm,
    },
    conditionBtnActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
});

export default AddVehicleScreen;
