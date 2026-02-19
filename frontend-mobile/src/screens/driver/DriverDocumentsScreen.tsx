import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { colors, spacing, radius } from '../../constants/theme';

const DriverDocumentsScreen = () => {
    const navigation = useNavigation();
    const [loading, setLoading] = useState(false);

    const [docs, setDocs] = useState<Record<string, string | null>>({
        idFront: null,
        idBack: null,
        licenseFront: null,
        licenseBack: null,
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
        if (!docs.idFront || !docs.licenseFront) {
            Alert.alert('Erreur', 'Veuillez au moins fournir le recto de votre carte d\'identité et de votre permis.');
            return;
        }

        setLoading(true);
        try {
            setTimeout(() => {
                setLoading(false);
                Alert.alert('Succès', 'Vos documents ont été soumis pour vérification.');
                navigation.goBack();
            }, 1500);
        } catch (error) {
            setLoading(false);
            Alert.alert('Erreur', 'Échec de la soumission des documents.');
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
                        <Typography variant="body" color={colors.textMuted}>Ajouter</Typography>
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
                <Typography variant="hero">Documents</Typography>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <Typography variant="body" color={colors.textMuted} style={styles.intro}>
                    Veuillez soumettre des photos claires de vos documents officiels pour faire vérifier votre compte conducteur.
                </Typography>

                <View style={styles.section}>
                    <Typography variant="cardTitle" style={styles.sectionTitle}>Carte d'Identité Nationale</Typography>
                    <View style={styles.row}>
                        {renderDocPicker('Recto', 'idFront', 'card-outline')}
                        {renderDocPicker('Verso', 'idBack', 'card-outline')}
                    </View>
                </View>

                <View style={styles.section}>
                    <Typography variant="cardTitle" style={styles.sectionTitle}>Permis de Conduire</Typography>
                    <View style={styles.row}>
                        {renderDocPicker('Recto', 'licenseFront', 'document-text-outline')}
                        {renderDocPicker('Verso', 'licenseBack', 'document-text-outline')}
                    </View>
                </View>

                <TouchableOpacity
                    style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                    onPress={handleSubmit}
                    disabled={loading}
                >
                    <Typography variant="bodyMedium" style={styles.submitBtnText}>
                        {loading ? 'Envoi en cours...' : 'Soumettre pour vérification'}
                    </Typography>
                </TouchableOpacity>
                <View style={{ height: 40 }} />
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
    row: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    docItem: {
        flex: 1,
    },
    docTitle: {
        marginBottom: 8,
    },
    pickerBox: {
        height: 120,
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
    submitBtn: {
        backgroundColor: colors.primary,
        padding: spacing.lg,
        borderRadius: radius.md,
        alignItems: 'center',
        marginTop: spacing.lg,
    },
    submitBtnDisabled: {
        opacity: 0.6,
    },
    submitBtnText: {
        color: 'white',
        fontWeight: '700',
    },
});

export default DriverDocumentsScreen;
