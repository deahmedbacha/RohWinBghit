import React, { useState, useCallback } from 'react';
import {
    View,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
    StyleSheet,
    ActivityIndicator,
    Alert,
    Platform,
    Dimensions
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Car,
    Plus,
    Trash2,
    ChevronLeft,
    Calendar,
    Users,
    Palette,
    ShieldCheck,
    Clock,
    AlertCircle,
    ChevronRight,
    Edit3
} from 'lucide-react-native';
import { vehiclesApi } from '../../services/api';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing, radius, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function DriverVehiclesScreen() {
    const navigation = useNavigation<any>();
    const [refreshing, setRefreshing] = useState(false);
    const queryClient = useQueryClient();

    const { data: vehiclesData, isLoading, refetch } = useQuery({
        queryKey: ['driver-vehicles'],
        queryFn: async () => {
            const res = await vehiclesApi.getMyVehicles();
            return res.data.data || [];
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => vehiclesApi.delete(id),
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-vehicles'] });
        },
    });

    const vehicles = vehiclesData || [];

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    }, [refetch]);

    const handleDelete = (id: string, name: string) => {
        Alert.alert(
            'Supprimer le véhicule',
            `Voulez-vous vraiment supprimer ${name} ?`,
            [
                { text: 'Annuler', style: 'cancel' },
                {
                    text: 'Supprimer',
                    style: 'destructive',
                    onPress: () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        deleteMutation.mutate(id);
                    }
                }
            ]
        );
    };

    const verificationInfos: Record<string, { color: string; label: string; icon: any }> = {
        verified: { color: colors.success, label: 'Vérifié', icon: ShieldCheck },
        pending: { color: colors.warning, label: 'En attente', icon: Clock },
        rejected: { color: colors.danger, label: 'Rejeté', icon: AlertCircle },
        unverified: { color: colors.textMuted, label: 'Non vérifié', icon: AlertCircle },
    };

    return (
        <View style={styles.container}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            {/* Premium Header */}
            <View style={styles.headerWrapper}>
                <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={24} color={colors.primary} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: '900' }}>Mes Véhicules</Typography>
                    <TouchableOpacity
                        style={styles.addBtn}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            navigation.navigate('AddVehicle');
                        }}
                    >
                        <Plus size={22} color={colors.textWhite} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
            >
                {isLoading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                ) : vehicles.length > 0 ? (
                    vehicles.map((v: any) => {
                        const status = v.verificationStatus || (v.isVerified ? 'verified' : 'unverified');
                        const statusInfo = verificationInfos[status] || verificationInfos.unverified;
                        const StatusIcon = statusInfo.icon;

                        return (
                            <View
                                key={v.id}
                                style={styles.vehicleCard}
                            >
                                <View style={styles.cardHeader}>
                                    <View style={styles.vehicleMainInfo}>
                                        <View style={styles.vehicleIconCircle}>
                                            <Car size={24} color={colors.primary} />
                                        </View>
                                        <View style={{ marginLeft: 15 }}>
                                            <Typography variant="bodyBold">{v.make} {v.model}</Typography>
                                            <Typography
                                                variant="micro"
                                                color={/^[0-9a-f]{10,}$/i.test(v.licensePlate) ? colors.warning : colors.textMuted}
                                                style={{ textTransform: 'uppercase', fontWeight: '800', letterSpacing: 0.5 }}
                                            >
                                                {/^[0-9a-f]{10,}$/i.test(v.licensePlate) ? 'Plaque à configurer' : (v.licensePlate || 'NB-L-77')}
                                            </Typography>
                                        </View>
                                    </View>
                                    <View style={[styles.statusBadge, { backgroundColor: statusInfo.color + '10', borderColor: statusInfo.color + '30' }]}>
                                        <StatusIcon size={12} color={statusInfo.color} />
                                        <Typography variant="micro" color={statusInfo.label.toUpperCase() === 'VÉRIFIÉ' ? colors.success : statusInfo.color} style={{ fontWeight: '900', marginLeft: 4 }}>{statusInfo.label.toUpperCase()}</Typography>
                                    </View>
                                </View>

                                <View style={styles.detailGrid}>
                                    <View style={styles.detailItem}>
                                        <ShieldCheck size={14} color={colors.textMuted} />
                                        <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 6, textTransform: 'capitalize' }}>
                                            {v.condition || 'Bon'}
                                        </Typography>
                                    </View>
                                    <View style={styles.detailItem}>
                                        <Palette size={14} color={colors.textMuted} />
                                        <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 6 }}>{v.color || 'Gris'}</Typography>
                                    </View>
                                    <View style={styles.detailItem}>
                                        <Users size={14} color={colors.textMuted} />
                                        <Typography variant="micro" color={colors.textMuted} style={{ marginLeft: 6 }}>{v.seats || '4'} places</Typography>
                                    </View>
                                </View>

                                <View style={styles.cardFooter}>
                                    {!v.isVerified && (
                                        <TouchableOpacity
                                            style={styles.footerAction}
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                navigation.navigate('EditVehicle', { vehicle: v });
                                            }}
                                        >
                                            <Edit3 size={16} color={colors.info} />
                                            <Typography variant="captionBold" color={colors.info} style={{ marginLeft: 8 }}>Modifier</Typography>
                                        </TouchableOpacity>
                                    )}
                                    {v.isVerified && (
                                        <View style={[styles.footerAction, { backgroundColor: 'transparent', opacity: 0.6 }]}>
                                            <ShieldCheck size={16} color={colors.success} />
                                            <Typography variant="captionBold" color={colors.textMuted} style={{ marginLeft: 8 }}>Véhicule Certifié</Typography>
                                        </View>
                                    )}
                                    <TouchableOpacity
                                        style={styles.deleteCircle}
                                        onPress={() => handleDelete(v.id, `${v.make} ${v.model}`)}
                                    >
                                        <Trash2 size={16} color={colors.danger} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        );
                    })
                ) : (
                    <View style={styles.emptyStateContainer}>
                        <View style={styles.emptyIllustration}>
                            <BlurBox intensity={20} tint="light" style={StyleSheet.absoluteFill} />
                            <Car size={64} color={colors.border} />
                        </View>
                        <Typography variant="h3" style={{ fontWeight: '800', marginTop: 24 }}>Aucun véhicule</Typography>
                        <Typography variant="body" color={colors.textMuted} align="center" style={{ marginTop: 8, paddingHorizontal: 40 }}>
                            Ajoutez votre véhicule pour commencer à publier des trajets et gagner de l'argent.
                        </Typography>
                        <Button
                            title="Ajouter mon véhicule"
                            onPress={() => navigation.navigate('AddVehicle')}
                            style={{ marginTop: 32, width: '100%' }}
                        />
                    </View>
                )}
                <View style={{ height: 100 }} />
            </ScrollView>
        </View>
    );
}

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
    addBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.primary,
    },
    scrollContent: {
        padding: spacing.xl,
    },
    center: {
        paddingTop: 100,
        alignItems: 'center',
    },
    vehicleCard: {
        backgroundColor: '#FFF',
        borderRadius: radius.xxl,
        padding: spacing.lg,
        marginBottom: spacing.lg,
        ...shadows.lg,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.03)',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    vehicleMainInfo: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    vehicleIconCircle: {
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: colors.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
    },
    detailGrid: {
        flexDirection: 'row',
        marginTop: 20,
        paddingTop: 20,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.05)',
        gap: 15,
    },
    detailItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 20,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.05)',
    },
    footerAction: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingVertical: 8,
        backgroundColor: colors.info + '10',
        borderRadius: 10,
    },
    deleteCircle: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: colors.danger + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyStateContainer: {
        alignItems: 'center',
        marginTop: 60,
    },
    emptyIllustration: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: 'rgba(0,0,0,0.03)',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
});
