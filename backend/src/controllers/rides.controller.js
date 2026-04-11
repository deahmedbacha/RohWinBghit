/**
 * Rides Controller
 * REST fallback API for ride history, fare estimates, active ride, and receipts.
 *
 * Reuses FareService for all calculations (no duplicated constants).
 * Redis injected via deps for surge lookup; Mapbox key from process.env.
 */

'use strict';

const FareService = require('../services/fare.service');
const ResponseUtil = require('../utils/response.util');
const encryptionService = require('../services/encryption.service');

const MAPBOX_URL = 'https://api.mapbox.com/directions/v5/mapbox/driving';
const SURGE_CAP = 3.0;
const ACTIVE_STATUSES = ['searching', 'matched', 'driver_arriving', 'in_progress'];
const TERMINAL_STATUSES = ['completed', 'cancelled'];

// ── Helpers ────────────────────────────────────────────────────────────────

const toDa = (centimes) => Math.round(parseInt(centimes, 10)) / 100

/** Call Mapbox Directions — returns {distanceM, durationS} */
async function fetchMapboxRoute(coordinatesString) {
    const token = process.env.MAPBOX_TOKEN;
    if (!token) throw new Error('MAPBOX_TOKEN not configured');

    const url =
        `${MAPBOX_URL}/${coordinatesString}` +
        `?access_token=${token}&overview=full&geometries=geojson`;

    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes?.length)
        throw Object.assign(new Error('Mapbox route unavailable'), { status: 503 });

    return {
        distanceM: Math.round(data.routes[0].distance),
        durationS: Math.round(data.routes[0].duration),
        geometry: data.routes[0].geometry,
    };
}

/** Get surge multiplier: Redis → DB → 1.0 */
async function fetchSurgeMultiplier(db, redis, wilayaCode) {
    if (redis && wilayaCode) {
        try {
            const cached = await redis.get(`rwb:surge:${wilayaCode}`);
            if (cached) return Math.min(parseFloat(cached), SURGE_CAP);
        } catch { /* Redis miss — fall through */ }
    }

    const now = new Date();
    const rule = await db('surge_pricing_rules')
        .where('is_active', true)
        .where('starts_at', '<=', now)
        .where('ends_at', '>=', now)
        .where(function () {
            this.whereNull('wilaya_code').orWhere('wilaya_code', wilayaCode ?? null);
        })
        .orderBy('multiplier', 'desc')
        .first();

    return rule ? Math.min(parseFloat(rule.multiplier), SURGE_CAP) : 1.0;
}

/** Base query: rides joined with driver, passenger, vehicle snapshots */
function rideQuery(db) {
    return db('rides as r')
        .leftJoin('users as drv', 'r.driver_id', 'drv.id')
        .leftJoin('users as pax', 'r.passenger_id', 'pax.id')
        .leftJoin('vehicles as v', 'r.vehicle_id', 'v.id')
        .select(
            'r.id', 'r.status',
            'r.pickup_address', 'r.pickup_lat', 'r.pickup_lng',
            'r.dropoff_address', 'r.dropoff_lat', 'r.dropoff_lng',
            'r.distance_meters', 'r.duration_seconds',
            'r.base_fare', 'r.surge_multiplier', 'r.final_fare',
            'r.payment_method', 'r.payment_status',
            'r.cancelled_by', 'r.cancel_reason',
            'r.driver_arrived_at', 'r.started_at', 'r.completed_at', 'r.created_at',
            // Driver
            'drv.id as driver_id',
            db.raw(`drv.first_name || ' ' || drv.last_name AS driver_name`),
            'drv.avatar_url as driver_avatar',
            'drv.rating_avg as driver_rating',
            // Passenger
            'pax.id as passenger_id',
            db.raw(`pax.first_name || ' ' || pax.last_name AS passenger_name`),
            'pax.avatar_url as passenger_avatar',
            // Vehicle
            db.raw(`v.make || ' ' || v.model AS vehicle_label`),
            'v.color as vehicle_color',
            'v.license_plate_encrypted',
            'v.license_plate_iv',
            'v.license_plate_auth_tag',
            'v.license_plate_salt',
        );
}

function decryptPlateInline(row) {
    if (!row.license_plate_encrypted) return null;
    try {
        if (!row.license_plate_iv || !row.license_plate_auth_tag) {
            return row.license_plate_encrypted;
        }
        return encryptionService.decrypt({
            encrypted: row.license_plate_encrypted,
            iv: row.license_plate_iv,
            authTag: row.license_plate_auth_tag,
            salt: row.license_plate_salt || ''
        });
    } catch (e) {
        return row.license_plate_encrypted;
    }
}

