import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, MapPin, Navigation, Clock, Users, XCircle, CheckCircle, Car } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card, Avatar } from '../../components/index';
import { spacing } from '../../constants/theme';
import { tripsApi } from '../../services/trips.service';
import { WILAYAS } from '../../constants/wilayas';

export default function MyTripRequestsScreen() {
    const nav = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { colors: C, isDark } = useTheme();
    const isFocused = useIsFocused();

    const [requests, setRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchRequests = useCallback(async () => {
        try {
            setLoading(true);
            const res = await tripsApi.getMyRequests();
            setRequests(res.data?.data || []);
        } catch (error) {
            console.error('Failed to fetch requests', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isFocused) {
            fetchRequests();
        }
    }, [isFocused, fetchRequests]);

    const handleConfirm = async (id: string) => {
        try {
            await tripsApi.confirmRequest(id);
            Alert.alert('Succès', 'Demande confirmée.');
            fetchRequests();
        } catch (e: any) {
            Alert.alert('Erreur', e?.response?.data?.message || 'Erreur lors de la confirmation.');
        }
    };

    const handleReject = async (id: string) => {
        try {
            await tripsApi.rejectRequest(id);
            Alert.alert('Refusé', 'La proposition a été refusée.');
            fetchRequests();
        } catch (e: any) {
            Alert.alert('Erreur', e?.response?.data?.message || 'Erreur lors du refus.');
        }
    };

    const handleCancel = (id: string) => {
        Alert.alert('Annuler la demande', 'Êtes-vous sûr de vouloir annuler cette demande ?', [
            { text: 'Non', style: 'cancel' },
            { 
                text: 'Oui', 
                style: 'destructive',
                onPress: async () => {
                    try {
                        await tripsApi.cancelRequest(id);
                        fetchRequests();
                    } catch (e: any) {
                        Alert.alert('Erreur', e?.response?.data?.message || 'Erreur lors de l\'annulation.');
                    }
                }
            }
        ]);
    };

    const renderItem = ({ item }: { item: any }) => {
        const fromWilaya = WILAYAS.find(w => parseInt(w.code) === item.from_wilaya_code)?.name || item.from_wilaya_code;
        const toWilaya = WILAYAS.find(w => parseInt(w.code) === item.to_wilaya_code)?.name || item.to_wilaya_code;
        
        const dateStr = new Date(item.date).toLocaleDateString('fr-DZ', { weekday: 'short', day: 'numeric', month: 'short' });

        return (
            <Card style={[styles.card, { borderColor: item.status === 'trip_proposed' ? C.primary : item.status === 'confirmed' ? C.success : C.border }]}>
                {item.status === 'trip_proposed' && (
                    <View style={[styles.badge, { backgroundColor: C.primary }]}>
                        <Typography variant="micro" style={{ color: '#FFF', fontWeight: 'bold' }}>PROPOSITION REÇUE</Typography>
                    </View>
                )}
                {item.status === 'confirmed' && (
                    <View style={[styles.badge, { backgroundColor: C.success }]}>
                        <Typography variant="micro" style={{ color: '#FFF', fontWeight: 'bold' }}>CONFIRMÉ</Typography>
                    </View>
                )}

                <View style={styles.routeContainer}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="label" style={{ color: C.textMuted }}>DÉPART</Typography>
                        <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{fromWilaya}</Typography>
                    </View>
                    <View style={{ paddingHorizontal: spacing.sm }}>
                        <Navigation size={20} color={C.primary} style={{ transform: [{ rotate: '90deg' }] }} />
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Typography variant="label" style={{ color: C.textMuted }}>ARRIVÉE</Typography>
                        <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{toWilaya}</Typography>
                    </View>
                </View>

                <View style={[styles.detailsRow, { borderTopColor: C.border }]}>
                    <View style={styles.detailItem}>
                        <Clock size={16} color={C.textSecondary} />
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 4 }}>
                            {dateStr} ({item.time_preference})
                        </Typography>
                    </View>
                    <View style={styles.detailItem}>
                        <Users size={16} color={C.textSecondary} />
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 4 }}>
                            {item.seats} Places
                        </Typography>
                    </View>
                </View>

                {item.status === 'trip_proposed' && item.proposed_trip_id && (
                    <View style={[styles.proposalBox, { backgroundColor: C.primaryLight + '20', borderColor: C.primaryLight }]}>
                        <View style={styles.driverInfo}>
                            <Avatar size="md" name={`${item.driver_first_name} ${item.driver_last_name}`} uri={item.driver_avatar_url} />
                            <View style={{ marginLeft: spacing.sm, flex: 1 }}>
                                <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{item.driver_first_name} {item.driver_last_name}</Typography>
                                <Typography variant="caption" style={{ color: C.textSecondary }}>{item.driver_rating ? `Note ${parseFloat(item.driver_rating).toFixed(1)}/5 · ` : ''}Prix: {item.price_per_seat} DA</Typography>
                            </View>
                        </View>
                        <View style={styles.actionRow}>
                            <TouchableOpacity style={[styles.actionBtn, { borderColor: C.danger }]} onPress={() => handleReject(item.id)}>
                                <Typography variant="bodyBold" style={{ color: C.danger }}>Refuser</Typography>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: C.primary, borderColor: C.primary }]} onPress={() => handleConfirm(item.id)}>
                                <Typography variant="bodyBold" style={{ color: '#FFF' }}>Accepter</Typography>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {item.status === 'pending' && (
                    <TouchableOpacity style={styles.cancelLink} onPress={() => handleCancel(item.id)}>
                        <Typography variant="bodyBold" style={{ color: C.danger }}>Annuler la demande</Typography>
                    </TouchableOpacity>
                )}
            </Card>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <View style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
                <TouchableOpacity style={[styles.backBtn, { backgroundColor: C.surface }]} onPress={() => nav.goBack()}>
                    <ChevronLeft size={24} color={C.primary} />
                </TouchableOpacity>
                <Typography variant="h4" style={{ color: C.textPrimary }}>Mes demandes</Typography>
                <View style={{ width: 44 }} />
            </View>

            <FlatList
                data={requests}
                keyExtractor={(item) => item.id}
                renderItem={renderItem}
                contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 20 }]}
                refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchRequests} tintColor={C.primary} />}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.emptyState}>
                            <Car size={60} color={C.textMuted} strokeWidth={1} style={{ marginBottom: spacing.md }} />
                            <Typography variant="body" align="center" style={{ color: C.textSecondary }}>Vous n'avez aucune demande de trajet.</Typography>
                        </View>
                    ) : null
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
        borderBottomWidth: 1,
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        padding: spacing.xl,
        gap: spacing.lg,
    },
    card: {
        borderRadius: 16,
        padding: spacing.lg,
        borderWidth: 1.5,
        overflow: 'hidden',
    },
    badge: {
        position: 'absolute',
        top: 0,
        right: 0,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderBottomLeftRadius: 10,
    },
    routeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.md,
        marginTop: spacing.xs,
    },
    detailsRow: {
        flexDirection: 'row',
        paddingTop: spacing.md,
        borderTopWidth: 1,
        gap: spacing.lg,
    },
    detailItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    proposalBox: {
        marginTop: spacing.md,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
    },
    driverInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    actionRow: {
        flexDirection: 'row',
        gap: spacing.sm,
    },
    actionBtn: {
        flex: 1,
        height: 44,
        borderRadius: 10,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cancelLink: {
        marginTop: spacing.md,
        alignSelf: 'center',
        padding: spacing.sm,
    },
    emptyState: {
        paddingTop: 100,
        alignItems: 'center',
    }
});
