/**
 * DriverVehiclesScreen.tsx
 * Premium vehicle management with photo-hero cards, photo management modal,
 * and enhanced visual design using UI/UX Pro Max tokens.
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
    View, StyleSheet, TouchableOpacity, ScrollView,
    Alert, Platform, FlatList, ActivityIndicator, RefreshControl,
} from 'react-native';
import {
    Plus, Camera, Edit3, Trash2, ChevronLeft, ShieldCheck,
    Car, Calendar, Users, Palette, Clock, X, ImagePlus,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { vehiclesApi } from '../../services/api';
import { Typography, Button, Card, Modal, Badge } from '../../components/index';
import { spacing, radius, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import http from '../../services/http';
import Animated, {
    FadeInDown, FadeInUp, useSharedValue,
    useAnimatedStyle, withSpring,
} from 'react-native-reanimated';

const API_BASE = http.defaults.baseURL?.replace('/api', '') ?? '';

// ── Photo Manager Modal ────────────────────────────────────────────────────────

function PhotoModal({
    visible, vehicle, onClose, onRefresh,
}: {
    visible: boolean;
    vehicle: any;
    onClose: () => void;
    onRefresh: () => void;
}) {
    const { colors, isDark } = useTheme();
    const [photos, setPhotos] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);

    React.useEffect(() => {
        if (visible && vehicle?.id) {
            setLoading(true);
            vehiclesApi.getPhotos(vehicle.id)
                .then(r => setPhotos(r.data?.data ?? []))
                .catch(() => setPhotos([]))
                .finally(() => setLoading(false));
        }
    }, [visible, vehicle?.id]);

    const handlePickAndUpload = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            quality: 0.8,
            selectionLimit: 5,
        });
        if (result.canceled) return;

        setUploading(true);
        try {
            const formData = new FormData();
            result.assets.forEach((asset, i) => {
                const uri = asset.uri;
                const name = uri.split('/').pop() || `photo-${i}.jpg`;
                const type = asset.mimeType || 'image/jpeg';
                formData.append('photos', { uri, name, type } as any);
            });
            await vehiclesApi.uploadPhotos(vehicle.id, formData);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            // Re-fetch
            const r = await vehiclesApi.getPhotos(vehicle.id);
            setPhotos(r.data?.data ?? []);
            onRefresh();
        } catch (e) {
            Alert.alert('Erreur', "Impossible d'uploader les photos.");
        } finally {
            setUploading(false);
        }
    };

    const handleDeletePhoto = (photoId: string) => {
        Alert.alert('Supprimer la photo ?', 'Cette action est irréversible.', [
            { text: 'Annuler', style: 'cancel' },
            {
                text: 'Supprimer', style: 'destructive', onPress: async () => {
                    await vehiclesApi.deletePhoto(vehicle.id, photoId).catch(() => {});
                    setPhotos(prev => prev.filter(p => p.id !== photoId));
                    onRefresh();
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                },
            },
        ]);
    };

    return (
        <Modal visible={visible} onClose={onClose} title={`Photos — ${vehicle?.make} ${vehicle?.model}`}>
            <View style={{ minHeight: 300 }}>
                {loading ? (
                    <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
                ) : photos.length === 0 ? (
                    <View style={pm.emptyWrap}>
                        <Camera size={48} color={colors.border} />
                        <Typography variant="body" color={colors.textSecondary} style={{ marginTop: 12, textAlign: 'center' }}>
                            Aucune photo pour ce véhicule
                        </Typography>
                    </View>
                ) : (
                    <View style={pm.grid}>
                        {photos.map((photo) => (
                            <TouchableOpacity
                                key={photo.id}
                                activeOpacity={0.8}
                                onLongPress={() => handleDeletePhoto(photo.id)}
                                style={[pm.photoTile, { borderColor: colors.border }]}
                            >
                                <Image
                                    source={{ uri: photo.url?.startsWith('http') ? photo.url : `${API_BASE}${photo.url}` }}
                                    style={pm.photoImage}
                                    contentFit="cover"
                                />
                                <TouchableOpacity
                                    style={pm.deleteCorner}
                                    onPress={() => handleDeletePhoto(photo.id)}
                                >
                                    <X size={12} color="#FFF" />
                                </TouchableOpacity>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                <Button
                    label={uploading ? 'Envoi en cours...' : 'Ajouter des photos'}
                    onPress={handlePickAndUpload}
                    loading={uploading}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: 20 }}
                />
                <Typography variant="micro" color={colors.textMuted} style={{ textAlign: 'center', marginTop: 8 }}>
                    Maintenir enfoncé pour supprimer une photo
                </Typography>
            </View>
        </Modal>
    );
}

// ── Vehicle Card ───────────────────────────────────────────────────────────────

function VehicleCard({
    item, index, onPhotos, onEdit, onDelete,
}: {
    item: any; index: number;
    onPhotos: () => void; onEdit: () => void; onDelete: () => void;
}) {
    const { colors, isDark } = useTheme();
    const [coverUrl, setCoverUrl] = useState<string | null>(null);

    React.useEffect(() => {
        vehiclesApi.getPhotos(item.id)
            .then(r => {
                const arr = r.data?.data ?? [];
                if (arr.length > 0) {
                    const url = arr[0].url;
                    setCoverUrl(url?.startsWith('http') ? url : `${API_BASE}${url}`);
                }
            }).catch(() => {});
    }, [item.id]);

    const isVerified = item.is_verified || item.isVerified;
    const statusBadge = isVerified
        ? { label: 'VÉRIFIÉ', color: colors.success, bg: colors.successBg }
        : { label: 'EN ATTENTE', color: colors.warning, bg: colors.warningBg };

    const specs = [
        { icon: ShieldCheck, label: item.condition || 'Bon', color: colors.primary },
        { icon: Palette, label: item.color || '—', color: colors.info },
        { icon: Users, label: `${item.seats || 4} places`, color: colors.textSecondary },
        { icon: Calendar, label: item.year || '—', color: colors.textSecondary },
    ];

    return (
        <Animated.View entering={FadeInDown.delay(index * 80).springify()}>
            <View style={[vc.card, { backgroundColor: colors.surface, borderColor: colors.border, ...shadows.md }]}>
                {/* Photo Hero */}
                <View style={vc.heroContainer}>
                    {coverUrl ? (
                        <Image source={{ uri: coverUrl }} style={vc.heroImage} contentFit="cover" />
                    ) : (
                        <View style={[vc.heroPlaceholder, { backgroundColor: isDark ? colors.surfaceElevated : colors.lightGray }]}>
                            <Car size={40} color={colors.border} />
                            <TouchableOpacity style={[vc.addPhotoOverlay, { borderColor: colors.primary + '50' }]} onPress={onPhotos}>
                                <ImagePlus size={16} color={colors.primary} />
                                <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700', marginLeft: 6 }}>
                                    Ajouter une photo
                                </Typography>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Gradient overlay */}
                    <LinearGradient
                        colors={['transparent', 'rgba(0,0,0,0.65)']}
                        style={vc.heroGradient}
                    />

                    {/* Vehicle name overlay */}
                    <View style={vc.heroTextOverlay}>
                        <Typography variant="h2" color="#FFF" style={{ fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } }}>
                            {item.make} {item.model}
                        </Typography>
                        <Typography variant="caption" color="rgba(255,255,255,0.85)" style={{ fontWeight: '600', letterSpacing: 0.5 }}>
                            {item.license_plate || item.licensePlate || '—'}
                        </Typography>
                    </View>

                    {/* Status badge */}
                    <View style={[vc.statusBadge, { backgroundColor: statusBadge.bg }]}>
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: statusBadge.color, marginRight: 4 }} />
                        <Typography variant="micro" color={statusBadge.color} style={{ fontWeight: '800', letterSpacing: 0.5, fontSize: 9 }}>
                            {statusBadge.label}
                        </Typography>
                    </View>
                </View>

                {/* Specs row */}
                <View style={[vc.specsRow, { borderColor: colors.border }]}>
                    {specs.map((sp, i) => (
                        <View key={i} style={vc.specItem}>
                            <sp.icon size={14} color={sp.color} />
                            <Typography variant="micro" color={colors.textSecondary} style={{ marginLeft: 5, fontWeight: '600' }}>
                                {sp.label}
                            </Typography>
                        </View>
                    ))}
                </View>

                {/* Verified label */}
                {isVerified && (
                    <View style={[vc.verifiedLabel, { backgroundColor: colors.successBg }]}>
                        <ShieldCheck size={14} color={colors.success} />
                        <Typography variant="micro" color={colors.success} style={{ fontWeight: '700', marginLeft: 6 }}>
                            Véhicule Certifié
                        </Typography>
                    </View>
                )}

                {/* Action buttons */}
                <View style={vc.actionsRow}>
                    <TouchableOpacity
                        style={[vc.actionBtn, { borderColor: colors.border }]}
                        onPress={onEdit}
                    >
                        <Edit3 size={14} color={colors.textSecondary} />
                        <Typography variant="micro" color={colors.textSecondary} style={{ fontWeight: '700', marginLeft: 6 }}>
                            Modifier
                        </Typography>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[vc.actionBtn, { borderColor: colors.border }]}
                        onPress={onPhotos}
                    >
                        <Camera size={14} color={colors.primary} />
                        <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700', marginLeft: 6 }}>
                            Photos
                        </Typography>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[vc.deleteBtn, { backgroundColor: colors.dangerBg }]}
                        onPress={onDelete}
                    >
                        <Trash2 size={16} color={colors.danger} />
                    </TouchableOpacity>
                </View>
            </View>
        </Animated.View>
    );
}

