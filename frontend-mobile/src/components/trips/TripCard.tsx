import React, { useRef, useMemo } from 'react';
import { StyleSheet, View, Animated, Pressable, Platform, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Star, CheckCircle2, Clock, ArrowRight, Calendar, MapPin } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { parseISO, addMinutes } from 'date-fns';
import { formatDateDDMonth, formatTimeHHmm } from '../../utils/date';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../common/Typography';

const { width } = Dimensions.get('window');

const D = {
    primary: '#0F172A',
    accent: '#00D084',
    bg: '#F8FAFC',
    border: '#E2E8F0',
    slate: '#64748B',
    slateLight: '#94A3B8',
    slateSoft: '#F1F5F9',
};


interface TripCardProps {
    trip: any;
    onPress: () => void;
    searchFromCity?: string; // To match waypoint boarding
}

export const TripCard: React.FC<TripCardProps> = React.memo(({ trip, onPress, searchFromCity }) => {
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

            return {
                departureTime: formatTimeHHmm(depDate),
                arrivalTime: formatTimeHHmm(arrDate),
                durationFormatted: `${Math.floor(duration / 60)}h ${duration % 60 > 0 ? (duration % 60) + 'm' : ''}`
            };
        } catch (e) {
            console.error('Error in TripCard date calculation:', e);
            return { departureTime: '00:00', arrivalTime: '00:00', durationFormatted: '--h' };
        }
    }, [departure, duration]);

    // Check if the trip is boarding from a waypoint
    const boardingWaypoint = useMemo(() => {
        if (!searchFromCity || !trip.waypoints) return null;
        return trip.waypoints.find((wp: any) =>
            wp.cityName.toLowerCase() === searchFromCity.toLowerCase()
        );
    }, [trip.waypoints, searchFromCity]);

    const displayPrice = boardingWaypoint ? boardingWaypoint.priceFromHere : (trip.pricing?.perSeat || trip.price || 0);

    return (
        <Animated.View style={[styles.containerWrapper, { transform: [{ scale: scaleAnim }] }]}>
            <Pressable
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                style={styles.card}
            >
                {/* --- TOP ROW : SERVICE & PRICE --- */}
                <View style={styles.topRow}>
                    <View style={styles.serviceBox}>
                        <View style={styles.serviceIcon}>
                            <Image
                                source={require('../../Image/zellige_icons/dashboard.png')}
                                style={{ width: 14, height: 14 }}
                                tintColor="#FFF"
                            />
                        </View>
                        <View>
                            <Typography variant="bodyBold" style={styles.serviceName}>
                                {driver?.isVerified ? 'RohWinBghit Premium' : 'Voyage Standard'}
                            </Typography>
                            {driver?.isVerified && (
                                <Typography variant="micro" style={styles.recommendedBadge}>
                                    RECOMMANDÉ
                                </Typography>
                            )}
                        </View>
                    </View>
                    <Typography variant="h2" style={styles.priceText}>
                        {Number(displayPrice).toFixed(2)} <Typography variant="micro" color={D.slate}>DA</Typography>
                    </Typography>
                </View>

                {/* --- MIDDLE ROW : JOURNEY --- */}
                <View style={styles.journeyRow}>
                    <View style={styles.timeBlock}>
                        <View style={styles.dateBadge}>
                            <Calendar size={12} color="#64748B" />
                            <Typography variant="micro" style={styles.dateBadgeText}>
                                {formatDateDDMonth(departure?.date || trip.departure_time) || "Prochainement"}
                            </Typography>
                        </View>
                        <Typography variant="h3" style={styles.timeVal}>{departureTime}</Typography>
                        <Typography variant="caption" style={styles.cityLabel}>{from?.city}</Typography>
                        <Typography variant="micro" style={styles.addressLabel} numberOfLines={1}>{from?.address || 'Centre Ville'}</Typography>
                    </View>

                    <View style={styles.timelineContainer}>
                        <View style={styles.timelineInner}>
                            <View style={styles.line} />
                            <View style={styles.durationBadge}>
                                <Typography variant="micro" style={styles.durationText}>{durationFormatted}</Typography>
                            </View>
                        </View>
                    </View>

                    <View style={[styles.timeBlock, { alignItems: 'flex-end' }]}>
                        <Typography variant="h3" style={styles.timeVal}>{arrivalTime}</Typography>
                        <Typography variant="caption" style={styles.cityLabel} align="right">{to?.city}</Typography>
                        <Typography variant="micro" style={styles.addressLabel} align="right" numberOfLines={1}>{to?.address || 'Arrivée'}</Typography>
                    </View>
                </View>

                {/* --- BOTTOM ROW : CHIPS --- */}
                <View style={styles.bottomRow}>
                    {boardingWaypoint && (
                        <View style={[styles.chip, { backgroundColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.2)' }]}>
                            <MapPin size={10} color="#3B82F6" style={{ marginRight: 4 }} />
                            <Typography variant="micro" style={[styles.chipText, { color: '#3B82F6', fontWeight: '800' }]}>
                                Montez à {boardingWaypoint.cityName}
                            </Typography>
                        </View>
                    )}
                    <View style={styles.chip}>
                        <Typography variant="micro" style={styles.chipText}>Direct</Typography>
                        <Image source={require('../../Image/zellige_icons/dashboard.png')} style={{ width: 10, height: 10, marginLeft: 4 }} tintColor={D.slate} />
                    </View>
                    <View style={styles.chip}>
                        <Image source={require('../../Image/zellige_icons/user.png')} style={{ width: 10, height: 10, marginRight: 4 }} tintColor={D.slate} />
                        <Typography variant="micro" style={styles.chipText}>{trip.seats?.available || 1} places</Typography>
                    </View>
                    <View style={[styles.chip, { marginLeft: 'auto' }]}>
                        <Typography variant="micro" style={styles.chipText}>Détails</Typography>
                        <Image source={require('../../Image/zellige_icons/dashboard.png')} style={{ width: 10, height: 10, marginLeft: 4, transform: [{ rotate: '180deg' }] }} tintColor={D.slate} />
                    </View>
                </View>
            </Pressable>
        </Animated.View>
    );
});

