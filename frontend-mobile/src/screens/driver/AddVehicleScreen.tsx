import React, { useState, useMemo, useRef } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Alert,
    Platform,
    Dimensions,
    Animated,
    KeyboardAvoidingView,
} from 'react-native';
import {
    Car,
    Hash,
    Tag,
    ChevronLeft,
    Check,
    X,
    ImagePlus,
    Minus,
    Plus,
    Camera,
    ShieldCheck,
    Sparkles,
    ThumbsUp,
    CircleDot,
    Wrench,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Typography, Input, Button, Card } from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { vehiclesApi } from '../../services/api';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';

const { width } = Dimensions.get('window');

const PRESET_COLORS = [
    { id: 'blanc', label: 'Blanc', hex: '#FFFFFF' },
    { id: 'noir', label: 'Noir', hex: '#1C1917' },
    { id: 'gris', label: 'Gris', hex: '#9CA3AF' },
    { id: 'argent', label: 'Argent', hex: '#C0C0C0' },
    { id: 'bleu', label: 'Bleu', hex: '#3B82F6' },
    { id: 'rouge', label: 'Rouge', hex: '#EF4444' },
    { id: 'beige', label: 'Beige', hex: '#D4A574' },
    { id: 'vert', label: 'Vert', hex: '#22C55E' },
];

const CONDITIONS = [
    { id: 'excellent', label: 'Excellent', desc: 'Comme neuf', Icon: Sparkles },
    { id: 'bon', label: 'Bon', desc: 'Bien entretenu', Icon: ThumbsUp },
    { id: 'moyen', label: 'Moyen', desc: 'Quelques traces', Icon: CircleDot },
    { id: 'mauvais', label: 'Mauvais', desc: 'À rafraîchir', Icon: Wrench },
];

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: currentYear + 1 - 1990 + 1 }, (_, i) => currentYear + 1 - i);

const STEPS = [
    { title: 'Votre véhicule', subtitle: 'Les informations essentielles', Icon: Car },
    { title: 'Apparence & confort', subtitle: 'Ce que verront les passagers', Icon: Tag },
    { title: 'Photos & validation', subtitle: 'Requises pour la validation administrateur', Icon: Camera },
];

