import React, { useRef, useMemo } from 'react';
import { StyleSheet, View, Animated, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { MapPin, ArrowRight, ShieldCheck, User } from 'lucide-react-native';
import { parseISO, addMinutes } from 'date-fns';
import { formatDateDDMonth, formatTimeHHmm } from '../../utils/date';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { useHaptics } from '../../hooks/useHaptics';
import { WILAYAS } from '../../constants/wilayas';

interface TripLocation {
    city: string;
    wilayaId?: number;
    address?: string;
}

interface TripDeparture {
    date: string;
    time: string;
}

interface TripDriver {
    firstName: string;
    lastName: string;
    avatarUrl?: string;
    isVerified?: boolean;
    rating?: number;
}

interface TripWaypoint {
    cityName: string;
    priceFromHere: number;
}

interface Trip {
    id: string;
    driver?: TripDriver;
    from: TripLocation;
    to: TripLocation;
    departure: TripDeparture;
    duration?: number;
    durationMinutes?: number;
    pricing?: { perSeat: number };
    price?: number;
    available_seats?: number;
    seats?: { available: number };
    waypoints?: TripWaypoint[];
    departure_time?: string;
    distance?: {
        km?: number;
        durationMinutes?: number;
    };
}

interface TripCardProps {
    trip: Trip;
    onPress: () => void;
    searchFromCity?: string;
}

export const TripCard: React.FC<TripCardProps> = React.memo(({ trip, onPress, searchFromCity }) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const { triggerLight } = useHaptics();

    // --- Animations ---
    const handlePressIn = () => {
        triggerLight();
        Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    };
    const handlePressOut = () => {
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
    };

    // --- Données & Calculs ---
    const { driver, from, to, departure } = trip;
    
    // Gérer les différentes sources de durée (distance.durationMinutes, durationMinutes, ou duration)
    const duration = trip.duration ?? trip.durationMinutes ?? trip.distance?.durationMinutes ?? 0;

    const { departureTime, arrivalTime, durationFormatted } = useMemo(() => {
        try {
            // Source brute du temps de départ
            const rawTime = departure?.time || trip.departure_time;
            
            let depDate: Date;
            
            if (rawTime && (rawTime.includes('T') || !isNaN(Date.parse(rawTime)))) {
                // Si c'est un format ISO complet
                depDate = new Date(rawTime);
            } else if (rawTime && rawTime.includes(':')) {
                // Si c'est juste "HH:mm"
                depDate = departure?.date ? parseISO(departure.date) : new Date();
                const [hours, minutes] = rawTime.split(':').map(Number);
                depDate.setHours(hours || 8, minutes || 0, 0, 0);
            } else {
                // Fallback
                depDate = departure?.date ? parseISO(departure.date) : new Date();
                depDate.setHours(8, 0, 0, 0);
            }

            const arrDate = addMinutes(depDate, duration);

            return {
                departureTime: formatTimeHHmm(depDate),
                arrivalTime: formatTimeHHmm(arrDate),
                durationFormatted: `${Math.floor(duration / 60)}h${duration % 60 > 0 ? ' ' + (duration % 60) + 'm' : ''}`
            };
        } catch (e) {
            if (__DEV__) console.error('Error in TripCard date calculation:', e);
            return { departureTime: '--:--', arrivalTime: '--:--', durationFormatted: '--h' };
        }
    }, [departure, trip.departure_time, duration]);

    const boardingWaypoint = useMemo(() => {
        if (!searchFromCity || !trip.waypoints) return null;
        return trip.waypoints.find((wp: any) =>
            wp.cityName.toLowerCase() === searchFromCity.toLowerCase()
        );
    }, [trip.waypoints, searchFromCity]);

    const displayPrice = boardingWaypoint ? boardingWaypoint.priceFromHere : (trip.pricing?.perSeat || trip.price || 0);
    const availableSeats = trip.available_seats ?? trip.seats?.available ?? 1;

    return (
        <Animated.View style={[styles.containerWrapper, { transform: [{ scale: scaleAnim }] }]}>
            <Pressable
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                style={styles.card}
            >
                {/* --- TOP ROW : TICKET HEADER --- */}
                <View style={styles.header}>
                    <View style={styles.dateBubble}>
                        <Typography variant="captionBold" color={colors.primaryDark}>
                            {formatDateDDMonth(departure?.date || trip.departure_time) || "Prochainement"}
                        </Typography>
                    </View>
                    <View style={styles.serviceBox}>
                        {driver?.isVerified && (
                            <Typography variant="micro" color={colors.primary} style={{ marginRight: spacing.xs }}>
                                Driver Premium
                            </Typography>
                        )}
                        <ShieldCheck size={14} color={driver?.isVerified ? colors.primary : colors.slateLight} />
                    </View>
                </View>

                {/* --- MIDDLE ROW : FLIGHT-STYLE JOURNEY FLOW --- */}
                <View style={styles.journeyFlow}>
                    <View style={styles.timeColumn}>
                        <Typography variant="hero" color={colors.textPrimary}>{departureTime}</Typography>
                        {(() => {
                            const wilaya = WILAYAS.find(w => parseInt(w.code) === from?.wilayaId);
                            const wilayaName = wilaya ? wilaya.name : (from?.city === 'Ma position actuelle' ? 'Position' : from?.city);
                            const rawCity = from?.city;
                            const preciseName = (rawCity === 'Ma position actuelle' || !rawCity) ? null : rawCity;
                            const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                            
                            return (
                                <View style={{ flex: 1 }}>
                                    <Typography variant="bodyBold" color={colors.slate}>{wilayaName}</Typography>
                                    {showsPrecise && (
                                        <Typography variant="micro" color={colors.slate} style={{ marginTop: -2 }}>
                                            ({preciseName})
                                        </Typography>
                                    )}
                                </View>
                            );
                        })()}
                    </View>

                    <View style={styles.routeVisual}>
                        <View style={styles.routeLine} />
                        <View style={styles.durationCapsule}>
                            <Typography variant="micro" color={colors.slate}>{durationFormatted}</Typography>
                        </View>
                        <ArrowRight size={16} color={colors.primary} style={styles.arrivalIcon} />
                    </View>

                    <View style={[styles.timeColumn, { alignItems: 'flex-end' }]}>
                        <Typography variant="hero" color={colors.textPrimary}>{arrivalTime}</Typography>
                        {(() => {
                            const wilaya = WILAYAS.find(w => parseInt(w.code) === to?.wilayaId);
                            const wilayaName = wilaya ? wilaya.name : (to?.city === 'Ma position actuelle' ? 'Position' : to?.city);
                            const rawCity = to?.city;
                            const preciseName = (rawCity === 'Ma position actuelle' || !rawCity) ? null : rawCity;
                            const showsPrecise = preciseName && preciseName.toLowerCase() !== wilayaName?.toLowerCase();
                            
                            return (
                                <View style={{ alignItems: 'flex-end', flex: 1 }}>
                                    <Typography variant="bodyBold" color={colors.slate} align="right">{wilayaName}</Typography>
                                    {showsPrecise && (
                                        <Typography variant="micro" color={colors.slate} align="right" style={{ marginTop: -2 }}>
                                            ({preciseName})
                                        </Typography>
                                    )}
                                </View>
                            );
                        })()}
                    </View>
                </View>

                {/* --- BOTTOM ROW : INFO & PRICE FOOTER --- */}
                <View style={styles.footer}>
                    <View style={styles.leftFooter}>
                        <View style={styles.infoChip}>
                            <User size={12} color={colors.slate} style={styles.chipIcon} />
                            <Typography variant="captionBold" color={colors.slate}>{availableSeats}</Typography>
                        </View>
                        {boardingWaypoint && (
                            <View style={[styles.infoChip, { backgroundColor: colors.infoLight, borderColor: 'transparent' }]}>
                                <MapPin size={12} color={colors.info} style={styles.chipIcon} />
                                <Typography variant="captionBold" color={colors.info}>
                                    Montez à {boardingWaypoint.cityName}
                                </Typography>
                            </View>
                        )}
                    </View>
                    <View style={styles.priceContainer}>
                        <Typography variant="h2" color={colors.textPrimary}>
                            {Number(displayPrice).toFixed(0)} <Typography variant="caption" color={colors.slate}>DA</Typography>
                        </Typography>
                    </View>
                </View>
            </Pressable>
        </Animated.View>
    );
});