/** Shape a raw DB row into the canonical API ride object */
function formatRide(row) {
    return {
        id: row.id,
        status: row.status,
        pickup: {
            address: row.pickup_address,
            lat: parseFloat(row.pickup_lat),
            lng: parseFloat(row.pickup_lng),
        },
        dropoff: {
            address: row.dropoff_address,
            lat: parseFloat(row.dropoff_lat),
            lng: parseFloat(row.dropoff_lng),
        },
        route: {
            distanceM: row.distance_meters,
            durationS: row.duration_seconds,
        },
        fare: {
            baseFareDa: row.base_fare ? toDa(row.base_fare) : null,
            surgeMultiplier: parseFloat(row.surge_multiplier ?? 1),
            finalFareDa: row.final_fare ? toDa(row.final_fare) : null,
            paymentMethod: row.payment_method,
            paymentStatus: row.payment_status,
        },
        driver: row.driver_id ? {
            id: row.driver_id,
            name: row.driver_name,
            avatar: row.driver_avatar,
            rating: parseFloat(row.driver_rating ?? 5),
            vehicle: {
                label: row.vehicle_label,
                color: row.vehicle_color,
                plate: decryptPlateInline(row),
            },
        } : null,
        passenger: row.passenger_id ? {
            id: row.passenger_id,
            name: row.passenger_name,
            avatar: row.passenger_avatar,
        } : null,
        cancellation: row.cancelled_by ? {
            by: row.cancelled_by,
            reason: row.cancel_reason,
        } : null,
        timeline: {
            requestedAt: row.created_at,
            arrivedAt: row.driver_arrived_at,
            startedAt: row.started_at,
            completedAt: row.completed_at,
        },
    };
}

// ── Controller ─────────────────────────────────────────────────────────────

class RidesController {
    constructor({ db, redis }) {
        this.db = db;
        this.redis = redis ?? null;

        this.getHistory = this.getHistory.bind(this);
        this.getEstimate = this.getEstimate.bind(this);
        this.getActive = this.getActive.bind(this);
        this.getById = this.getById.bind(this);
    }

    // ── GET /api/rides/history ─────────────────────────────────────────────
    /**
     * Paginated ride history (only terminal rides: completed + cancelled).
     * Scoped by role — passengers see their rides, drivers see their rides.
     * ?page=1&limit=10&status=completed
     */
    async getHistory(req, res) {
        try {
            const userId = req.user.userId;
            const role = req.user.role;
            const page = Math.max(1, parseInt(req.query.page || '1', 10));
            const limit = Math.min(50, parseInt(req.query.limit || '10', 10));
            const offset = (page - 1) * limit;
            const status = req.query.status;

            const applyScope = (q) => {
                if (role === 'passenger') q.where('r.passenger_id', userId);
                else if (role === 'driver') q.where('r.driver_id', userId);
                // admin: no filter

                if (status) q.where('r.status', status);
                else q.whereIn('r.status', TERMINAL_STATUSES);
            };

            const [{ total }] = await this.db('rides as r')
                .modify(applyScope)
                .count('r.id as total');

            const rows = await rideQuery(this.db)
                .modify(applyScope)
                .orderBy('r.created_at', 'desc')
                .limit(limit)
                .offset(offset);

            return ResponseUtil.success(res, {
                data: rows.map(formatRide),
                pagination: {
                    page,
                    limit,
                    total: parseInt(total, 10),
                    totalPages: Math.ceil(parseInt(total, 10) / limit),
                },
            });
        } catch (err) {
            console.error('[RidesController.getHistory]', err);
            return ResponseUtil.error(res, 'Failed to fetch ride history.');
        }
    }

