import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { vehiclesApi } from '../../services/api';

const AddVehicleScreen = () => {
    const navigation = useNavigation();
    const queryClient = useQueryClient();

    const [form, setForm] = useState({
        brand: '',
        model: '',
        color: '',
        year: '',
        license_plate: '',
        capacity: '4',
    });

    const addMutation = useMutation({
        mutationFn: (data: any) => vehiclesApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] });
            Alert.alert('Succès', 'Votre véhicule a été ajouté.');
            navigation.goBack();
        },
        onError: (error) => {
            console.error('Add vehicle error:', error);
            Alert.alert('Erreur', 'Impossible d\'ajouter le véhicule.');
        }
    });

    const handleSubmit = () => {
        if (!form.brand || !form.model || !form.license_plate) {
            Alert.alert('Erreur', 'Veuillez remplir les champs obligatoires (*).');
            return;
        }

        addMutation.mutate({
            ...form,
            year: parseInt(form.year) || undefined,
            capacity: parseInt(form.capacity) || 4,
        });
    };

    const renderInput = (label: string, value: string, onChangeText: (t: string) => void, placeholder: string, required = false, keyboardType: any = 'default') => (
        <View style={styles.inputGroup}>
            <Typography variant="captionBold" style={styles.label}>{label} {required && '*'}</Typography>
            <TextInput
                style={styles.input}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor={colors.textMuted}
                keyboardType={keyboardType}
            />
        </View>
    );

    return (
        <Container padding={0} style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Typography variant="hero">Nouveau Véhicule</Typography>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={styles.formCard}>
                    {renderInput('Marque', form.brand, (t) => setForm({ ...form, brand: t }), 'Ex: Toyota', true)}
                    {renderInput('Modèle', form.model, (t) => setForm({ ...form, model: t }), 'Ex: Corolla', true)}
                    {renderInput('Couleur', form.color, (t) => setForm({ ...form, color: t }), 'Ex: Blanc')}
                    {renderInput('Année', form.year, (t) => setForm({ ...form, year: t.replace(/[^0-9]/g, '') }), 'Ex: 2020', false, 'numeric')}
                    {renderInput('Plaque d\'immatriculation', form.license_plate, (t) => setForm({ ...form, license_plate: t }), 'Ex: 123456-116-31', true)}
                    {renderInput('Capacité (Places)', form.capacity, (t) => setForm({ ...form, capacity: t.replace(/[^0-9]/g, '') }), '4', true, 'numeric')}
                </View>

                <TouchableOpacity
                    style={[styles.submitBtn, addMutation.isPending && styles.submitBtnDisabled]}
                    onPress={handleSubmit}
                    disabled={addMutation.isPending}
                >
                    {addMutation.isPending ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Typography variant="bodyMedium" style={styles.submitBtnText}>Ajouter le véhicule</Typography>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </Container>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: colors.backgroundLight,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: 60,
        paddingBottom: 20,
        paddingHorizontal: spacing.lg,
        backgroundColor: colors.backgroundCard,
    },
    backBtn: {
        marginRight: spacing.md,
    },
    scroll: {
        padding: spacing.lg,
        paddingBottom: 50,
    },
    formCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.lg,
        padding: spacing.lg,
        ...shadows.sm,
    },
    inputGroup: {
        marginBottom: spacing.md,
    },
    label: {
        marginBottom: 8,
    },
    input: {
        backgroundColor: colors.backgroundLight,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        padding: spacing.md,
        fontSize: 16,
        color: colors.textPrimary,
    },
    submitBtn: {
        backgroundColor: colors.primary,
        padding: spacing.lg,
        borderRadius: radius.md,
        alignItems: 'center',
        marginTop: spacing.xl,
    },
    submitBtnDisabled: {
        opacity: 0.6,
    },
    submitBtnText: {
        color: 'white',
        fontWeight: '700',
    },
});

export default AddVehicleScreen;