const MAX_PHOTOS = 5;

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
        inputBg: isDark ? colors.surfaceElevated : '#FFF',
        primarySoft: isDark ? 'rgba(59,130,246,0.12)' : `${colors.primary}14`,
    }), [colors, isDark]);

    const [step, setStep] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [form, setForm] = useState({
        make: '',
        model: '',
        color: '',
        condition: 'bon',
        licensePlate: '',
        seats: '4',
        year: String(currentYear),
    });
    const [photos, setPhotos] = useState<{ uri: string; mimeType?: string }[]>([]);

    const setField = (patch: Partial<typeof form>) => {
        setError(null);
        setForm(prev => ({ ...prev, ...patch }));
    };

    // ── step transition animation ────────────────────────
    const anim = useRef(new Animated.Value(1)).current;
    const goToStep = (next: number) => {
        setError(null);
        Animated.timing(anim, { toValue: 0, duration: 110, useNativeDriver: true }).start(() => {
            setStep(next);
            Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        });
    };

    const handleBack = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (step > 0) goToStep(step - 1);
        else navigation.goBack();
    };

    // ── photos ───────────────────────────────────────────
    const pickFromLibrary = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            quality: 0.8,
            selectionLimit: MAX_PHOTOS - photos.length,
        });
        if (!result.canceled && result.assets.length > 0) {
            setError(null);
            setPhotos(prev => [...prev, ...result.assets.map(a => ({ uri: a.uri, mimeType: a.mimeType }))].slice(0, MAX_PHOTOS));
        }
    };

    const takePhoto = async () => {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
        const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
        if (!result.canceled && result.assets.length > 0) {
            setError(null);
            setPhotos(prev => [...prev, { uri: result.assets[0].uri, mimeType: result.assets[0].mimeType }].slice(0, MAX_PHOTOS));
        }
    };

    const addPhotos = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        Alert.alert('Ajouter une photo', 'Choisissez une source', [
            { text: 'Caméra', onPress: takePhoto },
            { text: 'Galerie', onPress: pickFromLibrary },
            { text: 'Annuler', style: 'cancel' },
        ]);
    };

    const removePhoto = (uri: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setPhotos(prev => prev.filter(p => p.uri !== uri));
    };

    // ── submit ───────────────────────────────────────────
    // If the vehicle was created but the photo upload failed, remember its id
    // so a retry only re-uploads photos instead of creating a duplicate car.
    const createdVehicleIdRef = useRef<string | null>(null);

    // The gallery's reported mimeType describes the ORIGINAL asset (often
    // image/heif on phones) — the file expo exports is a re-encoded jpeg/png.
    // Derive the type from the exported file's extension instead.
    const photoFilePart = (uri: string, index: number) => {
        const name = uri.split('/').pop() || `photo-${index}.jpg`;
        const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
        const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        return {
            uri,
            name: /jpe?g|png|webp/.test(ext) ? name : `${name}.jpg`,
            type,
        } as any;
    };

    const addMutation = useMutation({
        mutationFn: async (data: any) => {
            let vehicleId = createdVehicleIdRef.current;
            if (!vehicleId) {
                const res = await vehiclesApi.create(data);
                const vehicle = res.data?.data ?? res.data;
                vehicleId = vehicle?.id ?? null;
                createdVehicleIdRef.current = vehicleId;
            }
            if (vehicleId && photos.length > 0) {
                const formData = new FormData();
                photos.forEach((p, i) => formData.append('photos', photoFilePart(p.uri, i)));
                await vehiclesApi.uploadPhotos(vehicleId, formData);
            }
            return vehicleId;
        },
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] });
            Alert.alert(
                'Véhicule ajouté ✓',
                'Votre véhicule et ses photos ont été envoyés. Il sera examiné par un administrateur avant de pouvoir publier des trajets.',
                [{ text: 'OK', onPress: () => navigation.goBack() }]
            );
        },
        onError: (err: any) => {
            console.error('Add vehicle error:', err, err?.response?.data);
            const serverMsg = err?.response?.data?.message;
            Alert.alert(
                'Erreur',
                createdVehicleIdRef.current
                    ? `Le véhicule a été créé mais l'envoi des photos a échoué${serverMsg ? ` (${serverMsg})` : ''}. Appuyez à nouveau pour réessayer l'envoi.`
                    : serverMsg || "Impossible d'ajouter le véhicule. Réessayez."
            );
        }
    });

    const handleNext = () => {
        if (step === 0) {
            if (!form.make.trim() || !form.model.trim()) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                setError('Indiquez la marque et le modèle de votre véhicule.');
                return;
            }
            if (!form.licensePlate.trim()) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                setError("Le numéro d'immatriculation est obligatoire.");
                return;
            }
        }
        if (step < STEPS.length - 1) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            goToStep(step + 1);
            return;
        }
        // final step → submit
        if (photos.length === 0) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setError("Ajoutez au moins une photo — elle est nécessaire pour la validation par l'administrateur.");
            return;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        addMutation.mutate({
            ...form,
            licensePlate: form.licensePlate.trim().toUpperCase(),
            seats: parseInt(form.seats) || 4,
            year: parseInt(form.year) || currentYear,
        });
    };

    const adjustSeats = (dir: number) => {
        const val = Math.min(8, Math.max(2, (parseInt(form.seats) || 4) + dir));
        setField({ seats: String(val) });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const styles = useMemo(() => getStyles(D), [D]);
    const { Icon: StepIcon, title, subtitle } = STEPS[step];
    const selectedColor = PRESET_COLORS.find(c => c.label === form.color);
    const selectedCondition = CONDITIONS.find(c => c.id === form.condition);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.03 : 0.05 }]}
                contentFit="cover"
            />

            {/* Header + progress */}
            <View style={[styles.headerWrapper, { borderBottomColor: colors.border }]}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={handleBack}>
                        <ChevronLeft size={24} color={colors.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3">Nouveau véhicule</Typography>
                    <View style={{ width: 40 }} />
                </View>
                <View style={styles.progressRow}>
                    {STEPS.map((_, i) => (
                        <View
                            key={i}
                            style={[
                                styles.progressSeg,
                                { backgroundColor: i <= step ? colors.primary : colors.border },
                            ]}
                        />
                    ))}
                </View>
                <Typography variant="micro" color={colors.textMuted} align="center" style={{ paddingBottom: spacing.md }}>
                    Étape {step + 1} sur {STEPS.length}
                </Typography>
            </View>

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scroll}
                    keyboardShouldPersistTaps="handled"
                >
                    <Animated.View
                        style={{
                            opacity: anim,
                            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
                        }}
                    >
                        {/* Step hero */}
                        <View style={styles.hero}>
                            <View style={[styles.heroIcon, { backgroundColor: D.primarySoft }]}>
                                <StepIcon size={26} color={colors.primary} />
                            </View>
                            <Typography variant="h3" style={{ marginTop: 12 }}>{title}</Typography>
                            <Typography variant="caption" color={colors.textSecondary} align="center" style={{ marginTop: 4 }}>
                                {subtitle}
                            </Typography>
                        </View>

                        {/* ─── STEP 1 : essentials ─── */}
                        {step === 0 && (
                            <View style={styles.formContainer}>
                                <Input
                                    label="Marque"
                                    value={form.make}
                                    onChangeText={(t) => setField({ make: t })}
                                    placeholder="Ex: Toyota"
                                    leftIcon={<Tag size={18} color={colors.primary} />}
                                    required
                                />
                                <Input
                                    label="Modèle"
                                    value={form.model}
                                    onChangeText={(t) => setField({ model: t })}
                                    placeholder="Ex: Corolla"
                                    leftIcon={<Car size={18} color={colors.primary} />}
                                    required
                                />
                                <Input
                                    label="Plaque d'immatriculation"
                                    value={form.licensePlate}
                                    onChangeText={(t) => setField({ licensePlate: t })}
                                    placeholder="Ex: 123456-116-31"
                                    leftIcon={<Hash size={18} color={colors.primary} />}
                                    autoCapitalize="characters"
                                    required
                                />

                                <View>
                                    <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                                        ANNÉE
                                    </Typography>
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}>
                                        {YEARS.map((y) => {
                                            const active = String(y) === form.year;
                                            return (
                                                <TouchableOpacity
                                                    key={y}
                                                    onPress={() => {
                                                        setField({ year: String(y) });
                                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    }}
                                                    style={[
                                                        styles.chip,
                                                        {
                                                            backgroundColor: active ? colors.primary : D.inputBg,
                                                            borderColor: active ? colors.primary : colors.border,
                                                        },
                                                    ]}
                                                >
                                                    <Typography
                                                        variant="caption"
                                                        color={active ? '#FFF' : colors.textPrimary}
                                                        style={{ fontWeight: '700' }}
                                                    >
                                                        {y}
                                                    </Typography>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                </View>
                            </View>
                        )}

                        {/* ─── STEP 2 : appearance & comfort ─── */}
                        {step === 1 && (
                            <View style={styles.formContainer}>
                                <View>
                                    <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                                        COULEUR
                                    </Typography>
                                    <View style={styles.colorGrid}>
                                        {PRESET_COLORS.map((c) => {
                                            const active = form.color === c.label;
                                            return (
                                                <TouchableOpacity
                                                    key={c.id}
                                                    onPress={() => {
                                                        setField({ color: c.label });
                                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    }}
                                                    style={[
                                                        styles.colorTile,
                                                        {
                                                            backgroundColor: active ? D.primarySoft : D.inputBg,
                                                            borderColor: active ? colors.primary : colors.border,
                                                        },
                                                    ]}
                                                >
                                                    <View style={[styles.colorSwatch, { backgroundColor: c.hex, borderColor: colors.border }]}>
                                                        {active && (
                                                            <Check size={13} color={c.id === 'blanc' || c.id === 'argent' || c.id === 'beige' ? '#333' : '#FFF'} />
                                                        )}
                                                    </View>
                                                    <Typography
                                                        variant="micro"
                                                        color={active ? colors.primary : colors.textSecondary}
                                                        style={{ marginTop: 6, fontWeight: active ? '700' : '500' }}
                                                    >
                                                        {c.label}
                                                    </Typography>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                <View>
                                    <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                                        ÉTAT DU VÉHICULE
                                    </Typography>
                                    <View style={styles.conditionGrid}>
                                        {CONDITIONS.map(({ id, label, desc, Icon }) => {
                                            const active = form.condition === id;
                                            return (
                                                <TouchableOpacity
                                                    key={id}
                                                    onPress={() => {
                                                        setField({ condition: id });
                                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    }}
                                                    style={[
                                                        styles.conditionCard,
                                                        {
                                                            backgroundColor: active ? D.primarySoft : D.inputBg,
                                                            borderColor: active ? colors.primary : colors.border,
                                                        },
                                                    ]}
                                                >
                                                    <Icon size={18} color={active ? colors.primary : colors.textSecondary} />
                                                    <Typography
                                                        variant="caption"
                                                        color={active ? colors.primary : colors.textPrimary}
                                                        style={{ fontWeight: '700', marginTop: 6 }}
                                                    >
                                                        {label}
                                                    </Typography>
                                                    <Typography variant="micro" color={colors.textMuted}>
                                                        {desc}
                                                    </Typography>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                <View>
                                    <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                                        PLACES PASSAGERS
                                    </Typography>
                                    <View style={[styles.seatsRow, { backgroundColor: D.inputBg, borderColor: colors.border }]}>
                                        <TouchableOpacity
                                            onPress={() => adjustSeats(-1)}
                                            style={[styles.seatsBtn, { backgroundColor: D.primarySoft }]}
                                        >
                                            <Minus size={20} color={colors.primary} />
                                        </TouchableOpacity>
                                        <View style={{ alignItems: 'center' }}>
                                            <Typography variant="h2">{form.seats}</Typography>
                                            <Typography variant="micro" color={colors.textMuted}>places</Typography>
                                        </View>
                                        <TouchableOpacity
                                            onPress={() => adjustSeats(1)}
                                            style={[styles.seatsBtn, { backgroundColor: D.primarySoft }]}
                                        >
                                            <Plus size={20} color={colors.primary} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        )}

                        {/* ─── STEP 3 : photos + recap ─── */}
                        {step === 2 && (
                            <View style={styles.formContainer}>
                                <View>
                                    <View style={styles.photoHeader}>
                                        <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                                            PHOTOS DU VÉHICULE *
                                        </Typography>
                                        <Typography variant="micro" color={colors.textMuted}>
                                            {photos.length}/{MAX_PHOTOS}
                                        </Typography>
                                    </View>

                                    {photos.length === 0 ? (
                                        <TouchableOpacity
                                            onPress={addPhotos}
                                            style={[styles.photoEmpty, { borderColor: colors.primary, backgroundColor: D.primarySoft }]}
                                        >
                                            <ImagePlus size={32} color={colors.primary} />
                                            <Typography variant="bodyBold" color={colors.primary} style={{ marginTop: 10 }}>
                                                Ajouter des photos
                                            </Typography>
                                            <Typography variant="micro" color={colors.textSecondary} align="center" style={{ marginTop: 4, paddingHorizontal: 20 }}>
                                                Caméra ou galerie — l'administrateur s'en sert pour valider votre véhicule
                                            </Typography>
                                        </TouchableOpacity>
                                    ) : (
                                        <>
                                            {/* Cover photo */}
                                            <View style={styles.coverWrap}>
                                                <Image source={{ uri: photos[0].uri }} style={styles.coverImg} contentFit="cover" />
                                                <View style={styles.coverBadge}>
                                                    <Typography variant="micro" color="#FFF" style={{ fontWeight: '700' }}>
                                                        Photo principale
                                                    </Typography>
                                                </View>
                                                <TouchableOpacity
                                                    onPress={() => removePhoto(photos[0].uri)}
                                                    style={styles.photoRemove}
                                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                >
                                                    <X size={14} color="#FFF" />
                                                </TouchableOpacity>
                                            </View>
                                            {/* Secondary photos */}
                                            <View style={styles.photoGrid}>
                                                {photos.slice(1).map((p) => (
                                                    <View key={p.uri} style={styles.photoTile}>
                                                        <Image source={{ uri: p.uri }} style={styles.photoImg} contentFit="cover" />
                                                        <TouchableOpacity
                                                            onPress={() => removePhoto(p.uri)}
                                                            style={styles.photoRemove}
                                                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                        >
                                                            <X size={12} color="#FFF" />
                                                        </TouchableOpacity>
                                                    </View>
                                                ))}
                                                {photos.length < MAX_PHOTOS && (
                                                    <TouchableOpacity
                                                        onPress={addPhotos}
                                                        style={[styles.photoAdd, { borderColor: colors.border, backgroundColor: D.inputBg }]}
                                                    >
                                                        <ImagePlus size={20} color={colors.primary} />
                                                        <Typography variant="micro" color={colors.textSecondary} style={{ marginTop: 4 }}>
                                                            Ajouter
                                                        </Typography>
                                                    </TouchableOpacity>
                                                )}
                                            </View>
                                        </>
                                    )}
                                </View>

                                {/* Recap */}
                                <View>
                                    <Typography variant="labelBold" color={colors.textSecondary} style={styles.label}>
                                        RÉCAPITULATIF
                                    </Typography>
                                    <Card variant="outlined" style={styles.recapCard}>
                                        <View style={styles.recapRow}>
                                            {selectedColor ? (
                                                <View style={[styles.recapDot, { backgroundColor: selectedColor.hex, borderColor: colors.border }]} />
                                            ) : (
                                                <Car size={18} color={colors.primary} />
                                            )}
                                            <View style={{ flex: 1, marginLeft: 10 }}>
                                                <Typography variant="bodyBold">
                                                    {form.make} {form.model}
                                                </Typography>
                                                <Typography variant="micro" color={colors.textMuted}>
                                                    {form.year} • {form.seats} places • État {selectedCondition?.label.toLowerCase() ?? form.condition}
                                                    {selectedColor ? ` • ${selectedColor.label}` : ''}
                                                </Typography>
                                            </View>
                                        </View>
                                        <View style={styles.plateBadge}>
                                            <Typography variant="caption" color="#FFF" style={styles.plateText}>
                                                {form.licensePlate.toUpperCase() || '——'}
                                            </Typography>
                                        </View>
                                    </Card>
                                </View>

                                <View style={[styles.adminNote, { backgroundColor: D.primarySoft }]}>
                                    <ShieldCheck size={18} color={colors.primary} />
                                    <Typography variant="micro" color={colors.textSecondary} style={{ marginLeft: 10, flex: 1 }}>
                                        Votre véhicule sera examiné par un administrateur. Vous pourrez publier des trajets dès qu'il est validé.
                                    </Typography>
                                </View>
                            </View>
                        )}

                        {/* Inline error */}
                        {error && (
                            <Typography variant="caption" color="#EF4444" align="center" style={{ marginTop: 18 }}>
                                {error}
                            </Typography>
                        )}

                        {/* Footer */}
                        <View style={styles.footer}>
                            <Button
                                label={step < STEPS.length - 1 ? 'Continuer' : 'Envoyer pour validation'}
                                onPress={handleNext}
                                loading={addMutation.isPending}
                                fullWidth
                            />
                            {step === STEPS.length - 1 && (
                                <Typography variant="micro" color={colors.textSecondary} align="center" style={{ marginTop: 15 }}>
                                    En ajoutant un véhicule, vous acceptez nos conditions d'utilisation concernant le transport de passagers.
                                </Typography>
                            )}
                        </View>
                    </Animated.View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
};

const TILE = (width - spacing.xl * 2 - 20) / 3;

const getStyles = (D: any) => StyleSheet.create({
    container: {
        flex: 1,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        borderBottomWidth: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.md,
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
    progressRow: {
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: spacing.xl,
        marginBottom: 6,
    },
    progressSeg: {
        flex: 1,
        height: 4,
        borderRadius: 2,
    },
    scroll: {
        padding: spacing.xl,
        paddingBottom: 60,
    },
    hero: {
        alignItems: 'center',
        marginBottom: 28,
    },
    heroIcon: {
        width: 60,
        height: 60,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    formContainer: {
        gap: 22,
    },
    label: {
        letterSpacing: 0.5,
        marginBottom: 10,
        marginLeft: 4,
    },
    chip: {
        paddingVertical: 10,
        paddingHorizontal: 18,
        borderRadius: 12,
        borderWidth: 1.5,
    },
    colorGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    colorTile: {
        width: (width - spacing.xl * 2 - 30) / 4,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1.5,
        alignItems: 'center',
    },
    colorSwatch: {
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    conditionGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    conditionCard: {
        width: (width - spacing.xl * 2 - 10) / 2,
        padding: 14,
        borderRadius: 16,
        borderWidth: 1.5,
    },
    seatsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 16,
        borderWidth: 1.5,
        paddingVertical: 12,
        paddingHorizontal: 16,
    },
    seatsBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    photoHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingRight: 4,
    },
    photoEmpty: {
        borderRadius: 20,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        paddingVertical: 36,
        alignItems: 'center',
    },
    coverWrap: {
        width: '100%',
        aspectRatio: 16 / 10,
        borderRadius: 18,
        overflow: 'hidden',
        marginBottom: 10,
    },
    coverImg: {
        width: '100%',
        height: '100%',
    },
    coverBadge: {
        position: 'absolute',
        bottom: 8,
        left: 8,
        backgroundColor: 'rgba(0,0,0,0.55)',
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: 8,
    },
    photoGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    photoTile: {
        width: TILE,
        aspectRatio: 1,
        borderRadius: 14,
        overflow: 'hidden',
        position: 'relative',
    },
    photoImg: {
        width: '100%',
        height: '100%',
    },
    photoRemove: {
        position: 'absolute',
        top: 6,
        right: 6,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: 'rgba(0,0,0,0.65)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    photoAdd: {
        width: TILE,
        aspectRatio: 1,
        borderRadius: 14,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        justifyContent: 'center',
        alignItems: 'center',
    },
    recapCard: {
        padding: 16,
        borderRadius: 16,
    },
    recapRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    recapDot: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 1,
    },
    plateBadge: {
        alignSelf: 'flex-start',
        backgroundColor: '#0F172A',
        borderRadius: 8,
        paddingVertical: 6,
        paddingHorizontal: 14,
        marginTop: 12,
    },
    plateText: {
        fontWeight: '800',
        letterSpacing: 2,
    },
    adminNote: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 14,
        padding: 14,
    },
    footer: {
        marginTop: 36,
    },
});

export default AddVehicleScreen;
