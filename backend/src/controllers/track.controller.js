/**
 * Public Trip Tracking Controller
 * GET /api/track/:token — no auth. Powers the shareable live-tracking web
 * page: a friend with the link sees route, driver position and progress.
 * Exposes ONLY trip-level info — no passenger data, phone numbers, last
 * names or plate numbers.
 */
const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');

const STALE_MS = 60 * 1000;            // GPS older than this → "signal perdu"
const EXPIRE_AFTER_MS = 24 * 60 * 60 * 1000; // link dies 24h after completion
// A trip the driver never closed stops being public three days after departure
const ABANDONED_AFTER_MS = 72 * 60 * 60 * 1000;

const elapsedSince = (date) => Date.now() - new Date(date).getTime();

function isExpired(trip) {
    if (trip.status === 'cancelled') return true;
    if (trip.status === 'completed' && trip.completed_at) return elapsedSince(trip.completed_at) > EXPIRE_AFTER_MS;
    return elapsedSince(trip.departure_time) > ABANDONED_AFTER_MS;
}

class TrackController {
    constructor({ db, redis }) {
        this.db = db;
        this.redis = redis;
    }

    getByToken = async (req, res) => {
        try {
            const { token } = req.params;
            if (!token || token.length < 16) return ResponseUtil.notFound(res, 'Lien de suivi invalide');

            const trip = await this.db('trips')
                .join('users as driver', 'trips.driver_id', 'driver.id')
                .leftJoin('vehicles', 'trips.vehicle_id', 'vehicles.id')
                .where('trips.tracking_token', token)
                .select(
                    'trips.id', 'trips.status', 'trips.from_city', 'trips.to_city',
                    'trips.from_latitude', 'trips.from_longitude',
                    'trips.to_latitude', 'trips.to_longitude',
                    'trips.departure_time', 'trips.completed_at',
                    'driver.first_name as driver_first_name',
                    'driver.rating_avg as driver_rating',
                    'driver.avatar_url as driver_avatar',
                    'vehicles.make as vehicle_make',
                    'vehicles.model as vehicle_model',
                    'vehicles.color as vehicle_color',
                )
                .first();

            if (!trip) return ResponseUtil.notFound(res, 'Lien de suivi invalide');

            if (isExpired(trip)) {
                return ResponseUtil.success(res, { expired: true }, 'Lien expiré');
            }

            // Latest driver position (written every ~2s while in progress)
            let position = null;
            let progress = null;
            let etaSec = null;
            let remainingM = null;
            let stale = false;
            try {
                const raw = await this.redis.get(`rwb:trip:${trip.id}:loc`);
                if (raw) {
                    const loc = JSON.parse(raw);
                    stale = Date.now() - (loc.ts || 0) > STALE_MS;
                    position = { lat: loc.lat, lng: loc.lng, heading: loc.heading ?? 0, ts: loc.ts };
                    progress = loc.progress ?? null;
                    etaSec = loc.etaSec ?? null;
                    remainingM = loc.remainingM ?? null;
                }
            } catch { /* redis down → position simply unavailable */ }

            ResponseUtil.success(res, {
                status: trip.status,
                fromCity: trip.from_city,
                toCity: trip.to_city,
                fromLat: Number(trip.from_latitude),
                fromLng: Number(trip.from_longitude),
                toLat: Number(trip.to_latitude),
                toLng: Number(trip.to_longitude),
                departureTime: trip.departure_time,
                completedAt: trip.completed_at,
                driver: {
                    firstName: trip.driver_first_name,
                    rating: trip.driver_rating ? Math.round(Number(trip.driver_rating) * 10) / 10 : null,
                    avatarUrl: trip.driver_avatar || null,
                },
                vehicle: trip.vehicle_make ? {
                    make: trip.vehicle_make,
                    model: trip.vehicle_model,
                    color: trip.vehicle_color,
                } : null,
                position,
                stale,
                progress: trip.status === 'completed' ? 1 : progress,
                etaSec,
                remainingM,
            }, 'Suivi du trajet');
        } catch (error) {
            logger.error('[Track] error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to load tracking');
        }
    };
}

module.exports = TrackController;
