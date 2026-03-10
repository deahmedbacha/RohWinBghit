'use client';

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * PREMIUM TRIP CARD - Luxury Boarding Pass Design
 * VTC/Covoiturage Premium Design System - Enhanced Version
 * 
 * UX Rules Applied:
 * - Priority to TIME: Duration displayed instead of distance
 * - ETA Calculation: Departure Time AND Estimated Arrival Time
 * - Visual link: Point A (heure A) → Point B (heure B calculée)
 * ═══════════════════════════════════════════════════════════════════════════
 */

import * as React from 'react';
import { motion } from 'framer-motion';
import { MapPin, ArrowRight, ShieldCheck, User, Navigation, Star, Clock } from 'lucide-react';
import { cn } from '@/utils/cn';
import { colors, spacing, radius, shadows, animation, typography } from '../ui/tokens';

// ============================================
// TYPES
// ============================================

export interface TripCardProps {
    trip: {
        id?: string;
        from: { city: string; address?: string };
        to: { city: string; address?: string };
        departure?: { date?: string; time?: string };
        departure_time?: string;
        duration?: number;
        driver?: {
            name?: string;
            avatar?: string;
            isVerified?: boolean;
            rating?: number;
            carModel?: string;
        };
        seats?: { available?: number; total?: number };
        price?: number;
        pricing?: { perSeat?: number };
        waypoints?: Array<{ cityName: string; priceFromHere?: number }>;
    };
    onPress?: () => void;
    searchFromCity?: string;
    delay?: number;
    variant?: 'default' | 'featured' | 'compact';
}

// ============================================
// HELPERS
// ============================================

const formatDateDDMonth = (dateStr?: string): string => {
    if (!dateStr) return "Prochainement";
    try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return "Prochainement";
        const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
        const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
        return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
    } catch { return "Prochainement"; }
};

const formatTimeHHmm = (date: Date): string => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
};

const formatDuration = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours === 0) return `${mins}min`;
    if (mins === 0) return `${hours}h`;
    return `${hours}h${mins}`;
};

const addMinutes = (date: Date, minutes: number): Date => {
    const result = new Date(date);
    result.setMinutes(result.getMinutes() + minutes);
    return result;
};

// ============================================
// TRIP CARD COMPONENT
// ============================================

