import React from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Alert,
    StatusBar,
    RefreshControl,
    ActivityIndicator,
} from 'react-native';
import {
    ChevronLeft,
    CreditCard,
    FileText,
    CheckCircle2,
    Clock,
    XCircle,
    Info,
    Plus,
    RefreshCw,
    ShieldCheck,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Image as ExpoImage } from 'expo-image';
import { Typography, Card } from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../store/authStore';
import { driverDocumentsApi, DriverDocument, DriverDocumentType } from '../../services/driver.service';

interface SlotDef {
    type: DriverDocumentType;
    title: string;
    hint: string;
}

const SECTIONS: { heading: string; icon: any; slots: SlotDef[] }[] = [
    {
        heading: 'Permis de conduire',
        icon: FileText,
        slots: [
            { type: 'permis_recto', title: 'Recto', hint: 'Face avant du permis' },
            { type: 'permis_verso', title: 'Verso', hint: 'Face arrière du permis' },
        ],
    },
    {
        heading: 'Documents du véhicule',
        icon: CreditCard,
        slots: [
            { type: 'carte_grise', title: 'Carte grise', hint: 'Certificat d’immatriculation' },
            { type: 'assurance', title: 'Assurance', hint: 'Attestation en cours de validité' },
        ],
    },
];

const STATUS_META = {
    pending: { label: 'En vérification', color: '#F59E0B', Icon: Clock },
    approved: { label: 'Validé', color: '#10B981', Icon: CheckCircle2 },
    rejected: { label: 'Refusé', color: '#EF4444', Icon: XCircle },
} as const;

