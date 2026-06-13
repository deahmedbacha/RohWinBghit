import React, { useEffect } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Platform, Dimensions } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertCircle, ArrowLeft, Calendar, Car, MapPin, MoreVertical, ShieldCheck, Star } from 'lucide-react-native';
import dayjs from 'dayjs';
import 'dayjs/locale/fr';

import { Typography, Avatar, Badge, LoadingState } from '../components/index';
import { useTheme } from '../context/ThemeContext';
import { userApi, reviewsApi } from '../services/api';

dayjs.locale('fr');

const { width } = Dimensions.get('window');

const PublicProfileScreen = () => {
    const route = useRoute<any>();
    const navigation = useNavigation<any>();
    const { colors: C, isDark } = useTheme();
    const userId = route.params?.userId;

    const { data: profileResponse, isLoading, error } = useQuery({
        queryKey: ['publicProfile', userId],
        queryFn: () => userApi.getPublicProfile(userId),
        enabled: !!userId,
    });

    const { data: reviewsResponse, isLoading: isLoadingReviews } = useQuery({
        queryKey: ['userReviews', userId],
        queryFn: () => reviewsApi.getByUser(userId),
        enabled: !!userId,
    });

    if (isLoading) {
        return <LoadingState message="Chargement du profil..." />;
    }

    if (error || !profileResponse?.data?.data?.user) {
        return (
            <View style={[styles.centered, { backgroundColor: C.background }]}>
                <AlertCircle size={48} color={C.danger} />
                <Typography style={{ marginTop: 12, color: C.textSecondary }}>Impossible de charger le profil.</Typography>
                <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 24, padding: 12 }}>
                    <Typography color={C.primary} style={{ fontWeight: '600' }}>Retour</Typography>
                </TouchableOpacity>
            </View>
        );
    }

    const { user } = profileResponse.data.data;
    // API returns the reviews array directly in data.data
    const rawReviews = reviewsResponse?.data?.data;
    const reviews = Array.isArray(rawReviews) ? rawReviews : (rawReviews?.reviews || []);

    const isDriver = user.role === 'driver';

    return (
        <View style={[styles.container, { backgroundColor: C.background }]}>
            {/* HER0 BACKGROUND (Web-like design) */}
            <View style={styles.heroBackgroundContainer}>
                <LinearGradient
                    colors={['#0f172a', '#1e293b']}
                    style={StyleSheet.absoluteFillObject}
                />
            </View>

            {/* STICKY GLASS HEADER */}
            <View style={[styles.headerWrapper, { borderBottomColor: 'rgba(255,255,255,0.05)', zIndex: 10 }]}>
                <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
                <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 50 : 36 }]}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.iconBtn, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                        <ArrowLeft size={22} color="#fff" />
                    </TouchableOpacity>
                    <Typography variant="bodyBold" style={{ color: '#fff' }}>Profil</Typography>
                    <TouchableOpacity style={[styles.iconBtn, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                        <MoreVertical size={22} color="#fff" />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                
                {/* PROFILE CARD */}
                <View style={[styles.profileCard, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : C.surface, borderColor: isDark ? 'rgba(255,255,255,0.05)' : C.border }]}>
                    <View style={styles.avatarGlow}>
                        <LinearGradient
                            colors={['#4ade80', '#059669']}
                            style={styles.avatarRing}
                        >
                            <Avatar
                                uri={user.avatarUrl}
                                name={user.firstName}
                                size="xl"
                                style={{ borderWidth: 4, borderColor: isDark ? '#1e293b' : '#fff' }}
                            />
                        </LinearGradient>
                        {user.isVerified && (
                            <View style={[styles.verifiedBadge, { backgroundColor: C.background }]}>
                                <ShieldCheck size={20} color="#10b981" fill="#fff" />
                            </View>
                        )}
                    </View>

                    <Typography variant="h2" style={{ marginTop: 16, color: C.textPrimary, letterSpacing: -0.5 }}>
                        {user.firstName} {user.lastName}
                    </Typography>

                    <Typography variant="body" style={{ color: C.textSecondary, marginTop: 4 }}>
                        {isDriver ? 'Conducteur régulier' : 'Passager'}
                    </Typography>

                    <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                            <Star size={16} color="#fbbf24" fill="#fbbf24" />
                            <Typography variant="micro" style={{ color: C.textPrimary, fontWeight: '700', marginLeft: 4 }}>
                                {Number(user.avgRating).toFixed(1)} <Typography style={{ color: C.textSecondary, fontWeight: '400' }}>({user.totalRatings})</Typography>
                            </Typography>
                        </View>
                        <View style={styles.metaDivider} />
                        <View style={styles.metaItem}>
                            <Calendar size={16} color={C.textSecondary} />
                            <Typography variant="micro" style={{ color: C.textSecondary, marginLeft: 6 }}>
                                Membre depuis {dayjs(user.joinedAt).format('MMM YYYY')}
                            </Typography>
                        </View>
                    </View>

                    {user.bio && (
                        <View style={[styles.bioBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : C.background }]}>
                            <Typography variant="body" style={{ color: C.textSecondary, fontStyle: 'italic', textAlign: 'center', lineHeight: 22 }}>
                                "{user.bio}"
                            </Typography>
                        </View>
                    )}
                </View>

                {/* STATS SECTION */}
                <View style={styles.statsContainer}>
                    <View style={[styles.statBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : C.surface, borderColor: isDark ? 'rgba(255,255,255,0.05)' : C.border }]}>
                        <View style={[styles.statIconBadge, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
                            <Car size={24} color="#0284c7" />
                        </View>
                        <Typography variant="h2" style={{ color: C.textPrimary, marginTop: 12 }}>
                            {user.totalTripsAsDriver}
                        </Typography>
                        <Typography variant="micro" style={{ color: C.textSecondary, fontWeight: '600', marginTop: 4 }}>
                            Trajets proposés
                        </Typography>
                    </View>

                    <View style={[styles.statBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : C.surface, borderColor: isDark ? 'rgba(255,255,255,0.05)' : C.border }]}>
                        <View style={[styles.statIconBadge, { backgroundColor: 'rgba(52, 211, 153, 0.15)' }]}>
                            <MapPin size={24} color="#059669" />
                        </View>
                        <Typography variant="h2" style={{ color: C.textPrimary, marginTop: 12 }}>
                            {user.totalBookingsAsPassenger}
                        </Typography>
                        <Typography variant="micro" style={{ color: C.textSecondary, fontWeight: '600', marginTop: 4 }}>
                            Voyages effectués
                        </Typography>
                    </View>
                </View>

                {/* REVIEWS SECTION */}
                <View style={styles.reviewsContainer}>
                    <Typography variant="h3" style={{ color: C.textPrimary, marginBottom: 16 }}>Avis récents</Typography>
                    
                    {isLoadingReviews ? (
                        <ActivityIndicator color={C.primary} style={{ marginTop: 24 }} />
                    ) : reviews.length === 0 ? (
                        <View style={[styles.emptyBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : C.surface }]}>
                            <Typography style={{ color: C.textSecondary }}>Aucun avis pour l'instant.</Typography>
                        </View>
                    ) : (
                        reviews.slice(0, 3).map((rev: any, index: number) => (
                            <View key={index} style={[styles.reviewRow, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : C.surface, borderColor: isDark ? 'rgba(255,255,255,0.05)' : C.border }]}>
                                <Avatar uri={rev.reviewer?.avatarUrl} name={rev.reviewer?.firstName} size="md" />
                                <View style={styles.reviewContent}>
                                    <View style={styles.reviewHeader}>
                                        <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{rev.reviewer?.firstName}</Typography>
                                        <View style={styles.reviewStars}>
                                            <Star size={14} color="#fbbf24" fill="#fbbf24" style={{ marginRight: 4 }}/>
                                            <Typography variant="micro" style={{ color: C.textPrimary, fontWeight: '700' }}>{rev.rating}</Typography>
                                        </View>
                                    </View>
                                    <Typography variant="micro" style={{ color: C.textSecondary, marginBottom: 4 }}>
                                        {dayjs(rev.createdAt).format('DD MMM YYYY')}
                                    </Typography>
                                    {rev.comment && (
                                        <Typography variant="body" style={{ color: C.textPrimary, lineHeight: 20 }}>
                                            {rev.comment}
                                        </Typography>
                                    )}
                                </View>
                            </View>
                        ))
                    )}
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    heroBackgroundContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 250,
        overflow: 'hidden',
    },
    headerWrapper: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        borderBottomWidth: 0.5,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    iconBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrollContent: {
        paddingTop: 180, // Allow profile card to overlap hero bg
        paddingBottom: 40,
    },
    profileCard: {
        marginHorizontal: 20,
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        borderWidth: 1,
        // Web-like shadow
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 8,
    },
    avatarGlow: {
        marginTop: -55, // Lift avatar halfway out of the card
        position: 'relative',
    },
    avatarRing: {
        padding: 4,
        borderRadius: 999,
    },
    verifiedBadge: {
        position: 'absolute',
        bottom: 4,
        right: 4,
        borderRadius: 16,
        padding: 2,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 16,
        paddingHorizontal: 20,
        paddingVertical: 10,
        backgroundColor: 'rgba(156, 163, 175, 0.1)',
        borderRadius: 99,
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    metaDivider: {
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#9ca3af',
        marginHorizontal: 12,
    },
    bioBox: {
        marginTop: 20,
        padding: 16,
        borderRadius: 16,
        width: '100%',
    },
    statsContainer: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        marginTop: 16,
        gap: 16,
    },
    statBox: {
        flex: 1,
        borderRadius: 20,
        padding: 20,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
    },
    statIconBadge: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    reviewsContainer: {
        paddingHorizontal: 20,
        marginTop: 32,
    },
    emptyBox: {
        padding: 24,
        borderRadius: 16,
        alignItems: 'center',
    },
    reviewRow: {
        flexDirection: 'row',
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: 12,
    },
    reviewContent: {
        flex: 1,
        marginLeft: 16,
    },
    reviewHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    reviewStars: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(251, 191, 36, 0.15)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
});

export default PublicProfileScreen;