// ── Empty State ────────────────────────────────────────────────────────────────

function EmptyState() {
    const { colors } = useTheme();
    const navigation = useNavigation<any>();

    return (
        <View style={es.container}>
            <Animated.View entering={FadeInUp.springify()} style={es.inner}>
                <View style={[es.iconCircle, { backgroundColor: colors.primaryDim }]}>
                    <Car size={48} color={colors.primary} />
                </View>
                <Typography variant="h3" style={{ textAlign: 'center', marginTop: 24 }}>
                    Aucun véhicule ajouté
                </Typography>
                <Typography variant="body" color={colors.textSecondary} style={{ textAlign: 'center', marginTop: 8, lineHeight: 22 }}>
                    Ajoutez votre véhicule pour publier{'\n'}des trajets et accepter des courses
                </Typography>
                <Button
                    label="Ajouter mon premier véhicule"
                    onPress={() => navigation.navigate('AddVehicle')}
                    variant="primary"
                    fullWidth
                    style={{ marginTop: 32 }}
                />
            </Animated.View>
        </View>
    );
}

// ── Main Screen ────────────────────────────────────────────────────────────────

const DriverVehiclesScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const queryClient = useQueryClient();

    const [photoModalVehicle, setPhotoModalVehicle] = useState<any>(null);

    const { data, isLoading, refetch } = useQuery({
        queryKey: ['driver-vehicles'],
        queryFn: async () => {
            const res = await vehiclesApi.getMyVehicles();
            return res.data?.data ?? res.data ?? [];
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => vehiclesApi.delete(id),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] });
        },
    });

    const handleDelete = (vehicle: any) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        Alert.alert(
            'Supprimer ce véhicule ?',
            `${vehicle.make} ${vehicle.model} sera définitivement supprimé.`,
            [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Supprimer', style: 'destructive', onPress: () => deleteMutation.mutate(vehicle.id) },
            ]
        );
    };

    const vehicles = Array.isArray(data) ? data : [];

    return (
        <View style={[ms.container, { backgroundColor: colors.background }]}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.03 : 0.05 }]}
                contentFit="cover"
            />

            {/* Header */}
            <View style={[ms.headerWrapper, { borderBottomColor: colors.border }]}>
                <View style={ms.header}>
                    <TouchableOpacity
                        style={[ms.backBtn, { backgroundColor: colors.surface, ...shadows.sm }]}
                        onPress={() => navigation.goBack()}
                    >
                        <ChevronLeft size={24} color={colors.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3">Mes Véhicules</Typography>
                    <TouchableOpacity
                        style={[ms.addBtn, { backgroundColor: colors.primary }]}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            navigation.navigate('AddVehicle');
                        }}
                    >
                        <Plus size={20} color="#FFF" />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Content */}
            {isLoading ? (
                <View style={ms.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : vehicles.length === 0 ? (
                <EmptyState />
            ) : (
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={ms.scroll}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={false} onRefresh={() => refetch()} colors={[colors.primary]} />
                    }
                >
                    {vehicles.map((v: any, i: number) => (
                        <VehicleCard
                            key={v.id}
                            item={v}
                            index={i}
                            onPhotos={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                setPhotoModalVehicle(v);
                            }}
                            onEdit={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                navigation.navigate('EditVehicle', { vehicleId: v.id, vehicle: v });
                            }}
                            onDelete={() => handleDelete(v)}
                        />
                    ))}
                    <View style={{ height: 40 }} />
                </ScrollView>
            )}

            {/* Photo Modal */}
            <PhotoModal
                visible={!!photoModalVehicle}
                vehicle={photoModalVehicle}
                onClose={() => setPhotoModalVehicle(null)}
                onRefresh={() => queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] })}
            />
        </View>
    );
};

