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

import { useTheme } from '../../context/ThemeContext';
import { useMemo } from 'react';

const TripRequestsScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const [refreshing, setRefreshing] = useState(false);

    const D = useMemo(() => ({
        bg: colors.background,
        card: colors.surface,
        border: colors.border,
        text: colors.textPrimary,
        muted: colors.textSecondary,
        primary: colors.primary,
        itemBg: colors.surfaceElevated,
        shadow: isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.05)',
        searchBg: isDark ? colors.surfaceElevated : '#FFF',
    }), [colors, isDark]);

    const styles = useMemo(() => getStyles(D, isDark), [D, isDark]);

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
                            <Typography variant="bodyBold" color={D.text}>{item.passenger?.firstName} {item.passenger?.lastName}</Typography>
                            <View style={styles.ratingRow}>
                                <Typography variant="micro" color={colors.warning}>★ {item.passenger?.rating?.toFixed(1) || '5.0'}</Typography>
                            </View>
                        </View>
                    </View>
                    <View style={styles.dateBadge}>
                        <Calendar size={12} color={D.primary} />
                        <Typography variant="micro" color={D.primary} style={{ marginLeft: 4 }}>
                            {format(new Date(item.date), 'dd MMM yyyy', { locale: fr })}
                        </Typography>
                    </View>
                </View>

                <View style={styles.routeContainer}>
                    <View style={styles.routePoint}>
                        <MapPin size={16} color={D.primary} />
                        <Typography variant="bodyMedium" color={D.text} style={{ marginLeft: 6 }}>Wilaya {item.fromWilayaCode}</Typography>
                    </View>
                    <View style={styles.routeLine} />
                    <View style={styles.routePoint}>
                        <Navigation size={16} color={D.primary} />
                        <Typography variant="bodyMedium" color={D.text} style={{ marginLeft: 6 }}>Wilaya {item.toWilayaCode}</Typography>
                    </View>
                </View>

                <View style={styles.cardFooter}>
                    <View style={styles.statBox}>
                        <Users size={16} color={D.muted} />
                        <Typography variant="caption" color={D.muted} style={{ marginLeft: 6 }}>{item.seats} place(s) demandée(s)</Typography>
                    </View>

                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={styles.chatBtn}
                            onPress={() => navigation.navigate('ChatDetail', { targetUserId: item.passenger.id })}
                        >
                            <MessageCircle size={18} color={D.primary} />
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.proposeBtn}
                            onPress={() => navigation.navigate('PublishTrip', {
                                preFill: {
                                    from_wilaya_id: item.fromWilayaCode,
                                    to_wilaya_id: item.toWilayaCode,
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
                <BlurBox intensity={90} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
                <View style={styles.header}>
                    <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Demandes Passagers</Typography>
                    <TouchableOpacity style={styles.searchBtn}>
                        <Search size={22} color={D.text} />
                    </TouchableOpacity>
                </View>
            </View>

            <Container padding={0} style={{ flex: 1, backgroundColor: 'transparent' }}>
                {isLoading ? (
                    <LoadingState />
                ) : (
                    <FlatList
                        data={requests}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item }) => <RequestCard item={item} />}
                        contentContainerStyle={styles.list}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={D.primary} />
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

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: D.bg,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: spacing.md,
        zIndex: 10,
        borderBottomWidth: 1,
        borderBottomColor: D.border,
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
        backgroundColor: D.searchBg,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    list: {
        padding: spacing.lg,
        paddingBottom: 100,
    },
    card: {
        backgroundColor: D.card,
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.lg,
        ...shadows.md,
        borderWidth: 1,
        borderColor: D.border,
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
        backgroundColor: D.itemBg,
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    dateBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.primary + '15',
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
        backgroundColor: D.border,
        marginHorizontal: spacing.sm,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: D.border,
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
        backgroundColor: D.primary + '10',
        justifyContent: 'center',
        alignItems: 'center',
    },
    proposeBtn: {
        backgroundColor: D.primary,
        paddingHorizontal: spacing.lg,
        paddingVertical: 8,
        borderRadius: radius.full,
        ...shadows.sm,
    }
});


export default TripRequestsScreen;
