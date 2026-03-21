import React, { useState, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Alert,
    Platform,
    StatusBar,
} from 'react-native';
import {
    Car,
    Hash,
    Palette,
    Users,
    Tag,
    AlertCircle,
    ChevronLeft,
    Trash2,
    Save
} from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { 
    Typography, 
    Input, 
    Button, 
    Card,
} from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { vehiclesApi } from '../../services/api';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const EditVehicleScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const queryClient = useQueryClient();
    const { vehicle } = route.params || {};

    const [form, setForm] = useState({
        make: vehicle?.make || '',
        model: vehicle?.model || '',
        color: vehicle?.color || '',
        condition: vehicle?.condition || 'bon',
        licensePlate: vehicle?.licensePlate || '',
        seats: (vehicle?.seats || '4').toString(),
    });

    const updateMutation = useMutation({
        mutationFn: (data: any) => vehiclesApi.update(vehicle.id, data),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] });
            navigation.goBack();
        },
        onError: (error: any) => {
            console.error('Update vehicle error:', error);
            const msg = error.response?.data?.message || 'Impossible de modifier le véhicule.';
            Alert.alert('Erreur', msg);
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

        updateMutation.mutate(data);
    };

    const deleteMutation = useMutation({
        mutationFn: () => vehiclesApi.delete(vehicle.id),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] });
            navigation.goBack();
        },
        onError: (error: any) => {
            console.error('Delete vehicle error:', error);
            Alert.alert('Erreur', 'Impossible de supprimer le véhicule.');
        }
    });

    const handleDelete = () => {
        Alert.alert(
            'Supprimer le véhicule',
            'Êtes-vous sûr de vouloir supprimer ce véhicule ? Cette action est irréversible.',
            [
                { text: 'Annuler', style: 'cancel' },
                { 
                    text: 'Supprimer', 
                    onPress: () => deleteMutation.mutate(),
                    style: 'destructive'
                }
            ]
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

            <View style={[styles.headerWrapper, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
                <View style={styles.header}>
                    <TouchableOpacity style={[styles.backBtn, { backgroundColor: C.surface }]} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={C.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3" style={{ color: C.textPrimary }}>Modifier Véhicule</Typography>
                    <TouchableOpacity style={[styles.deleteBtn, { backgroundColor: C.danger + '15' }]} onPress={handleDelete}>
                        <Trash2 size={22} color={C.danger} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
                keyboardShouldPersistTaps="handled"
            >
                <Card style={styles.infoBox}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <AlertCircle size={20} color={C.primary} />
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 10, flex: 1, lineHeight: 18 }}>
                            Modifiez les informations de votre véhicule. Si le véhicule est déjà vérifié, la modification peut être limitée.
                        </Typography>
                    </View>
                </Card>

                <View style={styles.formContainer}>
                    <Input
                        label="Marque"
                        value={form.make}
                        onChangeText={(t) => setForm({ ...form, make: t })}
                        placeholder="Ex: Toyota"
                        leftIcon={<Tag size={18} color={C.primary} />}
                    />
                    <Input
                        label="Modèle"
                        value={form.model}
                        onChangeText={(t) => setForm({ ...form, model: t })}
                        placeholder="Ex: Corolla"
                        leftIcon={<Car size={18} color={C.primary} />}
                    />
                    <Input
                        label="Couleur"
                        value={form.color}
                        onChangeText={(t) => setForm({ ...form, color: t })}
                        placeholder="Ex: Blanc"
                        leftIcon={<Palette size={18} color={C.primary} />}
                    />

                    <View style={styles.inputGroup}>
                        <Typography variant="label" style={[styles.label, { color: C.textSecondary }]}>
                            ÉTAT DU VÉHICULE
                        </Typography>
                        <View style={styles.conditionRow}>
                            {[
                                { id: 'excellent', label: 'Excellent' },
                                { id: 'bon', label: 'Bon' },
                                { id: 'moyen', label: 'Moyen' },
                                { id: 'mauvais', label: 'Mauvais' }
                            ].map((item) => {
                                const active = form.condition === item.id;
                                return (
                                    <TouchableOpacity
                                        key={item.id}
                                        onPress={() => {
                                            setForm({ ...form, condition: item.id });
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        }}
                                        style={[
                                            styles.conditionBtn,
                                            { 
                                                backgroundColor: active ? C.primary : C.surface,
                                                borderColor: active ? C.primary : C.border,
                                                borderWidth: 1.5,
                                            }
                                        ]}
                                    >
                                        <Typography
                                            variant="micro"
                                            style={{ color: active ? "#FFF" : C.textPrimary, fontWeight: '700' }}
                                        >
                                            {item.label}
                                        </Typography>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    <Input
                        label="Plaque"
                        value={form.licensePlate}
                        onChangeText={(t) => setForm({ ...form, licensePlate: t })}
                        placeholder="Ex: 123456-116-31"
                        leftIcon={<Hash size={18} color={C.primary} />}
                    />

                    {(vehicle?.licensePlateRaw && (vehicle.licensePlateRaw !== vehicle.licensePlate || /^[0-9a-f]{10,}$/i.test(form.licensePlate))) && (
                        <Card style={[styles.debugBox, { borderStyle: 'dashed', borderColor: C.info, borderWidth: 1 }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                                <AlertCircle size={16} color={C.info} style={{ marginRight: 8 }} />
                                <Typography variant="micro" style={{ color: C.info, fontWeight: '800' }}>
                                    ÉTAT DE LA PLAQUE : SÉCURISÉE
                                </Typography>
                            </View>
                            <Typography variant="micro" style={{ color: C.textSecondary, fontStyle: 'italic', lineHeight: 18 }}>
                                💡 Ce code est la version cryptée. Pour corriger l'affichage, effacez ce code et tapez votre vraie plaque.
                            </Typography>
                        </Card>
                    )}

                    <Input
                        label="Places"
                        value={form.seats}
                        onChangeText={(t) => setForm({ ...form, seats: t.replace(/[^0-9]/g, '') })}
                        placeholder="4"
                        leftIcon={<Users size={18} color={C.primary} />}
                        keyboardType="numeric"
                    />
                </View>

                <View style={styles.footer}>
                    <Button
                        label="Enregistrer les modifications"
                        onPress={handleSubmit}
                        loading={updateMutation.isPending}
                        fullWidth
                        size="lg"
                        leftIcon={<Save size={20} color="#FFF" />}
                    />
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
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    deleteBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scroll: {
        padding: spacing.xl,
    },
    infoBox: {
        padding: spacing.lg,
        borderRadius: 20,
        marginBottom: spacing.xl,
        ...shadows.sm,
    },
    formContainer: {
        gap: spacing.lg,
    },
    inputGroup: {
        marginBottom: spacing.sm,
    },
    label: {
        letterSpacing: 0.5,
        marginBottom: 8,
        marginLeft: 4,
    },
    debugBox: {
        padding: spacing.lg,
        borderRadius: 20,
        marginTop: -spacing.sm,
        marginBottom: spacing.sm,
        ...shadows.sm,
    },
    footer: {
        marginTop: spacing.xxl,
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
        ...shadows.sm,
    },
});

export default EditVehicleScreen;
