import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    RefreshControl,
    Platform,
    TouchableOpacity,
    StatusBar,
} from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import {
    Users,
    Clock,
    MapPin,
    Search,
    MessageCircle,
    Star,
    ChevronRight,
    Car,
    AlignLeft
} from 'lucide-react-native';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

import { 
    Typography, 
    Card, 
    Button, 
    Avatar, 
    Badge 
} from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { tripsApi } from '../../services/trips.service';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WILAYAS } from '../../constants/wilayas';

const TripRequestsScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const isFocused = useIsFocused();
    
    const [requests, setRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchRequests = useCallback(async () => {
        try {
            setLoading(true);
            const res = await tripsApi.getAvailableRequests();
            setRequests(res.data?.data || []);
        } catch (error) {
            console.error('Failed to fetch available requests', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isFocused) fetchRequests();
    }, [isFocused, fetchRequests]);

    const handleProposeTrip = (request: any) => {
        navigation.navigate('PublishTrip', { prefill: request });
    };

    const renderRequest = ({ item }: { item: any }) => {
        const passengerName = `${item.passenger_first_name} ${item.passenger_last_name}`;
        const fromWilaya = WILAYAS.find(w => parseInt(w.code) === item.from_wilaya_code)?.name || item.from_wilaya_code;
        const toWilaya = WILAYAS.find(w => parseInt(w.code) === item.to_wilaya_code)?.name || item.to_wilaya_code;
        const timeAgo = formatDistanceToNow(new Date(item.created_at), { addSuffix: true, locale: fr });
        const dateStr = new Date(item.date).toLocaleDateString('fr-DZ', { weekday: 'short', day: 'numeric', month: 'short' });

        return (
            <Card style={styles.requestCard}>
                <View style={styles.cardHeader}>
                    <View style={styles.passengerInfo}>
                        <Avatar
                            uri={item.passenger_avatar_url}
                            name={passengerName}
                            size="md"
                        />
                        <View style={{ marginLeft: spacing.md, flex: 1 }}>
                            <Typography variant="bodyBold" numberOfLines={1} style={{ color: C.textPrimary }}>{passengerName}</Typography>
                            <View style={styles.ratingRow}>
                                <Star size={12} color={C.warning} fill={C.warning} />
                                <Typography variant="micro" style={{ color: C.warning, marginLeft: 4 }}>
                                    {parseFloat(item.passenger_rating || "0").toFixed(1)}
                                </Typography>
                            </View>
                        </View>
                    </View>
                    <Typography variant="micro" style={{ color: C.textMuted }}>{timeAgo}</Typography>
                </View>

                <View style={[styles.routeContainer, { backgroundColor: C.surfaceElevated }]}>
                    <View style={styles.routePoint}>
                        <Typography variant="label" style={{ color: C.textMuted, width: 60 }}>DE</Typography>
                        <Typography variant="bodyBold" style={{ color: C.textPrimary, flex: 1 }}>{fromWilaya}</Typography>
                    </View>
                    <View style={styles.routePoint}>
                        <Typography variant="label" style={{ color: C.textMuted, width: 60 }}>VERS</Typography>
                        <Typography variant="bodyBold" style={{ color: C.textPrimary, flex: 1 }}>{toWilaya}</Typography>
                    </View>
                </View>

                <View style={styles.detailsRow}>
                    <View style={styles.detailItem}>
                        <Clock size={16} color={C.textSecondary} />
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 6 }}>
                            {dateStr} ({item.time_preference})
                        </Typography>
                    </View>
                    <View style={styles.detailItem}>
                        <Users size={16} color={C.textSecondary} />
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 6 }}>
                            {item.seats} Places
                        </Typography>
                    </View>
                </View>

                {item.note && (
                    <View style={[styles.noteBox, { backgroundColor: C.surfaceElevated }]}>
                        <AlignLeft size={14} color={C.textMuted} style={{ marginTop: 2 }} />
                        <Typography variant="caption" style={{ color: C.textSecondary, flex: 1, marginLeft: spacing.sm, fontStyle: 'italic' }}>
                            "{item.note}"
                        </Typography>
                    </View>
                )}

                <Button
                    label="Proposer ce trajet"
                    onPress={() => handleProposeTrip(item)}
                    rightIcon={<ChevronRight size={18} color="#FFF" />}
                    fullWidth
                    style={{ marginTop: spacing.md }}
                />
            </Card>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

            <View style={[styles.header, { paddingTop: insets.top + 20, backgroundColor: C.surface }]}>
                <Typography variant="h3" style={{ color: C.textPrimary, marginBottom: spacing.md }}>Demandes Passagers</Typography>
                
                {/* Search / Filter Bar Dummy */}
                <View style={[styles.searchBar, { backgroundColor: C.background }]}>
                    <Search size={20} color={C.textMuted} />
                    <Typography variant="body" style={{ color: C.textMuted, marginLeft: spacing.sm }}>Filtrer par destination ou date</Typography>
                </View>
            </View>

            <FlatList
                data={requests}
                keyExtractor={(item) => item.id}
                renderItem={renderRequest}
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl refreshing={loading} onRefresh={fetchRequests} tintColor={C.primary} />
                }
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.emptyStateContainer}>
                            <View style={[styles.emptyIconContainer, { backgroundColor: C.surfaceElevated }]}>
                                <Users size={48} color={C.textMuted} />
                            </View>
                            <Typography variant="h4" style={{ color: C.textPrimary, marginTop: spacing.xl, marginBottom: spacing.sm }}>
                                Aucune demande pour le moment
                            </Typography>
                            <Typography variant="body" align="center" style={{ color: C.textSecondary, paddingHorizontal: spacing.xl }}>
                                Les passagers de votre région n'ont pas encore publié de nouvelles demandes. Revenez plus tard !
                            </Typography>
                        </View>
                    ) : null
                }
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.05)',
        ...shadows.sm,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        height: 48,
        borderRadius: 12,
    },
    listContent: {
        padding: spacing.lg,
        gap: spacing.lg,
        paddingBottom: 100,
    },
    requestCard: {
        padding: spacing.lg,
        borderRadius: 20,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: spacing.md,
    },
    passengerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    routeContainer: {
        padding: spacing.md,
        borderRadius: 12,
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    routePoint: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    detailsRow: {
        flexDirection: 'row',
        gap: spacing.lg,
    },
    detailItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    noteBox: {
        flexDirection: 'row',
        padding: spacing.md,
        borderRadius: 12,
        marginTop: spacing.md,
    },
    emptyStateContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 80,
    },
    emptyIconContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default TripRequestsScreen;