    // ── GET /api/rides/estimate ────────────────────────────────────────────
    /**
     * Fare estimate before booking.
     * Calls Mapbox Directions + reads live surge from Redis/DB.
     * Real FareService handles all math (no duplicate constants).
     * ?pickupLat=&pickupLng=&dropoffLat=&dropoffLng=&wilayaCode=16
     */
    async getEstimate(req, res) {
        try {
            const { pickupLat, pickupLng, dropoffLat, dropoffLng, wilayaCode, waypoints } = req.query;

            if (!pickupLat || !pickupLng || !dropoffLat || !dropoffLng)
                return ResponseUtil.badRequest(res, 'pickupLat, pickupLng, dropoffLat, dropoffLng are required.');

            const coords = [pickupLat, pickupLng, dropoffLat, dropoffLng].map(Number);
            if (coords.some(isNaN))
                return ResponseUtil.badRequest(res, 'Coordinates must be valid numbers.');

            let pts = [
                `${parseFloat(pickupLng)},${parseFloat(pickupLat)}`
            ];
            
            if (waypoints && Array.isArray(waypoints)) {
                waypoints.forEach(wp => {
                    const lat = parseFloat(wp.lat);
                    const lng = parseFloat(wp.lng);
                    if (!isNaN(lat) && !isNaN(lng)) {
                        pts.push(`${lng},${lat}`);
                    }
                });
            } else if (typeof waypoints === 'string') {
                try {
                    const parsed = JSON.parse(waypoints);
                    if (Array.isArray(parsed)) {
                        parsed.forEach(wp => {
                            const lat = parseFloat(wp.lat);
                            const lng = parseFloat(wp.lng);
                            if (!isNaN(lat) && !isNaN(lng)) {
                                pts.push(`${lng},${lat}`);
                            }
                        });
                    }
                } catch (e) { /* ignore */ }
            }
            
            pts.push(`${parseFloat(dropoffLng)},${parseFloat(dropoffLat)}`);
            const coordinatesString = pts.join(';');

            const [route, surgeMultiplier] = await Promise.all([
                fetchMapboxRoute(coordinatesString),
                fetchSurgeMultiplier(this.db, this.redis, wilayaCode ?? null),
            ]);

            const estimate = await FareService.calculateEstimate({
                distanceMeters: route.distanceM,
                durationSeconds: route.durationS,
                surgeMultiplier,
            });

            const earnings = FareService.calculateEarnings(estimate.finalFareCentimes);

            return ResponseUtil.success(res, {
                distanceM: route.distanceM,
                durationS: route.durationS,
                geometry: route.geometry,
                finalFareDa: estimate.finalFareDA,
                platformFeeDa: earnings.platformFee / 100,
                driverNetDa: earnings.netAmount / 100,
                surgeMultiplier: estimate.surgeMultiplier,
                isSurge: estimate.surgeMultiplier > 1.0,
                breakdown: estimate.breakdown,
            });
        } catch (err) {
            if (err.status === 503)
                return ResponseUtil.error(res, 'Route service temporarily unavailable. Try again.', 503);
            console.error('[RidesController.getEstimate]', err);
            return ResponseUtil.error(res, 'Failed to compute fare estimate.');
        }
    }

    // ── GET /api/rides/active ──────────────────────────────────────────────
    /**
     * REST fallback for active ride — used on WS reconnect or cold start.
     * Returns the user's single in-flight ride (if any).
     */
    async getActive(req, res) {
        try {
            const userId = req.user.userId;
            const role = req.user.role;

            if (role === 'admin')
                return ResponseUtil.error(res, 'Admins should use the admin dashboard.', 403);

            let query = rideQuery(this.db).whereIn('r.status', ACTIVE_STATUSES);

            if (role === 'passenger') query = query.where('r.passenger_id', userId);
            else query = query.where('r.driver_id', userId);

            const row = await query.orderBy('r.created_at', 'desc').first();

            return ResponseUtil.success(res, { ride: row ? formatRide(row) : null });
        } catch (err) {
            console.error('[RidesController.getActive]', err);
            return ResponseUtil.error(res, 'Failed to fetch active ride.');
        }
    }

    // ── GET /api/rides/:id ─────────────────────────────────────────────────
    /**
     * Single ride receipt — only accessible by ride participants or admin.
     */
    async getById(req, res) {
        try {
            const userId = req.user.userId;
            const role = req.user.role;
            const rideId = req.params.id;

            const row = await rideQuery(this.db).where('r.id', rideId).first();

            if (!row)
                return ResponseUtil.notFound(res, 'Ride not found.');

            const isParticipant = row.passenger_id === userId || row.driver_id === userId;
            if (role !== 'admin' && !isParticipant)
                return ResponseUtil.error(res, 'Access denied.', 403);

            return ResponseUtil.success(res, { ride: formatRide(row) });
        } catch (err) {
            console.error('[RidesController.getById]', err);
            return ResponseUtil.error(res, 'Failed to fetch ride.');
        }
    }
}

module.exports = RidesController;