export const TripCard = React.memo<TripCardProps>(({
    trip,
    onPress,
    searchFromCity,
    delay = 0,
    variant = 'default',
}) => {
    const { driver, from, to, departure, duration = 180 } = trip;
    const [isHovered, setIsHovered] = React.useState(false);

    // Calculate times
    const { departureTime, arrivalTime, departureDate } = React.useMemo(() => {
        try {
            let depDate = departure?.date ? new Date(departure.date) : new Date();
            if (isNaN(depDate.getTime())) depDate = new Date();

            const timeStr = departure?.time || '08:00';
            if (timeStr.includes('T')) {
                const fullDate = new Date(timeStr);
                if (!isNaN(fullDate.getTime())) depDate = fullDate;
            } else {
                const parts = timeStr.split(':');
                depDate.setHours(parseInt(parts[0], 10) || 8, parseInt(parts[1], 10) || 0, 0, 0);
            }

            return {
                departureTime: formatTimeHHmm(depDate),
                arrivalTime: formatTimeHHmm(addMinutes(depDate, duration)),
                departureDate: formatDateDDMonth(departure?.date || trip.departure_time),
            };
        } catch {
            return { departureTime: '08:00', arrivalTime: '10:00', departureDate: 'Prochainement' };
        }
    }, [departure, duration, trip.departure_time]);

    const durationFormatted = formatDuration(duration);

    // Find boarding waypoint
    const boardingWaypoint = React.useMemo(() => {
        if (!searchFromCity || !trip.waypoints) return null;
        return trip.waypoints.find(wp => wp.cityName.toLowerCase() === searchFromCity.toLowerCase());
    }, [trip.waypoints, searchFromCity]);

    const displayPrice = boardingWaypoint?.priceFromHere ?? trip.pricing?.perSeat ?? trip.price ?? 0;
    const isFeatured = variant === 'featured';

    return (
        <motion.div
            className="relative cursor-pointer"
            style={{
                background: colors.white,
                borderRadius: radius.xxl,
                borderWidth: 2,
                borderColor: isFeatured ? colors.primary : colors.borderLight,
                ...shadows.card,
            }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: delay * 0.08, ease: animation.easings.easeOut }}
            whileHover={{
                y: -3,
                boxShadow: shadows.cardHover.boxShadow,
            }}
            whileTap={{ scale: 0.995 }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onClick={onPress}
        >
            {/* Featured badge */}
            {isFeatured && (
                <motion.div
                    className="absolute -top-2 right-4 px-3 py-1 rounded-full z-10"
                    style={{
                        background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.primaryDark} 100%)`,
                        color: colors.white,
                        fontSize: 11,
                        fontWeight: 600,
                        boxShadow: shadows.md.boxShadow,
                    }}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: delay * 0.08 + 0.2 }}
                >
                    ⭐ Recommandé
                </motion.div>
            )}

            <div className="p-5">
                {/* ─────────────────────────────────────
            HEADER: Date & Premium Badge
            ───────────────────────────────────── */}
                <div className="flex justify-between items-center mb-4">
                    <motion.div
                        className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                        style={{ background: colors.primaryLighter }}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: delay * 0.08 + 0.1 }}
                    >
                        <Clock size={12} color={colors.primaryDark} />
                        <span
                            style={{
                                fontSize: typography.captionBold.fontSize,
                                fontWeight: typography.captionBold.fontWeight,
                                color: colors.primaryDark,
                            }}
                        >
                            {departureDate}
                        </span>
                    </motion.div>

                    {driver?.isVerified && (
                        <motion.div
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                            style={{ background: colors.sand }}
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: delay * 0.08 + 0.15 }}
                        >
                            <ShieldCheck size={12} color={colors.primary} />
                            <span
                                style={{
                                    fontSize: typography.micro.fontSize,
                                    fontWeight: typography.micro.fontWeight,
                                    color: colors.primary,
                                }}
                            >
                                Premium
                            </span>
                        </motion.div>
                    )}
                </div>

                {/* ─────────────────────────────────────
            JOURNEY FLOW: Time-Based Design
            ───────────────────────────────────── */}
                <div className="flex items-stretch gap-2 mb-5">
                    {/* Departure Column */}
                    <motion.div
                        className="flex-1"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: delay * 0.08 + 0.2 }}
                    >
                        <div
                            style={{
                                fontSize: typography.time.fontSize,
                                fontWeight: typography.time.fontWeight,
                                lineHeight: 1,
                                color: colors.textPrimary,
                                marginBottom: 6,
                            }}
                        >
                            {departureTime}
                        </div>
                        <div
                            className="flex items-center gap-1"
                            style={{ color: colors.textSecondary }}
                        >
                            <div
                                className="flex items-center justify-center rounded-full"
                                style={{
                                    width: 20,
                                    height: 20,
                                    background: colors.primaryLight,
                                }}
                            >
                                <MapPin size={10} color={colors.primary} />
                            </div>
                            <span
                                style={{
                                    fontSize: typography.bodyMedium.fontSize,
                                    fontWeight: typography.bodyMedium.fontWeight,
                                }}
                            >
                                {from?.city}
                            </span>
                        </div>
                    </motion.div>

                    {/* Route Visual */}
                    <motion.div
                        className="flex-1 flex flex-col items-center justify-center relative px-1"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: delay * 0.08 + 0.25 }}
                    >
                        {/* Dotted line */}
                        <div
                            className="absolute top-1/2 left-0 right-0"
                            style={{
                                height: 2,
                                background: `repeating-linear-gradient(90deg, ${colors.primaryLight} 0px, ${colors.primaryLight} 4px, transparent 4px, transparent 8px)`,
                            }}
                        />

                        {/* Duration capsule */}
                        <motion.div
                            className="relative z-10 flex items-center gap-1 px-2.5 py-1 rounded-full"
                            style={{
                                background: colors.white,
                                border: `1.5px solid ${colors.primaryBorder}`,
                                boxShadow: shadows.xs.boxShadow,
                            }}
                        >
                            <Clock size={10} color={colors.slate} />
                            <span
                                style={{
                                    fontSize: typography.micro.fontSize,
                                    fontWeight: 600,
                                    color: colors.slate,
                                }}
                            >
                                {durationFormatted}
                            </span>
                        </motion.div>

                        {/* Arrow */}
                        <ArrowRight
                            size={16}
                            color={colors.primary}
                            className="absolute right-0"
                            style={{ opacity: 0.7 }}
                        />
                    </motion.div>

                    {/* Arrival Column */}
                    <motion.div
                        className="flex-1 text-right"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: delay * 0.08 + 0.3 }}
                    >
                        <div
                            style={{
                                fontSize: typography.time.fontSize,
                                fontWeight: typography.time.fontWeight,
                                lineHeight: 1,
                                color: colors.textPrimary,
                                marginBottom: 6,
                            }}
                        >
                            {arrivalTime}
                        </div>
                        <div
                            className="flex items-center justify-end gap-1"
                            style={{ color: colors.textSecondary }}
                        >
                            <span
                                style={{
                                    fontSize: typography.bodyMedium.fontSize,
                                    fontWeight: typography.bodyMedium.fontWeight,
                                }}
                            >
                                {to?.city}
                            </span>
                            <div
                                className="flex items-center justify-center rounded-full"
                                style={{
                                    width: 20,
                                    height: 20,
                                    background: colors.primaryDim,
                                }}
                            >
                                <Navigation size={10} color={colors.primary} className="rotate-90" />
                            </div>
                        </div>
                    </motion.div>
                </div>

                {/* ─────────────────────────────────────
            FOOTER: Driver, Seats & Price
            ───────────────────────────────────── */}
                <motion.div
                    className="flex items-center justify-between pt-4"
                    style={{ borderTopWidth: 1, borderTopColor: colors.borderLight }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: delay * 0.08 + 0.35 }}
                >
                    {/* Driver Info */}
                    <div className="flex items-center gap-2.5">
                        {/* Avatar */}
                        <motion.div
                            className="flex items-center justify-center rounded-full overflow-hidden"
                            style={{
                                width: 36,
                                height: 36,
                                background: driver?.avatar ? 'transparent' : `linear-gradient(135deg, ${colors.primary} 0%, ${colors.primaryDark} 100%)`,
                            }}
                            whileHover={{ scale: 1.05 }}
                        >
                            {driver?.avatar ? (
                                <img src={driver.avatar} alt={driver.name} className="w-full h-full object-cover" />
                            ) : (
                                <span
                                    style={{
                                        fontSize: 14,
                                        fontWeight: 700,
                                        color: colors.white,
                                    }}
                                >
                                    {driver?.name?.charAt(0) || '?'}
                                </span>
                            )}
                        </motion.div>

                        {/* Name & Rating */}
                        <div>
                            <div
                                style={{
                                    fontSize: typography.bodyMedium.fontSize,
                                    fontWeight: typography.bodyMedium.fontWeight,
                                    color: colors.textPrimary,
                                }}
                            >
                                {driver?.name || 'Conducteur'}
                            </div>
                            {driver?.rating && (
                                <div className="flex items-center gap-1">
                                    <Star size={10} color="#F59E0B" fill="#F59E0B" />
                                    <span
                                        style={{
                                            fontSize: typography.micro.fontSize,
                                            color: colors.textMuted,
                                        }}
                                    >
                                        {driver.rating.toFixed(1)}
                                    </span>
                                    {driver.carModel && (
                                        <>
                                            <span style={{ color: colors.border }}>·</span>
                                            <span
                                                style={{
                                                    fontSize: typography.micro.fontSize,
                                                    color: colors.textMuted,
                                                }}
                                            >
                                                {driver.carModel}
                                            </span>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Side: Seats & Price */}
                    <div className="flex items-center gap-4">
                        {/* Seats Available */}
                        <div
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                            style={{ background: colors.lightGray }}
                        >
                            <User size={12} color={colors.slate} />
                            <span
                                style={{
                                    fontSize: typography.caption.fontSize,
                                    fontWeight: 600,
                                    color: colors.slate,
                                }}
                            >
                                {trip.seats?.available ?? 1}
                            </span>
                        </div>

                        {/* Price */}
                        <div className="text-right">
                            <div
                                style={{
                                    fontSize: typography.price.fontSize,
                                    fontWeight: typography.price.fontWeight,
                                    color: colors.primaryDark,
                                    lineHeight: 1,
                                }}
                            >
                                {Number(displayPrice).toFixed(0)}
                                <span
                                    style={{
                                        fontSize: typography.caption.fontSize,
                                        fontWeight: 400,
                                        color: colors.slate,
                                        marginLeft: 2,
                                    }}
                                >
                                    DA
                                </span>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* Boarding waypoint indicator */}
                {boardingWaypoint && (
                    <motion.div
                        className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg"
                        style={{ background: colors.infoBg }}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: delay * 0.08 + 0.4 }}
                    >
                        <MapPin size={14} color={colors.info} />
                        <span
                            style={{
                                fontSize: typography.caption.fontSize,
                                fontWeight: 500,
                                color: colors.info,
                            }}
                        >
                            Montez à <strong>{boardingWaypoint.cityName}</strong>
                        </span>
                    </motion.div>
                )}
            </div>
        </motion.div>
    );
});

TripCard.displayName = 'TripCard';

export default TripCard;
