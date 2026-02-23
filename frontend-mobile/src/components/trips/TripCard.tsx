import React, { useRef, useMemo } from 'react';
import { StyleSheet, View, Animated, Pressable, Platform, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Star, CheckCircle2, Clock, ArrowRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { format, addMinutes, parseISO } from 'date-fns';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../common/Typography';

const { width } = Dimensions.get('window');

interface TripCardProps {
    trip: any;
    onPress: () => void;
}

export const TripCard: React.FC<TripCardProps> = React.memo(({ trip, onPress }) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    // --- Animations ---
    const handlePressIn = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    };
    const handlePressOut = () => {
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
    };

    // --- Données & Calculs ---
    const { driver, from, to, departure, pricing, vehicle, duration = 255 } = trip;

    // Calcul de l'heure d'arrivée
    const { departureTime, arrivalTime, durationFormatted } = useMemo(() => {
        try {
            // 1. Détermination de la date de base
            let depDate = departure?.date ? parseISO(departure.date) : new Date();
            if (isNaN(depDate.getTime())) depDate = new Date();

            // 2. Gestion de l'heure
            const timeStr = departure?.time || '08:00';

            // Si c'est déjà un ISO string complet, on l'utilise
            if (timeStr.includes('T')) {
                const fullDate = new Date(timeStr);
                if (!isNaN(fullDate.getTime())) {
                    depDate = fullDate;
                }
            } else {
                // Sinon on suppose HH:mm
                const parts = timeStr.split(':');
                const hours = parseInt(parts[0], 10) || 8;
                const minutes = parseInt(parts[1], 10) || 0;
                depDate.setHours(hours, minutes, 0, 0);
            }

            // 3. Calcul de l'arrivée
            const arrDate = addMinutes(depDate, duration);

            // Formatage sécurisé
            const formatSafe = (date: Date) => {
                try {
                    return format(date, 'HH:mm');
                } catch (e) {
                    return '00:00';
                }
            };

            return {
                departureTime: formatSafe(depDate),
                arrivalTime: formatSafe(arrDate),
                durationFormatted: `${Math.floor(duration / 60)}h ${duration % 60 > 0 ? (duration % 60) + 'm' : ''}`
            };
        } catch (e) {
            console.error('Error in TripCard date calculation:', e);
            return { departureTime: '00:00', arrivalTime: '00:00', durationFormatted: '--h' };
        }
    }, [departure, duration]);

    return (
        <Animated.View style={[styles.containerWrapper, { transform: [{ scale: scaleAnim }] }]}>
            <View style={styles.glassContainer}>
                {/* 1. Couche de fond blanc */}
                <View style={styles.backgroundLayer} />

                {/* 2. Motif Zellige par-dessus */}
                <Image
                    source={require('../../Image/full_page_zellige_background_image.png')}
                    style={{ ...StyleSheet.absoluteFillObject, opacity: 0.15 }}
                    contentFit="cover"
                />

                <Pressable
                    onPress={onPress}
                    onPressIn={handlePressIn}
                    onPressOut={handlePressOut}
                    style={styles.cardContent}
                >
                    {/* --- HEADER : Chauffeur & Prix --- */}
                    <View style={styles.headerRow}>
                        <View style={styles.driverInfo}>
                            <View style={styles.avatarContainer}>
                                <Image
                                    source={{ uri: driver?.avatarUrl || `https://ui-avatars.com/api/?name=${driver?.firstName}+${driver?.lastName}&background=random&color=fff&background=651328` }}
                                    style={styles.avatar}
                                    contentFit="cover"
                                />
                                {driver?.isVerified && (
                                    <View style={styles.verifiedBadge}>
                                        <CheckCircle2 size={10} color="#FFF" strokeWidth={3} />
                                    </View>
                                )}
                            </View>
                            <View style={{ marginLeft: 12 }}>
                                <Typography variant="body" style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
                                    {driver?.firstName} {driver?.lastName?.charAt(0)}.
                                </Typography>
                                <View style={styles.ratingRow}>
                                    <Star size={14} fill="#EAB308" color="#EAB308" />
                                    <Typography variant="captionBold" style={{ color: '#475569', marginLeft: 4 }}>
                                        {driver?.rating || '4.9'}
                                    </Typography>
                                    <Typography variant="micro" style={{ color: '#94A3B8', marginLeft: 6 }}>
                                        • {vehicle?.model || 'Voiture'}
                                    </Typography>
                                </View>
                            </View>
                        </View>

                        <View style={styles.priceInfo}>
                            <Typography variant="body" style={{ color: colors.primary, fontWeight: '800', fontSize: 18 }}>
                                {pricing?.perSeat || '500'} DA
                            </Typography>
                            <Typography variant="micro" style={{ color: '#94A3B8', fontWeight: '800', letterSpacing: 0.5, textAlign: 'right' }}>
                                PAR PLACE
                            </Typography>
                        </View>
                    </View>

                    {/* --- SÉPARATEUR --- */}
                    <View style={styles.divider} />

                    {/* --- FOOTER : Trajet (Timeline) --- */}
                    <View style={styles.tripFooter}>

                        {/* Bloc Gauche : Départ */}
                        <View style={styles.timeLocationBlock}>
                            <Typography variant="body" style={styles.timeText}>{departureTime}</Typography>
                            <Typography variant="micro" style={styles.cityText} numberOfLines={1}>{from?.city}</Typography>
                        </View>

                        {/* Timeline Visuelle */}
                        <View style={styles.timelineContainer}>
                            <View style={styles.durationChip}>
                                <Clock size={10} color="#64748B" />
                                <Typography variant="micro" style={{ color: '#64748B', fontWeight: '800', marginLeft: 4 }}>
                                    {durationFormatted}
                                </Typography>
                            </View>
                            <View style={styles.timelineLine}>
                                <View style={styles.dotStart} />
                                <View style={styles.lineBg} />
                                <View style={styles.dotEnd} />
                            </View>
                        </View>

                        {/* Bloc Droite : Arrivée */}
                        <View style={[styles.timeLocationBlock, { alignItems: 'flex-end' }]}>
                            <Typography variant="body" style={styles.timeText}>{arrivalTime}</Typography>
                            <Typography variant="micro" style={styles.cityText} numberOfLines={1}>{to?.city}</Typography>
                        </View>

                    </View>
                </Pressable>
            </View>
        </Animated.View>
    );
});

