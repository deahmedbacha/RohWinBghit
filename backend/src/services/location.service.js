/**
 * Redis Location Service
 *
 * Manages driver locations using Redis GEO sorted sets.
 * All driver positions are stored in a single geo key for O(log N) radius queries.
 *
 * Key namespace: rwb:driver:loc  (GEO sorted set)
 *
 * Requires: REDIS_URL in environment (e.g. redis://localhost:6379)
 */

'use strict';

const redis = require('../config/redis');

const GEO_KEY = 'rwb:driver:loc';
const STATUS_PREFIX = 'rwb:driver:';   // + {id}:status
const META_PREFIX = 'rwb:driver:';   // + {id}:meta
const STATUS_TTL = 35;              // seconds — refreshed every 15s heartbeat
const META_TTL = 35;
const LAST_SEEN_TTL = 6 * 60 * 60;  // outlives the status key: tells a tunnel from an abandoned ride

class LocationService {
    /**
     * Set a driver online — adds to GEO pool and sets status/meta in Redis.
     *
     * @param {Object} params
     * @param {string} params.driverId
     * @param {number} params.lat
     * @param {number} params.lng
     * @param {string} params.vehicleId
     * @param {number} params.seats
     * @param {number} params.rating
     */
    static async setOnline({ driverId, lat, lng, vehicleId, seats, rating }) {
        const pipeline = redis.pipeline();

        // 1. Add to geospatial index
        pipeline.geoadd(GEO_KEY, lng, lat, driverId);

        // 2. Status key (expires after 35s — driver must heartbeat within 15s)
        pipeline.set(`${STATUS_PREFIX}${driverId}:status`, 'online', 'EX', STATUS_TTL);

        // 3. Meta snapshot (avoids DB hit during matching)
        pipeline.hset(`${META_PREFIX}${driverId}:meta`, {
            vehicleId,
            seats: seats.toString(),
            rating: rating.toFixed(2),
        });
        pipeline.expire(`${META_PREFIX}${driverId}:meta`, META_TTL);

        await pipeline.exec();
    }

    /**
     * Update driver location (called every ~2s from WebSocket heartbeat).
     * Resets the status TTL to keep driver "online" while connected.
     *
     * @param {string} driverId
     * @param {number} lat
     * @param {number} lng
     */
    static async updateLocation(driverId, lat, lng) {
        const pipeline = redis.pipeline();
        pipeline.geoadd(GEO_KEY, lng, lat, driverId);  // GEOADD updates in place
        pipeline.expire(`${STATUS_PREFIX}${driverId}:status`, STATUS_TTL);
        pipeline.expire(`${META_PREFIX}${driverId}:meta`, META_TTL);
        pipeline.set(`${STATUS_PREFIX}${driverId}:last_seen`, Date.now(), 'EX', LAST_SEEN_TTL);
        await pipeline.exec();
    }

    /** Time of the last GPS ping (ms), or null if none in the last 6 hours. */
    static async getLastSeen(driverId) {
        const value = await redis.get(`${STATUS_PREFIX}${driverId}:last_seen`);
        return value ? Number(value) : null;
    }

    /** Free a driver whose ride is over: offer them rides again only if still connected. */
    static async releaseFromRide(driverId) {
        await redis.del(`${STATUS_PREFIX}${driverId}:active_ride`);
        const lastSeen = await LocationService.getLastSeen(driverId);
        if (lastSeen && Date.now() - lastSeen < STATUS_TTL * 1000) await LocationService.setAvailable(driverId);
        else await redis.del(`${STATUS_PREFIX}${driverId}:status`);
    }

    /**
     * Set driver status to 'busy' (accepted a ride).
     * Driver stays in GEO pool so we can track them, but matching
     * service will skip them via status check.
     */
    static async setBusy(driverId) {
        await redis.set(
            `${STATUS_PREFIX}${driverId}:status`, 'busy',
            'EX', 60 * 60  // 1 hour max ride duration
        );
    }

    /**
     * Set driver back to available after completing a ride.
     */
    static async setAvailable(driverId) {
        await redis.set(
            `${STATUS_PREFIX}${driverId}:status`, 'online',
            'EX', STATUS_TTL
        );
    }

    /**
     * Remove driver from the matching pool (go offline / disconnect).
     */
    static async setOffline(driverId) {
        const pipeline = redis.pipeline();
        pipeline.zrem(GEO_KEY, driverId);             // Remove from GEO index
        pipeline.del(`${STATUS_PREFIX}${driverId}:status`);
        pipeline.del(`${META_PREFIX}${driverId}:meta`);
        await pipeline.exec();
    }

    /**
     * Get the nearest available (status=online) drivers within a radius.
     *
     * @param {number} lat
     * @param {number} lng
     * @param {number} [radiusKm=10]
     * @param {number} [maxDrivers=10]
     * @returns {Promise<Array<{driverId: string, distanceKm: number, meta: Object}>>}
     */
    static async getNearbyDrivers(lat, lng, radiusKm = 10, maxDrivers = 10) {
        // GEOSEARCH: returns drivers ordered by distance (closest first)
        const results = await redis.call(
            'GEOSEARCH',
            GEO_KEY,
            'FROMLONLAT', lng, lat,
            'BYRADIUS', radiusKm, 'km',
            'ASC',
            'COUNT', maxDrivers,
            'WITHCOORD',
            'WITHDIST'
        );

        if (!results || results.length === 0) return [];

        const drivers = [];

        for (const entry of results) {
            // GEOSEARCH with WITHCOORD+WITHDIST returns: [member, dist, [lng, lat]]
            const [driverId, distance] = entry;

            // Check if driver is 'online' (not 'busy' or expired TTL)
            const status = await redis.get(`${STATUS_PREFIX}${driverId}:status`);
            if (status !== 'online') continue;

            // Get driver meta
            const meta = await redis.hgetall(`${META_PREFIX}${driverId}:meta`);

            drivers.push({
                driverId,
                distanceKm: parseFloat(distance).toFixed(2),
                vehicleId: meta?.vehicleId,
                seats: parseInt(meta?.seats || '4'),
                rating: parseFloat(meta?.rating || '5.00'),
            });
        }

        return drivers;
    }

    /**
     * Get a driver's current coordinates from Redis.
     * Used to stream location to passenger.
     *
     * @param {string} driverId
     * @returns {Promise<{lat: number, lng: number} | null>}
     */
    static async getDriverPosition(driverId) {
        const result = await redis.geopos(GEO_KEY, driverId);
        if (!result || !result[0]) return null;
        const [lng, lat] = result[0];
        return { lat: parseFloat(lat), lng: parseFloat(lng) };
    }

    /**
     * Track a blacklisted OTP/JWT token until its natural expiry.
     * @param {string} token
     * @param {number} expirySeconds
     */
    static async blacklistToken(token, expirySeconds) {
        await redis.set(`rwb:session:${token}`, '1', 'EX', expirySeconds);
    }

    /**
     * Check if a token is blacklisted.
     */
    static async isTokenBlacklisted(token) {
        const val = await redis.get(`rwb:session:${token}`);
        return val !== null;
    }
}

module.exports = LocationService;
