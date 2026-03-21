import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Image,
    Alert,
    Platform,
    StatusBar,
} from 'react-native';
import {
    ChevronLeft,
    CreditCard,
    FileText,
    CheckCircle2,
    Info,
    Camera
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../store/authStore';
import * as ImagePicker from 'expo-image-picker';
import { Typography, Button, Card } from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { Image as ExpoImage } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DriverDocumentsScreen = () => {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { colors: C, isDark } = useTheme();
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
                <Typography variant="label" style={[styles.docTitle, { color: C.textSecondary }]}>
                    {title.toUpperCase()}
                </Typography>
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => pickImage(key)}
                >
                    <Card 
                        style={[
                            styles.pickerBox, 
                            { 
                                borderColor: isSelected ? C.primary : C.border,
                                borderStyle: isSelected ? 'solid' : 'dashed',
                                backgroundColor: isSelected ? C.primary + '05' : C.surface,
                                borderWidth: 1.5,
                            }
                        ]}
                    >
                        {isSelected ? (
                            <View style={styles.previewContainer}>
                                <Image source={{ uri: docs[key] as string }} style={styles.previewImage} />
                                <View style={styles.selectedOverlay}>
                                    <View style={[styles.checkBadge, { backgroundColor: C.success }]}>
                                        <CheckCircle2 size={20} color="#FFF" />
                                    </View>
                                </View>
                            </View>
                        ) : (
                            <View style={styles.pickerContent}>
                                <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
                                    <Icon size={24} color={C.primary} />
                                </View>
                                <Typography variant="micro" style={{ color: C.textSecondary, fontWeight: '800', marginTop: 12 }}>
                                    AJOUTER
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
                    <TouchableOpacity
                        style={[styles.backBtn, { backgroundColor: C.surface }]}
                        onPress={() => {
                            Alert.alert(
                                'Quitter',
                                'Voulez-vous annuler l\'envoi des documents ?',
                                [
                                    { text: 'Annuler', style: 'cancel' },
                                    { text: 'Oui, quitter', onPress: () => navigation.goBack(), style: 'destructive' }
                                ]
                            );
                        }}
                    >
                        <ChevronLeft size={24} color={C.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3" style={{ color: C.textPrimary }}>Documents</Typography>
                    <View style={{ width: 44 }} />
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}>
                <Card style={styles.infoBox}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.primary + '15', alignItems: 'center', justifyContent: 'center' }}>
                            <Info size={18} color={C.primary} />
                        </View>
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 12, flex: 1, lineHeight: 18 }}>
                            Vos documents sont stockés en toute sécurité et ne seront utilisés que pour la vérification de votre identité.
                        </Typography>
                    </View>
                </Card>

                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <CreditCard size={20} color={C.textPrimary} />
                        <Typography variant="h4" style={{ marginLeft: 12, color: C.textPrimary }}>Carte d'Identité Nationale</Typography>
                    </View>
                    <View style={styles.row}>
                        {renderDocPicker('Recto', 'idFront', Camera)}
                        {renderDocPicker('Verso', 'idBack', Camera)}
                    </View>
                </View>

                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <FileText size={20} color={C.textPrimary} />
                        <Typography variant="h4" style={{ marginLeft: 12, color: C.textPrimary }}>Permis de Conduire</Typography>
                    </View>
                    <View style={styles.row}>
                        {renderDocPicker('Recto', 'licenseFront', Camera)}
                        {renderDocPicker('Verso', 'licenseBack', Camera)}
                    </View>
                </View>

                <View style={styles.footer}>
                    <Button
                        label="Soumettre pour vérification"
                        onPress={handleSubmit}
                        loading={loading}
                        fullWidth
                        size="lg"
                    />
                    <Typography
                        variant="micro"
                        align="center"
                        style={{ color: C.textMuted, marginTop: 20, paddingHorizontal: 20, lineHeight: 16 }}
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
        padding: 16,
        borderRadius: 20,
        marginBottom: 30,
        ...shadows.sm,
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
        letterSpacing: 0.5,
        marginBottom: 8,
        marginLeft: 4,
    },
    pickerBox: {
        height: 120,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        ...shadows.sm,
    },
    pickerContent: {
        alignItems: 'center',
    },
    iconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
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
        backgroundColor: 'rgba(0,0,0,0.2)',
    },
    checkBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.md,
    },
    footer: {
        marginTop: 10,
        marginBottom: 50,
    },
});

export default DriverDocumentsScreen;