const styles = StyleSheet.create({
    containerWrapper: {
        marginBottom: 16,
        borderRadius: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
        elevation: 4,
    },
    glassContainer: {
        backgroundColor: 'transparent',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.7)',
        overflow: 'hidden',
    },
    backgroundLayer: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
    },
    cardContent: {
        padding: 18,
    },
    // HEADER
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    driverInfo: { flexDirection: 'row', alignItems: 'center' },
    avatarContainer: { position: 'relative' },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
    verifiedBadge: { position: 'absolute', bottom: -2, right: -2, backgroundColor: '#3B82F6', borderRadius: 10, width: 16, height: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#FFF' },
    ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
    priceInfo: { alignItems: 'flex-end' },

    // DIVIDER
    divider: { height: 1, backgroundColor: 'rgba(0,0,0,0.06)', marginVertical: 14, width: '100%' },

    // FOOTER (Timeline)
    tripFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    timeLocationBlock: { minWidth: 65 },
    timeText: { color: '#0F172A', fontSize: 17, fontWeight: '800', lineHeight: 22 },
    cityText: { color: '#64748B', fontSize: 12, marginTop: 2, fontWeight: '700' },

    // Timeline Center
    timelineContainer: { flex: 1, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
    durationChip: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: 'rgba(241, 245, 249, 0.7)',
        paddingHorizontal: 8, paddingVertical: 3,
        borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(0,0,0,0.04)'
    },
    timelineLine: { flexDirection: 'row', alignItems: 'center', width: '100%', height: 8, justifyContent: 'center' },
    lineBg: { flex: 1, height: 2, backgroundColor: '#E2E8F0', borderRadius: 1 },
    dotStart: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFF', borderWidth: 2, borderColor: '#CBD5E1', marginRight: -2, zIndex: 1 },
    dotEnd: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, borderWidth: 2, borderColor: '#FFF', marginLeft: -2, zIndex: 1 },
});