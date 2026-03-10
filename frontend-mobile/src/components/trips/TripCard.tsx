import React, { useRef, useMemo } from 'react';
import { StyleSheet, View, Animated, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { MapPin, ArrowRight, ShieldCheck, User } from 'lucide-react-native';
import { parseISO, addMinutes } from 'date-fns';
import { formatDateDDMonth, formatTimeHHmm } from '../../utils/date';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { useHaptics } from '../../hooks/useHaptics';

interface TripCardProps {
    trip: any;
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
    const { driver, from, to, departure, duration = 255 } = trip;

    const { departureTime, arrivalTime, durationFormatted } = useMemo(() => {
        try {
            let depDate = departure?.date ? parseISO(departure.date) : new Date();
            if (isNaN(depDate.getTime())) depDate = new Date();

            const timeStr = departure?.time || '08:00';
            if (timeStr.includes('T')) {
                const fullDate = new Date(timeStr);
                if (!isNaN(fullDate.getTime())) {
                    depDate = fullDate;
                }
            } else {
                const parts = timeStr.split(':');
                const hours = parseInt(parts[0], 10) || 8;
                const minutes = parseInt(parts[1], 10) || 0;
                depDate.setHours(hours, minutes, 0, 0);
            }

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
                        <Typography variant="bodyBold" color={colors.slate}>{from?.city}</Typography>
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
                        <Typography variant="bodyBold" color={colors.slate} align="right">{to?.city}</Typography>
                    </View>
                </View>

                {/* --- BOTTOM ROW : INFO & PRICE FOOTER --- */}
                <View style={styles.footer}>
                    <View style={styles.leftFooter}>
                        <View style={styles.infoChip}>
                            <User size={12} color={colors.slate} style={styles.chipIcon} />
                            <Typography variant="captionBold" color={colors.slate}>{trip.seats?.available || 1}</Typography>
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
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.sm,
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