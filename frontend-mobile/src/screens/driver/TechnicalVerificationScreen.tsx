import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing, radius } from '../../constants/theme';

const TechnicalVerificationScreen = () => {
    const navigation = useNavigation();
    const [loading, setLoading] = useState(false);

    const [docs, setDocs] = useState<Record<string, string | null>>({
        technicalControl: null, // Contrôle technique
        insuranceCard: null,    // Carte grise / Assurance
    });

    const pickImage = async (key: string) => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 0.7,
        });

        if (!result.canceled) {
            setDocs(prev => ({ ...prev, [key]: result.assets[0].uri }));
        }
    };

    const handleSubmit = async () => {
        if (!docs.technicalControl || !docs.insuranceCard) {
            Alert.alert('Erreur', 'Veuillez fournir tous les documents du véhicule.');
            return;
        }

        setLoading(true);
        try {
            // Simulate API call
            setTimeout(() => {
                setLoading(false);
                Alert.alert('Succès', 'Les documents de votre véhicule sont en cours d\'examen.');
                navigation.goBack();
            }, 1500);
        } catch (error) {
            setLoading(false);
            Alert.alert('Erreur', 'Échec de la soumission.');
        }
    };

    const renderDocPicker = (title: string, key: string, icon: string) => (
        <View style={styles.docItem}>
            <Typography variant="captionBold" style={styles.docTitle}>{title}</Typography>
            <TouchableOpacity
                style={[styles.pickerBox, docs[key] && styles.pickerBoxActive]}
                onPress={() => pickImage(key)}
            >
                {docs[key] ? (
                    <Image source={{ uri: docs[key] as string }} style={styles.previewImage} />
                ) : (
                    <View style={styles.pickerContent}>
                        <Ionicons name={icon as any} size={32} color={colors.textMuted} />
                        <Typography variant="body" color={colors.textMuted}>Cliquez pour ajouter</Typography>
                    </View>
                )}
            </TouchableOpacity>
        </View>
    );

    return (
        <Container padding={0} style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Typography variant="hero">État du Véhicule</Typography>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <Typography variant="body" color={colors.textMuted} style={styles.intro}>
                    Pour garantir la sécurité de nos passagers, chaque véhicule doit disposer d'un contrôle technique valide et d'une assurance à jour.
                </Typography>

                <View style={styles.section}>
                    <Typography variant="cardTitle" style={styles.sectionTitle}>Documents obligatoires</Typography>
                    {renderDocPicker('Contrôle technique (Validé)', 'technicalControl', 'shield-checkmark-outline')}
                    <View style={{ height: spacing.md }} />
                    {renderDocPicker('Carte grise / Assurance', 'insuranceCard', 'document-outline')}
                </View>

                <View style={styles.infoBox}>
                    <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                    <Typography variant="micro" color={colors.primary} style={styles.infoText}>
                        La vérification prend généralement entre 24h et 48h. Vous recevrez une notification une fois validée.
                    </Typography>
                </View>

                <TouchableOpacity
                    style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                    onPress={handleSubmit}
                    disabled={loading}
                >
                    <Typography variant="bodyMedium" style={styles.submitBtnText}>
                        {loading ? 'Traitement...' : 'Soumettre les documents'}
                    </Typography>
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
    intro: {
        marginBottom: spacing.lg,
    },
    section: {
        marginBottom: spacing.xl,
    },
    sectionTitle: {
        marginBottom: spacing.md,
    },
    docItem: {
        marginBottom: spacing.md,
    },
    docTitle: {
        marginBottom: 8,
    },
    pickerBox: {
        height: 160,
        borderRadius: radius.md,
        backgroundColor: colors.backgroundCard,
        borderWidth: 2,
        borderColor: colors.border,
        borderStyle: 'dashed',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    pickerBoxActive: {
        borderStyle: 'solid',
        borderColor: colors.primary,
    },
    pickerContent: {
        alignItems: 'center',
        gap: 8,
    },
    previewImage: {
        width: '100%',
        height: '100%',
    },
    infoBox: {
        flexDirection: 'row',
        backgroundColor: colors.primary + '15',
        padding: spacing.md,
        borderRadius: radius.sm,
        gap: 8,
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    infoText: {
        flex: 1,
        fontWeight: '600',
    },
    submitBtn: {
        backgroundColor: colors.primary,
        padding: spacing.lg,
        borderRadius: radius.md,
        alignItems: 'center',
    },
    submitBtnDisabled: {
        opacity: 0.6,
    },
    submitBtnText: {
        color: 'white',
        fontWeight: '700',
    },
});

export default TechnicalVerificationScreen;
