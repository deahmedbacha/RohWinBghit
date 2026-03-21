import React, { useState, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Alert,
    Platform,
    Dimensions
} from 'react-native';
import {
    Car,
    Hash,
    Palette,
    Users,
    Tag,
    AlertCircle,
    ChevronLeft
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Typography, Input, Button, Card } from '../../components/index';
import { spacing, radius, shadows } from '../../constants/theme';
import { vehiclesApi } from '../../services/api';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';

const { width } = Dimensions.get('window');

const AddVehicleScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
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

    const styles = useMemo(() => getStyles(D), [D]);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.03 : 0.05 }]}
                contentFit="cover"
            />

            {/* Premium Header */}
            <View style={[styles.headerWrapper, { borderBottomColor: colors.border }]}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={colors.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3">Nouveau Véhicule</Typography>
                    <View style={{ width: 40 }} />
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scroll}
                keyboardShouldPersistTaps="handled"
            >
                <Card variant="outlined" style={styles.infoBox}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <AlertCircle size={20} color={colors.primary} />
                        <Typography variant="caption" color={colors.textSecondary} style={{ marginLeft: 10, flex: 1 }}>
                            Ces informations seront visibles par les passagers lors de la publication de vos trajets.
                        </Typography>
                    </View>
                </Card>

                <View style={styles.formContainer}>
                    <Input
                        label="Marque"
                        value={form.make}
                        onChangeText={(t) => setForm({ ...form, make: t })}
                        placeholder="Ex: Toyota"
                        leftIcon={<Tag size={18} color={colors.primary} />}
                        required
                    />
                    <Input
                        label="Modèle"
                        value={form.model}
                        onChangeText={(t) => setForm({ ...form, model: t })}
                        placeholder="Ex: Corolla"
                        leftIcon={<Car size={18} color={colors.primary} />}
                        required
                    />
                    <Input
                        label="Couleur"
                        value={form.color}
                        onChangeText={(t) => setForm({ ...form, color: t })}
                        placeholder="Ex: Blanc"
                        leftIcon={<Palette size={18} color={colors.primary} />}
                    />

                    {/* Vehicle Condition Selector */}
                    <View style={styles.inputGroup}>
                        <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                            ÉTAT DU VÉHICULE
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
                                        { 
                                            backgroundColor: form.condition === item.id ? colors.primary : colors.surface,
                                            borderColor: form.condition === item.id ? colors.primary : colors.border 
                                        }
                                    ]}
                                >
                                    <Typography
                                        variant="micro"
                                        color={form.condition === item.id ? "#FFF" : colors.textPrimary}
                                        style={{ fontWeight: '700' }}
                                    >
                                        {item.label}
                                    </Typography>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    <Input
                        label="Plaque"
                        value={form.licensePlate}
                        onChangeText={(t) => setForm({ ...form, licensePlate: t })}
                        placeholder="Ex: 123456-116-31"
                        leftIcon={<Hash size={18} color={colors.primary} />}
                        required
                    />
                    <Input
                        label="Places"
                        value={form.seats}
                        onChangeText={(t) => setForm({ ...form, seats: t.replace(/[^0-9]/g, '') })}
                        placeholder="4"
                        leftIcon={<Users size={18} color={colors.primary} />}
                        keyboardType="numeric"
                        required
                    />
                </View>

                <View style={styles.footer}>
                    <Button
                        label="Ajouter le véhicule"
                        onPress={handleSubmit}
                        loading={addMutation.isPending}
                        fullWidth
                    />
                    <Typography
                        variant="micro"
                        color={colors.textSecondary}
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

const getStyles = (D: any) => StyleSheet.create({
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
        backgroundColor: D.card,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    scroll: {
        padding: spacing.xl,
    },
    infoBox: {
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
        letterSpacing: 0.5,
        marginBottom: 10,
        marginLeft: 4,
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
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth: 1.5,
        ...shadows.sm,
    },
});

export default AddVehicleScreen;
