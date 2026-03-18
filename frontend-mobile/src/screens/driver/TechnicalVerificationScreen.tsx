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
    ShieldCheck,
    FileText,
    CheckCircle2,
    Info,
    Camera,
    ClipboardCheck,
    AlertTriangle
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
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
import { useTheme } from '../../context/ThemeContext';
import { useMemo } from 'react';

const { width } = Dimensions.get('window');

const TechnicalVerificationScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation();
    const [loading, setLoading] = useState(false);

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        glass: isDark ? 'rgba(30, 41, 59, 0.7)' : 'rgba(255, 255, 255, 0.9)',
        inputBg: isDark ? colors.surfaceElevated : '#FFF',
        warning: colors.warning,
    }), [colors, isDark]);

    const [docs, setDocs] = useState<Record<string, string | null>>({
        technicalControl: null,
        insuranceCard: null,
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
        if (!docs.technicalControl || !docs.insuranceCard) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Champs requis', 'Veuillez fournir tous les documents du véhicule.');
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setLoading(true);
        try {
            // Simulated API call
            setTimeout(() => {
                setLoading(false);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert('Succès', 'Les documents de votre véhicule sont en cours d\'examen.');
                navigation.goBack();
            }, 2000);
        } catch (error) {
            setLoading(false);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Erreur', 'Échec de la soumission.');
        }
    };

    const renderDocPicker = (title: string, key: string, icon: any) => {
        const Icon = icon;
        const isSelected = !!docs[key];

        return (
            <View style={styles.docItem}>
                <Typography variant="micro" color={D.muted} style={styles.docTitle}>{title.toUpperCase()}</Typography>
                <TouchableOpacity
                    activeOpacity={0.8}
                    style={[styles.pickerBox, { backgroundColor: D.inputBg, borderColor: D.border }, isSelected && styles.pickerBoxActive]}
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
                            <View style={[styles.iconCircle, { backgroundColor: D.primary + '15' }]}>
                                <Icon size={24} color={D.primary} />
                            </View>
                            <Typography variant="micro" color={D.muted} style={{ fontWeight: '800', marginTop: 10 }}>AJOUTER LE DOCUMENT</Typography>
                        </View>
                    )}
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: D.bg }]}>
            {/* Zellige Background */}
            <ExpoImage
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
                    <Typography variant="sectionTitle" style={{ fontWeight: '900', color: D.text }}>État du Véhicule</Typography>
                    <View style={{ width: 40 }} />
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                <View style={[styles.infoBox, { backgroundColor: D.primary + '15' }]}>
                    <ShieldCheck size={20} color={D.primary} />
                    <Typography variant="caption" color={D.muted} style={{ marginLeft: 12, flex: 1 }}>
                        Chaque véhicule doit disposer d'un contrôle technique valide et d'une assurance à jour pour garantir la sécurité.
                    </Typography>
                </View>

                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <ClipboardCheck size={20} color={D.text} />
                        <Typography variant="bodyBold" style={{ marginLeft: 10, color: D.text }}>Documents Obligatoires</Typography>
                    </View>

                    {renderDocPicker('Contrôle technique (Validé)', 'technicalControl', Camera)}
                    {renderDocPicker('Carte grise / Assurance', 'insuranceCard', Camera)}
                </View>

                <View style={[styles.infoBox, { backgroundColor: D.warning + '15' }]}>
                    <AlertTriangle size={20} color={D.warning} />
                    <Typography variant="micro" color={D.muted} style={{ marginLeft: 12, flex: 1, fontWeight: '600' }}>
                        La vérification prend généralement entre 24h et 48h. Une notification vous sera envoyée.
                    </Typography>
                </View>

                <View style={styles.footer}>
                    <Button
                        title="Soumettre les documents"
                        onPress={handleSubmit}
                        loading={loading}
                        style={{ width: '100%' }}
                    />
                    <Typography
                        variant="micro"
                        color={D.muted}
                        align="center"
                        style={{ marginTop: 20 }}
                    >
                        Assurez-vous que toutes les informations sont lisibles sur les photos.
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
        padding: 16,
        borderRadius: 20,
        marginBottom: 25,
    },
    section: {
        marginBottom: 20,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
        marginLeft: 4,
    },
    docItem: {
        marginBottom: 25,
    },
    docTitle: {
        fontWeight: '800',
        letterSpacing: 1,
        marginBottom: 8,
        marginLeft: 4,
    },
    pickerBox: {
        height: 160,
        borderRadius: 20,
        borderWidth: 2,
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
        width: 54,
        height: 54,
        borderRadius: 27,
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

export default TechnicalVerificationScreen;