const styles = StyleSheet.create({
    containerWrapper: {
        marginBottom: spacing.lg,
    },
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        borderWidth: 1,
        borderColor: colors.border,
        ...shadows.md, // Premium floating green shadow from theme
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    dateBubble: {
        backgroundColor: colors.primaryLight,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
    },
    serviceBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.slateSoft,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
    },
    journeyFlow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.xxl,
    },
    timeColumn: {
        flex: 1,
    },
    routeVisual: {
        flex: 0.4,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.xs,
        minWidth: 40,
    },
    routeLine: {
        position: 'absolute',
        height: 2,
        width: '100%',
        backgroundColor: colors.primaryLight,
        borderRadius: radius.full,
    },
    durationCapsule: {
        backgroundColor: colors.surface,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderWidth: 1,
        borderColor: colors.primaryBorder,
        borderRadius: radius.full,
        zIndex: 1,
        ...shadows.sm,
    },
    arrivalIcon: {
        position: 'absolute',
        right: -8,
        backgroundColor: colors.surface,
        paddingLeft: spacing.xs,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: colors.slateSoft,
        paddingTop: spacing.lg,
    },
    leftFooter: {
        flexDirection: 'row',
        gap: spacing.sm,
        flex: 1,
        flexWrap: 'wrap',
    },
    infoChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.slateSoft,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: colors.border,
    },
    chipIcon: {
        marginRight: spacing.xs,
    },
    priceContainer: {
        alignItems: 'flex-end',
        justifyContent: 'center',
        marginLeft: spacing.md,
    }
});