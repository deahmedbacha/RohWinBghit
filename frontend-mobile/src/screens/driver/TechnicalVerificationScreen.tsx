import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Alert,
    Platform,
    StatusBar,
    Image,
} from 'react-native';
import {
    ChevronLeft,
    ShieldCheck,
    CheckCircle2,
    Camera,
    ClipboardCheck,
    AlertTriangle,
    Upload
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { 
    Typography,
    Button,
    Card,
} from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { Image as ExpoImage } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TechnicalVerificationScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const [loading, setLoading] = useState(false);

    const [docs, setDocs] = useState<Record<string, string | null>>({
        technicalControl: null,
        insuranceCard: null,
    });

    const pickImage = async (key: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                quality: 0.7,
            });

            if (!result.canceled) {
                setDocs(prev => ({ ...prev, [key]: result.assets[0].uri }));
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch (e) {
            Alert.alert('Erreur', 'Impossible d\'accéder à la galerie.');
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
                <Typography variant="label" style={[styles.docTitle, { color: C.textSecondary }]}>
                    {title.toUpperCase()}
                </Typography>
                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => pickImage(key)}
                >
                    <Card 
                        style={[
                            styles.pickerBox, 
                            { 
                                backgroundColor: isSelected ? C.primary + '05' : C.surface, 
                                borderColor: isSelected ? C.primary : C.border,
                                borderStyle: isSelected ? 'solid' : 'dashed',
                                borderWidth: 1.5,
                            }
                        ]}
                    >
                        {isSelected ? (
                            <View style={styles.previewContainer}>
                                <Image source={{ uri: docs[key] as string }} style={styles.previewImage} resizeMode="cover" />
                                <View style={styles.selectedOverlay}>
                                    <View style={[styles.checkBadge, { backgroundColor: C.success }]}>
                                        <CheckCircle2 size={24} color="#FFF" />
                                    </View>
                                </View>
                            </View>
                        ) : (
                            <View style={styles.pickerContent}>
                                <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
                                    <Icon size={24} color={C.primary} />
                                </View>
                                <Typography variant="micro" style={{ color: C.textSecondary, fontWeight: '800', marginTop: 10 }}>
                                    AJOUTER LE DOCUMENT
                                </Typography>
                            </View>
                        )}
                    </Card>
                </TouchableOpacity>
            </View>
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
                    <Typography variant="h3" style={{ color: C.textPrimary }}>État du Véhicule</Typography>
                    <View style={{ width: 44 }} />
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}>
                <Card style={styles.infoBox}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.primary + '15', alignItems: 'center', justifyContent: 'center' }}>
                            <ShieldCheck size={18} color={C.primary} />
                        </View>
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 12, flex: 1, lineHeight: 18 }}>
                            Chaque véhicule doit disposer d'un contrôle technique valide et d'une assurance à jour pour garantir la sécurité.
                        </Typography>
                    </View>
                </Card>

                <View style={styles.sectionHeader}>
                    <ClipboardCheck size={20} color={C.textPrimary} />
                    <Typography variant="bodyBold" style={{ marginLeft: 10, color: C.textPrimary }}>Documents Obligatoires</Typography>
                </View>

                {renderDocPicker('Contrôle technique', 'technicalControl', Camera)}
                {renderDocPicker('Carte grise / Assurance', 'insuranceCard', Camera)}

                <View style={[styles.warningBox, { backgroundColor: C.warning + '10', borderColor: C.warning + '20' }]}>
                    <AlertTriangle size={20} color={C.warning} />
                    <Typography variant="micro" style={{ color: C.warning, marginLeft: 12, flex: 1, fontWeight: '700', lineHeight: 16 }}>
                        La vérification prend généralement 24h à 48h. Une notification vous sera envoyée une fois validé.
                    </Typography>
                </View>

                <View style={styles.footer}>
                    <Button
                        label="Soumettre les documents"
                        onPress={handleSubmit}
                        loading={loading}
                        fullWidth
                        size="lg"
                        leftIcon={<Upload size={20} color="#FFF" />}
                    />
                    <Typography
                        variant="micro"
                        align="center"
                        style={{ color: C.textMuted, marginTop: 20 }}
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
    scroll: {
        padding: spacing.xl,
    },
    infoBox: {
        padding: spacing.lg,
        borderRadius: 20,
        marginBottom: spacing.xl,
        ...shadows.sm,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.lg,
        marginLeft: 4,
    },
    docItem: {
        marginBottom: spacing.xl,
    },
    docTitle: {
        letterSpacing: 0.5,
        marginBottom: 8,
        marginLeft: 4,
    },
    pickerBox: {
        height: 180,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        ...shadows.sm,
    },
    pickerContent: {
        alignItems: 'center',
    },
    iconCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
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
        backgroundColor: 'rgba(0,0,0,0.3)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkBadge: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.md,
    },
    warningBox: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: spacing.xl,
    },
    footer: {
        marginTop: spacing.md,
    },
});

export default TechnicalVerificationScreen;