const styles = StyleSheet.create({
    containerWrapper: {
        marginBottom: 16,
    },
    card: {
        backgroundColor: '#FFF',
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: D.border,
        ...shadows.sm,
    },
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    serviceBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    serviceIcon: {
        backgroundColor: D.primary,
        padding: 6,
        borderRadius: 6,
    },
    serviceName: {
        fontSize: 14,
        color: D.primary,
        lineHeight: 14,
    },
    recommendedBadge: {
        color: D.accent,
        fontWeight: '800',
        fontSize: 10,
        marginTop: 2,
    },
    priceText: {
        fontSize: 22,
        fontWeight: '800',
        color: '#0F172A',
        letterSpacing: -0.5,
    },
    journeyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
    },
    timeBlock: {
        flex: 1,
    },
    timeVal: {
        fontSize: 20,
        fontWeight: '800',
        color: '#0F172A',
    },
    cityLabel: {
        fontSize: 13,
        fontWeight: '700',
        color: D.slate,
        marginTop: 2,
    },
    addressLabel: {
        fontSize: 10,
        color: D.slateLight,
        marginTop: 1,
    },
    timelineContainer: {
        flex: 1.2,
        paddingHorizontal: 15,
        alignItems: 'center',
    },
    timelineInner: {
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    line: {
        width: '100%',
        height: 1,
        backgroundColor: D.border,
        position: 'absolute',
    },
    durationBadge: {
        backgroundColor: D.slateSoft,
        borderWidth: 1,
        borderColor: D.border,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: radius.full,
    },
    durationText: {
        color: D.slate,
        fontWeight: '600',
        fontSize: 10,
    },
    bottomRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#F8FAFC',
        marginTop: 4,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.slateSoft,
        borderWidth: 1,
        borderColor: D.border,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    chipText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#475569',
    },
    dateBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F1F5F9',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.full,
        marginBottom: 8,
        alignSelf: 'flex-start',
        gap: 6,
    },
    dateBadgeText: {
        color: '#64748B',
        fontWeight: '700',
        fontSize: 11,
        textTransform: 'capitalize',
    },
});