// ── Styles ──────────────────────────────────────────────────────────────────────

const pm = StyleSheet.create({
    emptyWrap: { alignItems: 'center', paddingVertical: 40 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
    photoTile: {
        width: '48%', aspectRatio: 1, borderRadius: 16,
        overflow: 'hidden', borderWidth: 1, position: 'relative',
    },
    photoImage: { width: '100%', height: '100%' },
    deleteCorner: {
        position: 'absolute', top: 6, right: 6,
        width: 24, height: 24, borderRadius: 12,
        backgroundColor: 'rgba(220,38,38,0.85)',
        justifyContent: 'center', alignItems: 'center',
    },
});

const vc = StyleSheet.create({
    card: {
        borderRadius: 24,
        overflow: 'hidden',
        marginBottom: 20,
        borderWidth: StyleSheet.hairlineWidth,
    },
    heroContainer: {
        width: '100%',
        height: 200,
        position: 'relative',
    },
    heroImage: {
        width: '100%',
        height: '100%',
    },
    heroPlaceholder: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    addPhotoOverlay: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1.5,
        borderStyle: 'dashed',
    },
    heroGradient: {
        position: 'absolute',
        bottom: 0, left: 0, right: 0,
        height: 100,
    },
    heroTextOverlay: {
        position: 'absolute',
        bottom: 16, left: 20,
    },
    statusBadge: {
        position: 'absolute', top: 14, right: 14,
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 10, paddingVertical: 5,
        borderRadius: 10,
    },
    specsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    specItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    verifiedLabel: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 10,
    },
    actionsRow: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 10,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    deleteBtn: {
        width: 42, height: 42,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

const es = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', padding: spacing.xl },
    inner: { alignItems: 'center' },
    iconCircle: {
        width: 100, height: 100, borderRadius: 50,
        justifyContent: 'center', alignItems: 'center',
    },
});

const ms = StyleSheet.create({
    container: { flex: 1 },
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
        paddingBottom: spacing.lg,
    },
    backBtn: {
        width: 40, height: 40, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center',
    },
    addBtn: {
        width: 40, height: 40, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center',
    },
    scroll: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default DriverVehiclesScreen;
