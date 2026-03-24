import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    RefreshControl,
    Platform,
    TouchableOpacity,
    StatusBar,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
    Users,
    Calendar,
    MapPin,
    Search,
    MessageCircle,
    Star,
    ChevronRight
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Image } from 'expo-image';

import { 
    Typography, 
    Card, 
    Button, 
    Avatar, 
    LoadingState, 
    EmptyState, 
    Badge 
} from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { tripsApi } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TripRequestsScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const [refreshing, setRefreshing] = useState(false);

    const { data: requests, isLoading, refetch } = useQuery({
        queryKey: ['trip-requests'],
        queryFn: async () => {
            const res = await tripsApi.getRequests();
            return Array.isArray(res.data.data) ? res.data.data : [];
        },
    });

    const onRefresh = async () => {
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    };

    const renderRequest = ({ item }: { item: any }) => {
        const passengerName = `${item.passenger?.firstName} ${item.passenger?.lastName}`;
        
        return (
            <Card style={styles.requestCard}>
                <View style={styles.cardHeader}>
                    <View style={styles.passengerInfo}>
                        <Avatar
                            uri={item.passenger?.avatarUrl}
                            name={passengerName}
                            size="md"
                        />
                        <View style={{ marginLeft: spacing.md }}>
                            <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{passengerName}</Typography>
                            <View style={styles.ratingRow}>
                                <Star size={12} color={C.warning} fill={C.warning} />
                                <Typography variant="micro" style={{ color: C.warning, marginLeft: 4 }}>
                                    {item.passenger?.rating?.toFixed(1) || '5.0'}
                                </Typography>
                            </View>
                        </View>
                    </View>
                    <Badge 
                        label={format(new Date(item.date), 'dd MMM yyyy', { locale: fr })} 
                        variant="primary" 
                    />
                </View>

                <View style={[styles.routeContainer, { backgroundColor: C.surfaceElevated }]}>
                    <View style={styles.routePoint}>
                        <View style={[styles.dot, { backgroundColor: C.primary }]} />
                        <Typography variant="body" style={{ color: C.textPrimary, marginLeft: spacing.sm, flex: 1 }}>
                            Wilaya {item.fromWilayaCode}
                        </Typography>
                    </View>
                    <View style={styles.routeConnector}>
                        <View style={[styles.line, { backgroundColor: C.border }]} />
                    </View>
                    <View style={styles.routePoint}>
                        <MapPin size={16} color={C.danger} />
                        <Typography variant="body" style={{ color: C.textPrimary, marginLeft: spacing.sm, flex: 1 }}>
                            Wilaya {item.toWilayaCode}
                        </Typography>
                    </View>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: C.border }]}>
                    <View style={styles.statBox}>
                        <Users size={16} color={C.textSecondary} />
                        <Typography variant="caption" style={{ color: C.textSecondary, marginLeft: 6 }}>
                            {item.seats} place(s)
                        </Typography>
                    </View>

                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={[styles.chatBtn, { backgroundColor: C.surface }]}
                            onPress={() => navigation.navigate('ChatDetail', { 
                                otherUser: item.passenger,
                                receiverId: item.passenger?.id || item.passenger?._id || item.passengerId,
                                tripId: item.tripId // Assuming item.tripId exists or needs to be added
                            })}
                        >
                            <MessageCircle size={20} color={C.primary} />
                        </TouchableOpacity>

                        <Button
                            label="Proposer"
                            size="sm"
                            onPress={() => navigation.navigate('PublishTrip', {
                                preFill: {
                                    from_wilaya_id: item.fromWilayaCode,
                                    to_wilaya_id: item.toWilayaCode,
                                    date: item.date
                                }
                            })}
                            rightIcon={<ChevronRight size={16} color="#FFF" />}
                        />
                    </View>
                </View>
            </Card>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

            <View style={[styles.headerWrapper, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
                <View style={styles.header}>
                    <Typography variant="h3" style={{ color: C.textPrimary }}>Demandes</Typography>
                    <TouchableOpacity style={[styles.searchBtn, { backgroundColor: C.surface }]}>
                        <Search size={22} color={C.primary} />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.listSection}>
                {isLoading ? (
                    <LoadingState />
                ) : (
                    <FlatList
                        data={requests}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={renderRequest}
                        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
                        showsVerticalScrollIndicator={false}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />
                        }
                        ListEmptyComponent={
                            <EmptyState
                                title="Aucune demande"
                                subtitle="Il n'y a pas de demandes de passagers pour le moment."
                                icon={<Users size={64} color={C.border} />}
                            />
                        }
                    />
                )}
            </View>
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
    searchBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    listSection: {
        flex: 1,
    },
    list: {
        padding: spacing.xl,
    },
    requestCard: {
        padding: spacing.lg,
        marginBottom: spacing.lg,
        borderRadius: 24,
        ...shadows.sm,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: spacing.lg,
    },
    passengerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    routeContainer: {
        borderRadius: 16,
        padding: spacing.md,
        marginBottom: spacing.lg,
    },
    routePoint: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        marginLeft: 4,
    },
    routeConnector: {
        height: 20,
        marginLeft: 7.5,
        justifyContent: 'center',
    },
    line: {
        width: 1.5,
        height: '100%',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        paddingTop: spacing.md,
    },
    statBox: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    chatBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
});

export default TripRequestsScreen;
