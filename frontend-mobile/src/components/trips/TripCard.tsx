import React, { useRef } from 'react';
import {
    StyleSheet,
    View,
    Animated,
    Pressable,
    Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Star, CheckCircle2, MapPin, ArrowRight, Car } from 'lucide-react-native';
import { colors, spacing, radius, shadows, typography } from '../../constants/theme';
import { Typography } from '../common/Typography';

interface TripCardProps {
    trip: any;
    onPress: () => void;
}

export const TripCard: React.FC<TripCardProps> = React.memo(({ trip, onPress }) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
        Animated.spring(scaleAnim, {
            toValue: 0.97,
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    };

    const {
        driver,
        from,
        to,
        departure,
        pricing,
        seats,
        vehicle,
        distance
    } = trip;

    const formatDuration = (minutes: number) => {
        if (!minutes) return "Non précisé";
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return m > 0 ? `${h}h ${m}min` : `${h}h`;
    };

    const duration = distance?.durationMinutes ? formatDuration(distance.durationMinutes) : "Non précisé";

    const totalSeats = seats?.total || 4;
    const availableSeats = seats?.available || 0;

    return (
        <Animated.View
            style={[
                styles.container,
                shadows.md,
                { transform: [{ scale: scaleAnim }] },
            ]}
        >
            <Pressable
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                style={styles.pressable}
            >
                {/* Left Gradient Accent */}
                <LinearGradient
                    colors={colors.primaryGradient as [string, string]}
                    style={styles.accentBar}
                />

                <View style={styles.content}>
                    {/* Header: Driver Info */}
                    <View style={styles.header}>
                        <View style={styles.driverSection}>
                            <View style={styles.avatarWrapper}>
                                {driver?.avatar ? (
                                    <Image
                                        source={{ uri: driver.avatar }}
                                        style={styles.avatar}
                                        cachePolicy="memory-disk"
                                        contentFit="cover"
                                        transition={200}
                                    />
                                ) : (
                                    <View style={[styles.avatar, styles.placeholderAvatar]}>
                                        <Typography variant="bodyMedium" color={colors.primary}>
                                            {driver?.firstName?.[0]}
                                        </Typography>
                                    </View>
                                )}
                                <View style={styles.onlineDot} />
                            </View>
                            <View style={styles.driverDetails}>
                                <Typography variant="bodyMedium">
                                    {driver?.firstName} {driver?.lastName?.[0]}.
                                </Typography>
                                <View style={styles.badgesRow}>
                                    <View style={styles.ratingBadge}>
                                        <Star size={12} color="#FBBF24" fill="#FBBF24" />
                                        <Typography variant="micro" color={colors.textSecondary} style={styles.ratingText}>
                                            {driver?.rating ? driver.rating.toString() : 'Nouveau'}
                                        </Typography>
                                    </View>
                                    {driver?.isVerified && (
                                        <View style={styles.verifiedBadge}>
                                            <CheckCircle2 size={12} color={colors.success} />
                                            <Typography variant="micro" color={colors.success} style={styles.verifiedText}>
                                                Vérifié
                                            </Typography>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* Route Section */}
                    <View style={styles.routeSection}>
                        <View style={styles.routePoint}>
                            <Typography variant="cardTitle">{from?.city || from?.name_fr}</Typography>
                            <Typography variant="caption" color={colors.textSecondary}>{departure?.time || "08:00"}</Typography>
                        </View>

                        <View style={styles.routeVisual}>
                            <View style={styles.lineWrapper}>
                                <View style={styles.dashedLine} />
                                <ArrowRight size={16} color={colors.primary} style={styles.arrowIcon} />
                            </View>
                            <Typography variant="micro" color={colors.textMuted}>{duration}</Typography>
                        </View>

                        <View style={[styles.routePoint, styles.alignRight]}>
                            <Typography variant="cardTitle">{to?.city || to?.name_fr}</Typography>
                            <Typography variant="caption" color={colors.textSecondary}>Arrivée</Typography>
                        </View>
                    </View>

                    {/* Footer Section */}
                    <View style={styles.footer}>
                        <View style={styles.vehicleInfo}>
                            <Car size={16} color={colors.textSecondary} />
                            <Typography variant="caption" color={colors.textSecondary} style={styles.vehicleText}>
                                {vehicle?.make && vehicle?.model ? `${vehicle.make} ${vehicle.model}` : (vehicle?.model || "Véhicule")}
                            </Typography>
                            <View style={styles.seatsDots}>
                                {[...Array(totalSeats)].map((_, i) => (
                                    <View
                                        key={i}
                                        style={[
                                            styles.seatDot,
                                            i < (totalSeats - availableSeats) ? styles.seatTaken : styles.seatAvailable
                                        ]}
                                    />
                                ))}
                                <Typography variant="micro" color={colors.textSecondary} style={styles.seatsText}>
                                    {availableSeats} places
                                </Typography>
                            </View>
                        </View>

                        <View style={styles.priceContainer}>
                            <Typography variant="cardTitle" color={colors.primary}>
                                {pricing?.perSeat || 0} DZD
                            </Typography>
                        </View>
                    </View>
                </View>
            </Pressable>
        </Animated.View>
    );
});

const styles = StyleSheet.create({
    container: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        marginBottom: spacing.lg,
        overflow: 'hidden',
    },
    pressable: {
        flexDirection: 'row',
    },
    accentBar: {
        width: 4,
        height: '100%',
    },
    content: {
        flex: 1,
        padding: spacing.lg,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    driverSection: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatarWrapper: {
        position: 'relative',
        marginRight: spacing.md,
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: radius.full,
        borderWidth: 2,
        borderColor: colors.primaryLight,
    },
    placeholderAvatar: {
        backgroundColor: '#F0FDF4',
        justifyContent: 'center',
        alignItems: 'center',
    },
    onlineDot: {
        position: 'absolute',
        top: 2,
        left: 2,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: colors.success,
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    driverDetails: {
        justifyContent: 'center',
    },
    badgesRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
        gap: spacing.sm,
    },
    ratingBadge: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    ratingText: {
        marginLeft: 4,
    },
    verifiedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: radius.full,
    },
    verifiedText: {
        marginLeft: 4,
        fontWeight: '600',
    },
    routeSection: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        marginBottom: spacing.md,
    },
    routePoint: {
        flex: 1,
    },
    alignRight: {
        alignItems: 'flex-end',
    },
    routeVisual: {
        flex: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    lineWrapper: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    dashedLine: {
        flex: 1,
        height: 1,
        borderWidth: 1,
        borderColor: colors.border,
        borderStyle: 'dashed',
        borderRadius: 1,
    },
    arrowIcon: {
        marginHorizontal: 4,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    vehicleInfo: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    vehicleText: {
        marginLeft: spacing.xs,
        marginRight: spacing.md,
    },
    seatsDots: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    seatDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    seatAvailable: {
        backgroundColor: colors.primaryLight,
    },
    seatTaken: {
        backgroundColor: colors.border,
    },
    seatsText: {
        marginLeft: 4,
    },
    priceContainer: {
        alignItems: 'flex-end',
    },
});
