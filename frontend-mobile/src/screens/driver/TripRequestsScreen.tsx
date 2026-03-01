import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    FlatList,
    RefreshControl,
    Platform,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
    Users,
    Calendar,
    MapPin,
    Navigation,
    ArrowRight,
    Search,
    MessageCircle,
    PlusCircle
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Image } from 'expo-image';

import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { tripsApi } from '../../services/api';
import BlurBox from '../../components/common/BlurBox';

const TripRequestsScreen = () => {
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

    const RequestCard = ({ item }: { item: any }) => {
        return (
            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <View style={styles.passengerInfo}>
                        <Image
                            source={{ uri: item.passenger?.avatarUrl || `https://ui-avatars.com/api/?name=${item.passenger?.firstName}+${item.passenger?.lastName}&background=random` }}
                            style={styles.avatar}
                        />
                        <View>
                            <Typography variant="bodyBold">{item.passenger?.firstName} {item.passenger?.lastName}</Typography>
                            <View style={styles.ratingRow}>
                                <Typography variant="micro" color={colors.warning}>★ {item.passenger?.rating?.toFixed(1) || '5.0'}</Typography>
                            </View>
                        </View>
                    </View>
                    <View style={styles.dateBadge}>
                        <Calendar size={12} color={colors.primary} />
                        <Typography variant="micro" color={colors.primary} style={{ marginLeft: 4 }}>
                            {format(new Date(item.date), 'dd MMM yyyy', { locale: fr })}
                        </Typography>
                    </View>
                </View>

                <View style={styles.routeContainer}>
                    <View style={styles.routePoint}>
                        <MapPin size={16} color={colors.primary} />
                        <Typography variant="bodyMedium" style={{ marginLeft: 6 }}>Wilaya {item.fromWilayaCode}</Typography>
                    </View>
                    <View style={styles.routeLine} />
                    <View style={styles.routePoint}>
                        <Navigation size={16} color={colors.primary} />
                        <Typography variant="bodyMedium" style={{ marginLeft: 6 }}>Wilaya {item.toWilayaCode}</Typography>
                    </View>
                </View>

                <View style={styles.cardFooter}>
                    <View style={styles.statBox}>
                        <Users size={16} color={colors.textSecondary} />
                        <Typography variant="caption" style={{ marginLeft: 6 }}>{item.seats} place(s) demandée(s)</Typography>
                    </View>

                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={styles.chatBtn}
                            onPress={() => navigation.navigate('ChatDetail', { targetUserId: item.passenger.id })}
                        >
                            <MessageCircle size={18} color={colors.primary} />
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.proposeBtn}
                            onPress={() => navigation.navigate('PublishTrip', {
                                preFill: {
                                    fromWilayaId: item.fromWilayaCode,
                                    toWilayaId: item.toWilayaCode,
                                    date: item.date
                                }
                            })}
                        >
                            <Typography variant="captionBold" color="#FFF">Proposer</Typography>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.headerWrapper}>
                <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Demandes Passagers</Typography>
                    <TouchableOpacity style={styles.searchBtn}>
                        <Search size={22} color={colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>

            <Container padding={0} style={{ flex: 1 }}>
                {isLoading ? (
                    <LoadingState />
                ) : (
                    <FlatList
                        data={requests}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item }) => <RequestCard item={item} />}
                        contentContainerStyle={styles.list}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                        }
                        ListEmptyComponent={
                            <EmptyState
                                title="Aucune demande"
                                subtitle="Il n'y a pas de demandes de passagers pour le moment."
                            />
                        }
                    />
                )}
            </Container>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FA',
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: spacing.md,
        zIndex: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.05)',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    searchBtn: {
        width: 40,
        height: 40,
        borderRadius: radius.md,
        backgroundColor: '#FFF',
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    list: {
        padding: spacing.lg,
        paddingBottom: 100,
    },
    card: {
        backgroundColor: '#FFF',
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.lg,
        ...shadows.md,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.02)',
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
    },
    avatar: {
        width: 45,
        height: 45,
        borderRadius: 22.5,
        marginRight: spacing.md,
        backgroundColor: '#F0F0F0',
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    dateBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.primary + '10',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: radius.md,
    },
    routeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.lg,
        paddingVertical: spacing.sm,
    },
    routePoint: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    routeLine: {
        width: 30,
        height: 1,
        backgroundColor: colors.border,
        marginHorizontal: spacing.sm,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#F0F0F0',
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
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: colors.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    proposeBtn: {
        backgroundColor: colors.primary,
        paddingHorizontal: spacing.lg,
        paddingVertical: 8,
        borderRadius: radius.full,
        ...shadows.sm,
    }
});

export default TripRequestsScreen;
