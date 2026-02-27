import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Image,
    Alert,
    Platform,
    Dimensions,
    ActivityIndicator
} from 'react-native';
import {
    ChevronLeft,
    Upload,
    CreditCard,
    FileText,
    CheckCircle2,
    Info,
    Camera,
    LogOut
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../store/authStore';
import * as ImagePicker from 'expo-image-picker';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { colors, spacing, radius, shadows, gradients } from '../../constants/theme';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { Image as ExpoImage } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const DriverDocumentsScreen = () => {
    const navigation = useNavigation();
    const logout = useAuthStore(s => s.logout);
    const [loading, setLoading] = useState(false);

    const [docs, setDocs] = useState<Record<string, string | null>>({
        idFront: null,
        idBack: null,
        licenseFront: null,
        licenseBack: null,
    });

    const pickImage = async (key: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 0.7,
        });

        if (!result.canceled) {
            setDocs(prev => ({ ...prev, [key]: result.assets[0].uri }));
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
    };

    const handleSubmit = async () => {
        if (!docs.idFront || !docs.licenseFront) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Champs requis', 'Veuillez au moins fournir le recto de votre carte d\'identité et de votre permis.');
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setLoading(true);
        try {
            // Simulated API call
            setTimeout(() => {
                setLoading(false);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert('Succès', 'Vos documents ont été soumis pour vérification.');
                navigation.goBack();
            }, 2000);
        } catch (error) {
            setLoading(false);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Erreur', 'Échec de la soumission des documents.');
        }
    };

    const renderDocPicker = (title: string, key: string, icon: any) => {
        const Icon = icon;
        const isSelected = !!docs[key];

        return (
            <View style={styles.docItem}>
                <Typography variant="micro" color={colors.textMuted} style={styles.docTitle}>{title.toUpperCase()}</Typography>
                <TouchableOpacity
                    activeOpacity={0.8}
                    style={[styles.pickerBox, isSelected && styles.pickerBoxActive]}
                    onPress={() => pickImage(key)}
                >
                    {isSelected ? (
                        <View style={styles.previewContainer}>
                            <Image source={{ uri: docs[key] as string }} style={styles.previewImage} />
                            <View style={styles.selectedOverlay}>
                                <BlurBox intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                                <CheckCircle2 size={24} color={colors.textWhite} />
                            </View>
                        </View>
                    ) : (
                        <View style={styles.pickerContent}>
                            <View style={styles.iconCircle}>
                                <Icon size={24} color={colors.primary} />
                            </View>
                            <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800', marginTop: 10 }}>AJOUTER</Typography>
                        </View>
                    )}
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            {/* Zellige Background */}
            <ExpoImage
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {/* Premium Header */}
            <View style={styles.headerWrapper}>
                <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.backBtn}
                        onPress={() => {
                            Alert.alert(
                                'Déconnexion',
                                'Voulez-vous revenir au début ?',
                                [
                                    { text: 'Annuler', style: 'cancel' },
                                    { text: 'Oui, quitter', onPress: () => logout(), style: 'destructive' }
                                ]
                            );
                        }}
                    >
                        <LogOut size={20} color="#EF4444" />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: '900' }}>Documents</Typography>
                    <View style={{ width: 40 }} />
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={styles.infoBox}>
                    <Info size={20} color={colors.primary} />
                    <Typography variant="caption" color={colors.textSecondary} style={{ marginLeft: 12, flex: 1 }}>
                        Vos documents sont stockés en toute sécurité et ne seront utilisés que pour la vérification de votre identité.
                    </Typography>
                </View>

                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <CreditCard size={20} color={colors.textPrimary} />
                        <Typography variant="bodyBold" style={{ marginLeft: 10 }}>Carte d'Identité Nationale</Typography>
                    </View>
                    <View style={styles.row}>
                        {renderDocPicker('Recto', 'idFront', Camera)}
                        {renderDocPicker('Verso', 'idBack', Camera)}
                    </View>
                </View>

                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <FileText size={20} color={colors.textPrimary} />
                        <Typography variant="bodyBold" style={{ marginLeft: 10 }}>Permis de Conduire</Typography>
                    </View>
                    <View style={styles.row}>
                        {renderDocPicker('Recto', 'licenseFront', Camera)}
                        {renderDocPicker('Verso', 'licenseBack', Camera)}
                    </View>
                </View>

                <View style={styles.footer}>
                    <Button
                        title="Soumettre pour vérification"
                        onPress={handleSubmit}
                        loading={loading}
                        style={{ width: '100%' }}
                    />
                    <Typography
                        variant="micro"
                        color={colors.textMuted}
                        align="center"
                        style={{ marginTop: 20, paddingHorizontal: 20 }}
                    >
                        Le processus de vérification peut prendre jusqu'à 24 heures. Vous recevrez une notification une fois validé.
                    </Typography>
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.05)',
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
        backgroundColor: '#FFF',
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
        backgroundColor: colors.primary + '10',
        padding: 16,
        borderRadius: 20,
        marginBottom: 30,
    },
    section: {
        marginBottom: 35,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
        marginLeft: 4,
    },
    row: {
        flexDirection: 'row',
        gap: 15,
    },
    docItem: {
        flex: 1,
    },
    docTitle: {
        fontWeight: '800',
        letterSpacing: 1,
        marginBottom: 8,
        marginLeft: 4,
    },
    pickerBox: {
        height: 120,
        borderRadius: 20,
        backgroundColor: '#FFF',
        borderWidth: 2,
        borderColor: colors.border,
        borderStyle: 'dashed',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        ...shadows.sm,
    },
    pickerBoxActive: {
        borderStyle: 'solid',
        borderColor: colors.primary,
        borderWidth: 2,
    },
    pickerContent: {
        alignItems: 'center',
    },
    iconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colors.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    previewContainer: {
        width: '100%',
        height: '100%',
    },
    previewImage: {
        width: '100%',
        height: '100%',
    },
    selectedOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
    },
    footer: {
        marginTop: 10,
        marginBottom: 50,
    },
});

export default DriverDocumentsScreen;