const DriverDocumentsScreen = () => {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { colors: C, isDark } = useTheme();
    const queryClient = useQueryClient();
    const token = useAuthStore((s) => s.accessToken);

    const { data: docs = [], isLoading, refetch, isRefetching } = useQuery<DriverDocument[]>({
        queryKey: ['driver-documents'],
        queryFn: async () => (await driverDocumentsApi.list()).data.data || [],
    });

    const byType = React.useMemo(() => {
        const m: Partial<Record<DriverDocumentType, DriverDocument>> = {};
        for (const d of docs) m[d.type] = d;
        return m;
    }, [docs]);

    const uploadMutation = useMutation({
        mutationFn: ({ type, uri }: { type: DriverDocumentType; uri: string }) => {
            const ext = (uri.split('.').pop() || 'jpg').toLowerCase().split('?')[0];
            const mime = ext === 'png' ? 'image/png' : ext === 'pdf' ? 'application/pdf' : 'image/jpeg';
            const form = new FormData();
            form.append('type', type);
            form.append('driver_document', { uri, name: `${type}.${ext}`, type: mime } as any);
            return driverDocumentsApi.upload(form);
        },
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-documents'] });
        },
        onError: (err: any) => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Échec', err?.response?.data?.message || "Impossible d'envoyer le document.");
        },
    });

    const pickAndUpload = async (type: DriverDocumentType, fromCamera: boolean) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const perm = fromCamera
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
            Alert.alert('Permission requise', fromCamera ? "Autorisez l'accès à la caméra." : "Autorisez l'accès à la galerie.");
            return;
        }
        const result = fromCamera
            ? await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: true })
            : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true });
        if (result.canceled || !result.assets?.[0]) return;
        uploadMutation.mutate({ type, uri: result.assets[0].uri });
    };

    const chooseSource = (slot: SlotDef) => {
        Alert.alert(slot.title, 'Ajouter une photo du document', [
            { text: 'Prendre une photo', onPress: () => pickAndUpload(slot.type, true) },
            { text: 'Choisir dans la galerie', onPress: () => pickAndUpload(slot.type, false) },
            { text: 'Annuler', style: 'cancel' },
        ]);
    };

    const renderSlot = (slot: SlotDef) => {
        const doc = byType[slot.type];
        const busy = uploadMutation.isPending && uploadMutation.variables?.type === slot.type;
        const meta = doc ? STATUS_META[doc.status] : null;

        return (
            <Card key={slot.type} style={[styles.slotCard, { borderColor: meta ? meta.color + '40' : C.border }]}>
                <View style={styles.slotHeader}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{slot.title}</Typography>
                        <Typography variant="micro" style={{ color: C.textSecondary }}>{slot.hint}</Typography>
                    </View>
                    {meta && (
                        <View style={[styles.badge, { backgroundColor: meta.color + '18' }]}>
                            <meta.Icon size={12} color={meta.color} />
                            <Typography variant="micro" style={{ color: meta.color, fontWeight: '800', marginLeft: 5 }}>
                                {meta.label}
                            </Typography>
                        </View>
                    )}
                </View>

                {doc ? (
                    <>
                        <TouchableOpacity
                            activeOpacity={0.9}
                            disabled={busy}
                            onPress={() => doc.status !== 'approved' && chooseSource(slot)}
                            style={styles.thumbWrap}
                        >
                            <ExpoImage
                                source={{ uri: driverDocumentsApi.fileUrl(doc.id), headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
                                style={styles.thumb}
                                contentFit="cover"
                                transition={150}
                            />
                            {busy && (
                                <View style={styles.thumbOverlay}>
                                    <ActivityIndicator color="#FFF" />
                                </View>
                            )}
                        </TouchableOpacity>

                        {doc.status === 'rejected' && (
                            <View style={[styles.rejectBox, { backgroundColor: '#EF444412' }]}>
                                <Typography variant="micro" style={{ color: '#EF4444', flex: 1 }}>
                                    {doc.rejectionReason || 'Document refusé. Merci de le renvoyer.'}
                                </Typography>
                            </View>
                        )}

                        {doc.status !== 'approved' && (
                            <TouchableOpacity
                                onPress={() => chooseSource(slot)}
                                disabled={busy}
                                style={[styles.reuploadBtn, { borderColor: C.primary + '40' }]}
                            >
                                <RefreshCw size={15} color={C.primary} />
                                <Typography variant="captionBold" style={{ color: C.primary, marginLeft: 8 }}>
                                    {busy ? 'Envoi…' : 'Remplacer le document'}
                                </Typography>
                            </TouchableOpacity>
                        )}
                    </>
                ) : (
                    <TouchableOpacity
                        activeOpacity={0.85}
                        disabled={busy}
                        onPress={() => chooseSource(slot)}
                        style={[styles.picker, { borderColor: C.border, backgroundColor: C.surface }]}
                    >
                        {busy ? (
                            <ActivityIndicator color={C.primary} />
                        ) : (
                            <>
                                <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
                                    <Plus size={22} color={C.primary} />
                                </View>
                                <Typography variant="micro" style={{ color: C.textSecondary, fontWeight: '800', marginTop: 10 }}>
                                    AJOUTER
                                </Typography>
                            </>
                        )}
                    </TouchableOpacity>
                )}
            </Card>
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
                    <Typography variant="h3" style={{ color: C.textPrimary }}>Documents & Assurance</Typography>
                    <View style={{ width: 44 }} />
                </View>
            </View>

            {isLoading ? (
                <View style={styles.center}><ActivityIndicator size="large" color={C.primary} /></View>
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
                    refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={C.primary} />}
                >
                    <Card style={[styles.infoBox, { backgroundColor: C.primary + '0A' }]}>
                        <View style={[styles.infoIcon, { backgroundColor: C.primary + '18' }]}>
                            <ShieldCheck size={18} color={C.primary} />
                        </View>
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 12, flex: 1, lineHeight: 18 }}>
                            Vos documents sont stockés de manière sécurisée et chiffrée. Ils restent privés et ne servent qu’à la vérification par notre équipe.
                        </Typography>
                    </Card>

                    {SECTIONS.map((section) => (
                        <View key={section.heading} style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <section.icon size={18} color={C.textPrimary} />
                                <Typography variant="h4" style={{ marginLeft: 10, color: C.textPrimary }}>{section.heading}</Typography>
                            </View>
                            <View style={styles.row}>
                                {section.slots.map(renderSlot)}
                            </View>
                        </View>
                    ))}

                    <View style={styles.footerNote}>
                        <Info size={14} color={C.textMuted} />
                        <Typography variant="micro" style={{ color: C.textMuted, marginLeft: 8, flex: 1, lineHeight: 16 }}>
                            La vérification prend jusqu’à 24 h. En cas de refus, vous recevez une notification et pouvez renvoyer le document.
                        </Typography>
                    </View>
                </ScrollView>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    headerWrapper: { zIndex: 10, overflow: 'hidden', borderBottomWidth: 1 },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', ...shadows.sm },
    scroll: { padding: spacing.xl },
    infoBox: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 18, marginBottom: 26, ...shadows.sm },
    infoIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    section: { marginBottom: 28 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, marginLeft: 2 },
    row: { flexDirection: 'row', gap: 14 },
    slotCard: { flex: 1, padding: 14, borderRadius: 20, borderWidth: 1.5, ...shadows.sm },
    slotHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
    badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
    thumbWrap: { height: 110, borderRadius: 14, overflow: 'hidden' },
    thumb: { width: '100%', height: '100%' },
    thumbOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center' },
    rejectBox: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 12, marginTop: 10 },
    reuploadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingVertical: 10, marginTop: 10 },
    picker: { height: 130, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center' },
    iconCircle: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    footerNote: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4, paddingHorizontal: 4 },
});

export default DriverDocumentsScreen;
