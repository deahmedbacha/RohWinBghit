/**
 * WebSocket Matching Service (Socket.io + Redis Adapter)
 *
 * Handles all real-time communication for on-demand ride matching:
 *   - Driver online/offline & location streaming
 *   - Passenger ride requests → nearest driver matching
 *   - Offer → Accept/Decline lifecycle
 *   - Ride status updates (arrived, started, completed)
 *
 * Architecture:
 *   - Socket.io for robust transport and fallback
 *   - @socket.io/redis-adapter for multi-instance scaling (Pub/Sub)
 *   - Redis: GEO pool for driver positions, ride state storage
 *   - PostgreSQL: persists final ride records and earnings
 */

'use strict';

const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const Redis = require('ioredis');
const logger = require('../config/logger');
const { resolveSession } = require('../middlewares/auth.middleware');
const { onSessionsRevoked } = require('../utils/session.util');
const { isValidCoordinate, haversineMeters } = require('../utils/geo.util');
const { decryptPlate } = require('../utils/plate.util');
const { presentMessage } = require('../utils/chat-media.util');
const ChatModel = require('../models/Chat.model');
const LocationService = require('./location.service');
const FareService = require('./fare.service');
const DriverScoreService = require('./driver-score.service');
const FraudDetectionService = require('./fraud-detection.service');
const HeatmapService = require('./heatmap.service');
const redisClient = require('../config/redis');

// ── Mapbox Directions helper ──────────────────────────────────────────────────
const MAPBOX_DIRECTIONS_URL = 'https://api.mapbox.com/directions/v5/mapbox/driving';
async function fetchMapboxRoute(pickupLng, pickupLat, dropoffLng, dropoffLat) {
    const token = process.env.MAPBOX_TOKEN;
    if (!token) throw new Error('MAPBOX_TOKEN not configured');
    const url = `${MAPBOX_DIRECTIONS_URL}/${pickupLng},${pickupLat};${dropoffLng},${dropoffLat}` +
        `?access_token=${token}&overview=false&annotations=duration,distance`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length)
        throw new Error('Mapbox route unavailable');
    return {
        distanceMeters: Math.round(data.routes[0].distance),
        durationSeconds: Math.round(data.routes[0].duration),
    };
}

/** Route computed by the server only: the fare is based on it. */
async function computeRoute(pickupLng, pickupLat, dropoffLng, dropoffLat) {
    try {
        return await fetchMapboxRoute(pickupLng, pickupLat, dropoffLng, dropoffLat);
    } catch (err) {
        logger.warn('[Matching] Mapbox unreachable, estimating the route', { error: err.message });
        const distanceMeters = Math.round(haversineMeters(pickupLat, pickupLng, dropoffLat, dropoffLng) * ROAD_FACTOR);
        return { distanceMeters, durationSeconds: Math.round(distanceMeters / FALLBACK_SPEED_MPS) };
    }
}

// ── Constants ──────────────────────────────────────────────────────────────
const OFFER_TIMEOUT_MS = 30_000;
const SEARCH_RADIUS_KM = 10;
const SEARCH_RADIUS_EXPAND = 15;
const MAX_SEARCH_ATTEMPTS = 3;
const ROAD_FACTOR = 1.3;                // straight line → road distance
const FALLBACK_SPEED_MPS = 40 / 3.6;    // 40 km/h, urban average
const RIDE_PAYMENT_METHODS = ['cash', 'cib', 'edahabia'];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Active offer timeouts — cleared when driver accepts/declines.
 * Map<rideId: string, TimeoutId>
 */
const offerTimeouts = new Map();

let io;

/** Emit to a user's isolated room */
function emit(userId, event, payload) {
    if (io) io.to(`user:${userId}`).emit(event, payload);
}

/** Emit to a specific room */
function emitToRoom(room, event, payload) {
    if (io) io.to(room).emit(event, payload);
}

/** Broadcast to all online drivers */
function broadcastToDrivers(event, payload) {
    if (io) io.to('drivers').emit(event, payload);
}

/** Conditional update: only succeeds from the expected state, so it runs once. */
async function transitionRide(db, { rideId, driverId, from, changes }) {
    if (!UUID_REGEX.test(rideId || '')) return null;
    const [ride] = await db('rides')
        .where({ id: rideId, driver_id: driverId, status: from })
        .update({ ...changes, updated_at: new Date() })
        .returning('*');
    return ride || null;
}

const invalidTransition = (userId) => emit(userId, 'app:error', {
    code: 'INVALID_RIDE_STATE',
    message: 'Cette action n\'est pas possible dans l\'état actuel de la course.',
});

/**
 * Other participant of a chat, or null if the user is not in it. Always read
 * from the DB (participants never change, so it is cached per connection).
 */
async function getChatPeer(socket, db, chatId) {
    if (!socket.data.chatPeers) socket.data.chatPeers = new Map();
    const cached = socket.data.chatPeers.get(chatId);
    if (cached) return cached;
    const chat = await new ChatModel(db).findForParticipant(chatId, socket.data.userId);
    if (!chat) return null;
    const peer = ChatModel.otherParticipant(chat, socket.data.userId);
    socket.data.chatPeers.set(chatId, peer);
    return peer;
}

function apiBaseUrl(socket) {
    if (process.env.BASE_URL) return process.env.BASE_URL;
    const { headers, secure } = socket.handshake;
    const proto = String(headers['x-forwarded-proto'] || (secure ? 'https' : 'http')).split(',')[0];
    return `${proto}://${headers.host}`;
}

// ── Matching Logic ─────────────────────────────────────────────────────────

async function matchNextDriver(rideId, rideData, triedDriverIds = [], attemptCount = 0, db) {
    // Cancelled by the passenger, or already taken, while we were waiting
    if (!(await db('rides').where({ id: rideId, status: 'searching' }).first('id'))) return;

    const radius = attemptCount === 0 ? SEARCH_RADIUS_KM : SEARCH_RADIUS_EXPAND;

    const nearbyDrivers = await LocationService.getNearbyDrivers(
        rideData.pickupLat,
        rideData.pickupLng,
        radius,
        20
    );

    let candidates = nearbyDrivers.filter(d => !triedDriverIds.includes(d.driverId));

    if (candidates.length === 0) {
        if (attemptCount < MAX_SEARCH_ATTEMPTS - 1) {
            console.log(`[Matching] No drivers within ${radius}km for ride ${rideId}. Expanding...`);
            setTimeout(() => {
                matchNextDriver(rideId, rideData, triedDriverIds, attemptCount + 1, db)
                    .catch((e) => logger.error('[Matching] search error', { error: e.message }));
            }, 5000);
            return;
        }

        console.log(`[Matching] No drivers found for ride ${rideId}. Cancelling.`);
        const cancelled = await db('rides').where({ id: rideId, status: 'searching' })
            .update({ status: 'cancelled', cancelled_by: 'system', updated_at: new Date() });
        if (cancelled) emit(rideData.passengerId, 'ride:no_drivers', { rideId });
        return;
    }

    // --- SCORED PROPRIETARY MATCHING LOGIC ---
    const driverIds = candidates.map(d => d.driverId);
    const users = await db('users').whereIn('id', driverIds).select('id', 'driver_score');
    const scoreMap = {};
    for (const u of users) {
        scoreMap[u.id] = parseFloat(u.driver_score) || 100.0;
    }

    candidates = candidates.map(d => {
        // Prevent infinity if distance is effectively 0
        const distKm = Math.max(d.distanceKm, 0.1); 
        const distanceScore = (1 / distKm) * 0.6;
        const driverScore = (scoreMap[d.driverId] / 100) * 0.4;
        d.finalScore = distanceScore + driverScore;
        return d;
    });

    candidates.sort((a, b) => b.finalScore - a.finalScore);
    // ------------------------------------------

    const driver = candidates[0];
    console.log(`[Matching] Offering ride ${rideId} to driver ${driver.driverId} (${driver.distanceKm}km away | Score: ${driver.finalScore.toFixed(3)})`);

    let passengerData;
    try {
        passengerData = await db('users').where({ id: rideData.passengerId }).first();
    } catch { passengerData = {}; }

    emit(driver.driverId, 'ride:offer', {
        rideId,
        passenger: {
            id: rideData.passengerId,
            firstName: passengerData?.first_name ?? 'Passager',
            lastName: passengerData?.last_name ?? '',
            avatarUrl: passengerData?.avatar_url ?? null,
            rating: parseFloat(passengerData?.rating_avg) || 5.0,
        },
        pickup: { lat: rideData.pickupLat, lng: rideData.pickupLng, address: rideData.pickupAddress },
        dropoff: { lat: rideData.dropoffLat, lng: rideData.dropoffLng, address: rideData.dropoffAddress },
        fareDa: rideData.finalFare / 100,
        surgeMultiplier: rideData.surgeMultiplier,
        distanceToPickupM: Math.round(driver.distanceKm * 1000),
        earnings: FareService.calculateEarnings(rideData.finalFare),
    });

    const timeout = setTimeout(async () => {
        console.log(`[Matching] Driver ${driver.driverId} did not respond to ride ${rideId}. Moving on.`);
        offerTimeouts.delete(rideId);
        emit(driver.driverId, 'ride:offer_expired', { rideId });
        await matchNextDriver(rideId, rideData, [...triedDriverIds, driver.driverId], attemptCount, db)
            .catch((e) => logger.error('[Matching] search error', { error: e.message }));
    }, OFFER_TIMEOUT_MS);
    timeout.unref?.();

    offerTimeouts.set(rideId, {
        timeout,
        currentDriverId: driver.driverId,
        vehicleId: driver.vehicleId,
        triedDriverIds,
        rideData,
    });
}

// ── Message Handler ────────────────────────────────────────────────────────

async function handleMessage(socket, userId, role, event, payload, db) {
    try {
        // --- GLOBAL FRAUD MIDDLEWARE (REDIS BACKED) ---
        const isSuspended = await redisClient.get(`fraud:suspended:${userId}`);
        if (isSuspended) {
            emit(userId, 'app:error', { code: 'ACCOUNT_SUSPENDED', message: 'ACCOUNT_SUSPENDED' });
            return;
        }

        // Only enforce cooldowns on actions that affect others
        if (['driver:location_update', 'ride:request', 'ride:accept'].includes(event)) {
            const isCooldown = await redisClient.get(`fraud:cooldown:${userId}`);
            if (isCooldown) {
                emit(userId, 'app:error', { code: 'ACCOUNT_COOLDOWN', message: 'Too many suspicious actions. Soft ban active.' });
                return;
            }
        }
        // ----------------------------------------------

        if (role === 'driver') {
            if (event === 'driver:go_online') {
                const { vehicleId, lat, lng } = payload;
                if (!vehicleId) {
                    emit(userId, 'app:error', { code: 'MISSING_VEHICLE', message: 'vehicleId required to go online.' });
                    return;
                }

                // Checked in the DB, not in the token: a suspended or unverified
                // driver must never be offered to passengers
                const user = await db('users').where({ id: userId }).first();
                const canDrive = user && user.role === 'driver' && user.is_active && !user.is_suspended
                    && !user.deleted_at && user.identity_status === 'verified';
                if (!canDrive) {
                    emit(userId, 'app:error', { code: 'DRIVER_NOT_VERIFIED', message: 'Votre compte conducteur doit être actif et vérifié pour passer en ligne.' });
                    return;
                }
                const vehicle = UUID_REGEX.test(vehicleId)
                    && await db('vehicles').where({ id: vehicleId, owner_id: userId }).whereNull('deleted_at').first();
                if (!vehicle) {
                    emit(userId, 'app:error', { code: 'VEHICLE_NOT_FOUND', message: 'Vehicle not found or not owned by you.' });
                    return;
                }
                if (!vehicle.is_verified || !vehicle.is_active) {
                    emit(userId, 'app:error', { code: 'VEHICLE_NOT_VERIFIED', message: 'Ce véhicule doit être vérifié et actif pour passer en ligne.' });
                    return;
                }

                socket.join('drivers'); // Add to drivers room

                if (isValidCoordinate(lat, lng)) {
                    await LocationService.setOnline({
                        driverId: userId, lat, lng,
                        vehicleId,
                        seats: vehicle.seats_available || 4,
                        rating: parseFloat(user.rating_avg) || 5.0,
                    });
                    
                    // Reconnection in the middle of a ride: keep the driver busy
                    const activeRide = await db('rides').where({ driver_id: userId })
                        .whereIn('status', ['matched', 'driver_arriving', 'in_progress']).first('id');
                    if (activeRide) {
                        await LocationService.setBusy(userId);
                        await redisClient.set(`rwb:driver:${userId}:active_ride`, activeRide.id, 'EX', 7200);
                    }

                    // Update activity tracker
                    await db('users').where({ id: userId }).update({ last_active_at: new Date() });
                    
                    console.log(`[WS] Driver ${userId} went online`);
                } else {
                    console.log(`[WS] Driver ${userId} went online (no GPS coords yet).`);
                }
            }

            else if (event === 'driver:go_offline') {
                socket.leave('drivers');
                await LocationService.setOffline(userId);
                console.log(`[WS] Driver ${userId} went offline`);
            }

            else if (event === 'driver:location_update') {
                const { lat, lng } = payload;
                if (!isValidCoordinate(lat, lng)) return;
                const heading = Number.isFinite(payload.heading) ? payload.heading : 0;

                // Fire-and-forget telemetry check (non-blocking)
                const fraudService = new FraudDetectionService(db);
                fraudService.checkDriverTelemetry(userId, lat, lng).catch(e => console.error('[FRAUD] Telemetry Error:', e));

                await LocationService.updateLocation(userId, lat, lng);

                const activeRideId = await redisClient.get(`rwb:driver:${userId}:active_ride`);
                if (activeRideId) {
                    const ride = await db('rides').where({ id: activeRideId }).first();
                    if (ride?.passenger_id) {
                        const dLat = (ride.dropoff_lat - lat) * 111000;
                        const dLng = (ride.dropoff_lng - lng) * 111000 * Math.cos(lat * Math.PI / 180);
                        const distM = Math.sqrt(dLat * dLat + dLng * dLng);
                        const etaSec = Math.round(distM / (30000 / 3600));
                        emit(ride.passenger_id, 'ride:driver_location', {
                            lat, lng,
                            heading,
                            etaSec,
                        });
                    }
                }

                // ── Scheduled-trip live tracking ──
                // Coords are cached at trip start; on cache miss (server
                // restarted mid-trip) rebuild lazily from the DB.
                try {
                    let activeTrip = null;
                    const raw = await redisClient.get(`rwb:driver:${userId}:active_trip`);
                    if (raw === 'none') {
                        // negative cache: no in_progress trip — skip the DB on every tick
                    } else if (raw) {
                        activeTrip = JSON.parse(raw);
                    } else {
                        const t = await db('trips').where({ driver_id: userId, status: 'in_progress' }).first();
                        if (!t) {
                            await redisClient.set(`rwb:driver:${userId}:active_trip`, 'none', 'EX', 60);
                        }
                        if (t) {
                            const aLat = (Number(t.to_latitude) - Number(t.from_latitude)) * 111000;
                            const aLng = (Number(t.to_longitude) - Number(t.from_longitude)) * 111000 * Math.cos((Number(t.from_latitude) || 0) * Math.PI / 180);
                            activeTrip = {
                                tripId: t.id,
                                fromLat: Number(t.from_latitude), fromLng: Number(t.from_longitude),
                                toLat: Number(t.to_latitude), toLng: Number(t.to_longitude),
                                totalDistM: Math.max(Math.sqrt(aLat * aLat + aLng * aLng), 1),
                            };
                            await redisClient.set(`rwb:driver:${userId}:active_trip`, JSON.stringify(activeTrip), 'EX', 43200);
                            const pids = await db('bookings')
                                .where({ trip_id: t.id, status: 'confirmed' })
                                .whereNotNull('checked_in_at')
                                .pluck('passenger_id');
                            if (pids.length > 0) {
                                await redisClient.sadd(`rwb:trip:${t.id}:passengers`, ...pids);
                                await redisClient.expire(`rwb:trip:${t.id}:passengers`, 43200);
                            }
                        }
                    }

                    if (activeTrip?.tripId && Number.isFinite(activeTrip.toLat)) {
                        const tLat = (activeTrip.toLat - lat) * 111000;
                        const tLng = (activeTrip.toLng - lng) * 111000 * Math.cos(lat * Math.PI / 180);
                        const remainingM = Math.sqrt(tLat * tLat + tLng * tLng);
                        const progress = Math.min(Math.max(1 - remainingM / activeTrip.totalDistM, 0), 1);
                        const etaSec = Math.round(remainingM / (60000 / 3600)); // intercity ~60 km/h

                        const locPayload = { lat, lng, heading, ts: Date.now(), etaSec, progress, remainingM: Math.round(remainingM) };
                        await redisClient.set(`rwb:trip:${activeTrip.tripId}:loc`, JSON.stringify(locPayload), 'EX', 300);

                        const passengerIds = await redisClient.smembers(`rwb:trip:${activeTrip.tripId}:passengers`);
                        for (const pid of passengerIds) {
                            emit(pid, 'trip:driver_location', { tripId: activeTrip.tripId, ...locPayload });
                        }
                    }
                } catch (tripTrackErr) {
                    console.error('[WS] trip tracking relay error:', tripTrackErr.message);
                }
            }

            else if (event === 'ride:accept') {
                const { rideId } = payload;
                const offerEntry = offerTimeouts.get(rideId);
                if (!offerEntry || offerEntry.currentDriverId !== userId) return;

                clearTimeout(offerEntry.timeout);
                offerTimeouts.delete(rideId);

                // The vehicle announced when going online, still verified and owned
                const vehicle = await db('vehicles')
                    .where({ owner_id: userId, is_verified: true, is_active: true })
                    .modify((query) => { if (offerEntry.vehicleId) query.where({ id: offerEntry.vehicleId }); })
                    .whereNull('deleted_at')
                    .first();
                if (!vehicle) {
                    emit(userId, 'app:error', { code: 'VEHICLE_NOT_VERIFIED', message: 'Aucun véhicule vérifié pour cette course.' });
                    await matchNextDriver(rideId, offerEntry.rideData, [...offerEntry.triedDriverIds, userId], 0, db);
                    return;
                }

                const [ride] = await db('rides')
                    .where({ id: rideId, status: 'searching' })
                    .update({ driver_id: userId, vehicle_id: vehicle.id, status: 'matched', updated_at: new Date() })
                    .returning('*');

                if (!ride) {
                    emit(userId, 'app:error', { code: 'RIDE_TAKEN', message: 'This ride is no longer available.' });
                    return;
                }
                
                // Track Acceptance Rate
                await db('users').where({ id: userId }).increment('accepted_rides', 1);

                await LocationService.setBusy(userId);
                await redisClient.set(`rwb:driver:${userId}:active_ride`, rideId, 'EX', 7200);

                const driverLoc = await LocationService.getDriverPosition(userId);
                const driver = await db('users').where({ id: userId }).first();

                emit(ride.passenger_id, 'ride:matched', {
                    rideId,
                    driver: {
                        id: userId,
                        firstName: driver.first_name,
                        lastName: driver.last_name,
                        avatarUrl: driver.avatar_url ?? null,
                        rating: parseFloat(driver.rating_avg) || 5.0,
                    },
                    vehicle: {
                        make: vehicle.make,
                        model: vehicle.model,
                        color: vehicle.color,
                        plateNumber: decryptPlate(vehicle),
                    },
                    driverLoc: driverLoc ? { lat: driverLoc.lat, lng: driverLoc.lng } : null,
                    fareDa: offerEntry.rideData.finalFare / 100,
                    etaSec: 0,
                });

                emit(userId, 'ride:confirmed', {
                    rideId,
                    passenger: { id: ride.passenger_id },
                    pickup: { lat: ride.pickup_lat, lng: ride.pickup_lng, address: ride.pickup_address },
                    dropoff: { lat: ride.dropoff_lat, lng: ride.dropoff_lng, address: ride.dropoff_address },
                });

                console.log(`[WS] Ride ${rideId} matched: driver=${userId}, passenger=${ride.passenger_id}`);
            }

            else if (event === 'ride:decline') {
                const { rideId } = payload;
                const offerEntry = offerTimeouts.get(rideId);
                if (!offerEntry || offerEntry.currentDriverId !== userId) return;

                clearTimeout(offerEntry.timeout);
                offerTimeouts.delete(rideId);

                await matchNextDriver(rideId, offerEntry.rideData, [...offerEntry.triedDriverIds, userId], 0, db);
            }

            else if (event === 'ride:arrived') {
                const { rideId } = payload;
                const ride = await transitionRide(db, {
                    rideId, driverId: userId, from: 'matched',
                    changes: { status: 'driver_arriving', driver_arrived_at: new Date() },
                });
                if (!ride) return invalidTransition(userId);
                emit(ride.passenger_id, 'ride:driver_arrived', { rideId, arrivedAt: ride.driver_arrived_at });
            }

            else if (event === 'ride:start') {
                const { rideId } = payload;
                const ride = await transitionRide(db, {
                    rideId, driverId: userId, from: 'driver_arriving',
                    changes: { status: 'in_progress', started_at: new Date() },
                });
                if (!ride) return invalidTransition(userId);
                emit(ride.passenger_id, 'ride:started', { rideId, startedAt: ride.started_at });
            }

            else if (event === 'ride:complete') {
                const { rideId, finalLat, finalLng } = payload;

                // Ride and earnings are written together, exactly once: the update is
                // conditional and earnings(ride_id) is unique
                const completedAt = new Date();
                const done = await db.transaction(async (trx) => {
                    const ride = await transitionRide(trx, {
                        rideId, driverId: userId, from: 'in_progress',
                        changes: {
                            status: 'completed',
                            completed_at: completedAt,
                            ...(isValidCoordinate(finalLat, finalLng) ? { dropoff_lat: finalLat, dropoff_lng: finalLng } : {}),
                        },
                    });
                    if (!ride) return null;

                    const { grossAmount, platformFee, netAmount } = FareService.calculateEarnings(ride.final_fare);
                    await trx('earnings').insert({
                        driver_id: userId,
                        ride_id: rideId,
                        gross_amount: grossAmount,
                        platform_fee: platformFee,
                        net_amount: netAmount,
                        earned_at: completedAt,
                    }).onConflict('ride_id').ignore();
                    await trx('users').where({ id: userId }).increment('completed_rides', 1);
                    return { ride, netAmount };
                });
                if (!done) return invalidTransition(userId);
                const { ride, netAmount } = done;

                const scoreService = new DriverScoreService(db);
                await scoreService.updateDriverScore(userId);

                await LocationService.setAvailable(userId);
                await redisClient.del(`rwb:driver:${userId}:active_ride`);

                const fareInfo = {
                    fareDa: ride.final_fare / 100,
                    durationSec: ride.duration_seconds,
                    distanceM: ride.distance_meters,
                };
                emit(ride.passenger_id, 'ride:completed', { rideId, ...fareInfo });
                emit(userId, 'ride:completed', { rideId, earningsDa: netAmount / 100, ...fareInfo });

                console.log(`[WS] Ride ${rideId} completed. Driver earnings: ${netAmount / 100} DA`);
            }

            else if (event === 'ride:cancel') {
                const { rideId, reason } = payload;

                const cancelReason = typeof reason === 'string' ? reason.slice(0, 500) : null;
                const [ride] = UUID_REGEX.test(rideId || '') ? await db('rides')
                    .where({ id: rideId, driver_id: userId })
                    .whereIn('status', ['matched', 'driver_arriving', 'in_progress'])
                    .update({
                        status: 'cancelled',
                        cancelled_by: 'driver',
                        cancel_reason: cancelReason || 'Annulé par le chauffeur.',
                        updated_at: new Date(),
                    })
                    .returning('*') : [];

                if (!ride) {
                    emit(userId, 'app:error', { code: 'RIDE_NOT_FOUND', message: 'Course introuvable ou déjà terminée.' });
                    return;
                }

                emit(ride.passenger_id, 'ride:cancelled', {
                    rideId, by: 'driver', reason: cancelReason || 'Le chauffeur a annulé la course.',
                });

                // Track completions and trigger score update
                await db('users').where({ id: userId }).increment('cancelled_rides', 1);
                const scoreService = new DriverScoreService(db);
                await scoreService.updateDriverScore(userId);

                await LocationService.setAvailable(userId);
                await redisClient.del(`rwb:driver:${userId}:active_ride`);

                console.log(`[WS] Ride ${rideId} cancelled by driver ${userId}`);
            }

            else if (event === 'driver:subscribe_requests') {
                const wilayaCode = Number(payload.wilayaCode);
                if (Number.isInteger(wilayaCode) && wilayaCode >= 1 && wilayaCode <= 69) {
                    socket.join(`requests:${wilayaCode}`);
                    console.log(`[WS] Driver ${userId} subscribed to requests:${wilayaCode}`);
                }
            }

            else if (event === 'driver:heatmap:get') {
                const zones = await HeatmapService.getHeatZones();
                emit(userId, 'heatmap:zones', zones);
            }
        } // End of driver block

        // ── PASSENGER EVENTS ────────────────────────────────────────────────
        else if (role === 'passenger') {
            if (event === 'ride:request') {
                const {
                    pickupLat, pickupLng,
                    dropoffLat, dropoffLng,
                    paymentMethod,
                } = payload;
                const address = (value, lat, lng) => (
                    typeof value === 'string' && value.trim() ? value.trim().slice(0, 300) : `${lat}, ${lng}`
                );
                const pickupAddress = address(payload.pickupAddress ?? payload.pickupAddr, pickupLat, pickupLng);
                const dropoffAddress = address(payload.dropoffAddress ?? payload.dropoffAddr, dropoffLat, dropoffLng);

                if (!isValidCoordinate(pickupLat, pickupLng) || !isValidCoordinate(dropoffLat, dropoffLng)) {
                    emit(userId, 'app:error', { code: 'MISSING_COORDS', message: 'Pickup and dropoff coordinates are required.' });
                    return;
                }

                const existingRide = await db('rides')
                    .where({ passenger_id: userId })
                    .whereIn('status', ['searching', 'matched', 'driver_arriving', 'in_progress'])
                    .first();
                    
                if (existingRide) {
                    emit(userId, 'app:error', {
                        code: 'RIDE_ALREADY_ACTIVE',
                        message: 'Vous avez déjà une course en cours.',
                    });
                    emit(userId, 'ride:searching', {
                        rideId: existingRide.id,
                        estimatedFareDa: existingRide.final_fare / 100,
                        surgeMultiplier: parseFloat(existingRide.surge_multiplier || 1),
                    });
                    return;
                }

                // Check Anti-Spam (Blocking)
                const fraudService = new FraudDetectionService(db);
                const spamStatus = await fraudService.checkPassengerSpam(userId);
                if (spamStatus.blocked) {
                    emit(userId, 'app:error', { code: 'SPAM_DETECTED', message: spamStatus.reason });
                    return;
                }

                // Add to Heatmap (Fire-and-forget)
                HeatmapService.recordRequest(userId, pickupLat, pickupLng)
                    .catch(e => console.error('[HEATMAP] Record Error:', e));

                // payload.distanceMeters / durationSeconds are ignored on purpose:
                // a client could otherwise choose its own fare
                const { distanceMeters, durationSeconds } = await computeRoute(pickupLng, pickupLat, dropoffLng, dropoffLat);

                const fareCalc = await FareService.calculateEstimate({ distanceMeters, lat: pickupLat, lon: pickupLng });

                const [ride] = await db('rides').insert({
                    passenger_id: userId,
                    status: 'searching',
                    pickup_lat: pickupLat,
                    pickup_lng: pickupLng,
                    pickup_address: pickupAddress,
                    dropoff_lat: dropoffLat,
                    dropoff_lng: dropoffLng,
                    dropoff_address: dropoffAddress,
                    distance_meters: distanceMeters,
                    duration_seconds: durationSeconds,
                    base_fare: fareCalc.baseFareCentimes,
                    surge_multiplier: fareCalc.surgeMultiplier,
                    final_fare: fareCalc.finalFareCentimes,
                    payment_method: RIDE_PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'cash',
                }).returning('*');

                emit(userId, 'ride:searching', {
                    rideId: ride.id,
                    estimatedFareDa: fareCalc.finalFareDA,
                    breakdown: fareCalc.breakdown,
                    surgeMultiplier: fareCalc.surgeMultiplier,
                });

                await matchNextDriver(ride.id, {
                    passengerId: userId,
                    pickupLat, pickupLng, pickupAddress,
                    dropoffLat, dropoffLng, dropoffAddress,
                    baseFare: fareCalc.baseFareCentimes,
                    surgeMultiplier: fareCalc.surgeMultiplier,
                    finalFare: fareCalc.finalFareCentimes,
                }, [], 0, db);
            }

            else if (event === 'ride:cancel') {
                const { rideId, reason } = payload;
                const offerEntry = offerTimeouts.get(rideId);
                if (offerEntry && offerEntry.rideData.passengerId === userId) {
                    clearTimeout(offerEntry.timeout);
                    offerTimeouts.delete(rideId);
                    emit(offerEntry.currentDriverId, 'ride:offer_cancelled', { rideId });
                }

                const cancelReason = typeof reason === 'string' ? reason.slice(0, 500) : null;
                const [ride] = UUID_REGEX.test(rideId || '') ? await db('rides')
                    .where({ id: rideId, passenger_id: userId })
                    .whereIn('status', ['searching', 'matched', 'driver_arriving', 'in_progress'])
                    .update({
                        status: 'cancelled',
                        cancelled_by: 'passenger',
                        cancel_reason: cancelReason,
                        updated_at: new Date(),
                    })
                    .returning('*') : [];

                if (ride?.driver_id) {
                    emit(ride.driver_id, 'ride:cancelled', { rideId, by: 'passenger', reason: cancelReason });
                    await LocationService.setAvailable(ride.driver_id);
                    await redisClient.del(`rwb:driver:${ride.driver_id}:active_ride`);
                }
            }
        } // End of passenger block

        // ── UNIVERSAL EVENTS (Both Driver & Passenger) ──────────────────────
        if (event === 'chat:send') {
            const { chatId, content, message, mediaUrl, tempId, type, metadata } = payload;
            const msgContent = content || message; // support both keys

            if (chatId && msgContent) {
                try {
                    // Persisted first: checks participation, type and media origin
                    const savedMsg = presentMessage(
                        await new ChatModel(db).sendMessage(chatId, userId, msgContent, type || 'text', mediaUrl || null, metadata),
                        apiBaseUrl(socket),
                    );
                    const receiverId = await getChatPeer(socket, db, chatId);

                    // 1. Relay the persisted message to the other participant
                    emit(receiverId, 'chat:receive', { ...savedMsg, metadata });

                    // 2. Acknowledge back to sender
                    emit(userId, 'chat:sent', { ...savedMsg, tempId, metadata });
                } catch (e) {
                    // Never relayed when it could not be stored: tell the sender instead
                    const isRule = e instanceof ChatModel.MessageError;
                    if (!isRule) logger.error('[Socket.io] chat:send error', { error: e.message, stack: e.stack });
                    emit(userId, 'chat:error', {
                        chatId, tempId,
                        code: isRule ? e.code : 'SEND_FAILED',
                        message: isRule ? e.message : 'Le message n\'a pas pu être envoyé.',
                    });
                }
            }
        }
        else if (event === 'chat:location:update') {
            const { chatId, lat, lng } = payload;
            if (isValidCoordinate(lat, lng)) {
                const peerId = await getChatPeer(socket, db, chatId);
                if (!peerId) return;
                await redisClient.set(`location:${userId}`, JSON.stringify({ lat, lng, ts: Date.now() }), 'EX', 1800);
                emit(peerId, 'chat:location:update', { senderId: userId, chatId, lat, lng });
            }
        }
        else if (event === 'chat:typing' || event === 'chat:stopTyping') {
            const peerId = await getChatPeer(socket, db, payload.chatId);
            if (peerId) emit(peerId, event, { chatId: payload.chatId, senderId: userId });
        }
        else if (event === 'heartbeat') {
            await redisClient.set(`user:online:${userId}`, '1', 'EX', 30);
        }

    } catch (err) {
        console.error(`[WS] handleMessage error for user=${userId} event=${event}:`, err);
        emit(userId, 'app:error', { code: 'SERVER_ERROR', message: 'Internal server error' });
    }
}

// ── Server Bootstrap ───────────────────────────────────────────────────────

let stopRevocationListener = null;

/**
 * @param {Object} [config]
 * @param {Object} [config.corsOptions] CORS policy of the REST API (config/cors.js)
 */
function initWebSocketServer(httpServer, db, { corsOptions = require('../config/cors').corsOptions } = {}) {
    let adapter;
    if (process.env.NODE_ENV !== 'test') {
        const pubClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
        const subClient = pubClient.duplicate();
        adapter = createAdapter(pubClient, subClient);
    }

    const options = {
        cors: { ...corsOptions, methods: ['GET', 'POST'] },
        maxHttpBufferSize: 256 * 1024, // text events only: media goes through HTTP uploads
    };

    if (adapter) {
        options.adapter = adapter;
    }

    io = new Server(httpServer, options);

    console.log('[Socket.io] Real-time server attached with Redis pub/sub adapter');

    // Same checks as REST: signature, revocation, account state, role from the DB.
    // The token is only accepted in the auth payload — query strings end up in logs.
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (typeof token !== 'string' || !token) return next(new Error('Authentication error'));

            const { user } = await resolveSession(token);
            if (!user) return next(new Error('Authentication error'));

            socket.data.userId = user.userId;
            socket.data.role = user.role;
            next();
        } catch (err) {
            logger.error('[Socket.io] authentication check failed', { error: err.message });
            next(new Error('Authentication error'));
        }
    });

    // Logout everywhere, suspension, password change: open sockets close too
    if (stopRevocationListener) stopRevocationListener();
    stopRevocationListener = onSessionsRevoked((revokedUserId) => {
        io.in(`user:${revokedUserId}`).disconnectSockets(true);
    });

    io.on('connection', async (socket) => {
        const { userId, role } = socket.data;
        console.log(`[Socket.io] Connected: userId=${userId} role=${role}`);

        // Join personal room for 1:1 notifications
        socket.join(`user:${userId}`);

        // Join specific room if requested (e.g. Chat)
        socket.on('join', async (data) => {
            try {
                if (data?.chatId && await getChatPeer(socket, db, data.chatId)) socket.join(`chat:${data.chatId}`);
            } catch (e) {
                logger.error('[Socket.io] join error', { error: e.message });
            }
        });

        // ── HEARTBEAT: refresh presence TTL every 10s ──────────────────────
        // Handled via client emitting 'heartbeat' event

        // Handle generic message schema wrapper for backwards compatibility
        socket.on('message', async (data) => {
            if (typeof data?.event !== 'string') return;
            await handleMessage(socket, userId, role, data.event, data.payload || {}, db);
        });

        // Or direct named events
        socket.onAny(async (eventName, payload) => {
            if (eventName !== 'message') {
                await handleMessage(socket, userId, role, eventName, payload || {}, db);
            }
        });

        socket.on('disconnect', async () => {
            console.log(`[Socket.io] Disconnected: userId=${userId} role=${role}`);
            
            // Update presence
            await redisClient.del(`user:online:${userId}`);
            await redisClient.set(`user:last_seen:${userId}`, Date.now());

            if (role === 'driver') {
                const disconnectTimer = setTimeout(async () => {
                    const room = io.sockets.adapter.rooms.get(`user:${userId}`);
                    if (!room || room.size === 0) {
                        try {
                            await LocationService.setOffline(userId);
                        } catch (e) { /* ignore */ }
                        await redisClient.del(`rwb:driver:${userId}:active_ride`);
                    }
                }, 30_000); // 30s grace period
                disconnectTimer.unref?.();
            }
        });

        // ── PRESENCE: mark online in Redis ─────────────────────────────────
        await redisClient.set(`user:online:${userId}`, '1', 'EX', 30);
        await redisClient.set(`user:last_seen:${userId}`, Date.now());

        // ── DELIVERED: bulk mark pending messages as delivered on connect ───
        try {
            const chatModel = new ChatModel(db);
            const delivered = await chatModel.bulkMarkDelivered(userId);
            // Notify each sender that their messages have been delivered
            const senderGroups = {};
            for (const msg of delivered) {
                if (!senderGroups[msg.sender_id]) senderGroups[msg.sender_id] = [];
                senderGroups[msg.sender_id].push(msg.id);
            }
            for (const [senderId, messageIds] of Object.entries(senderGroups)) {
                emit(senderId, 'chat:delivered', { messageIds });
            }
        } catch (e) {
            console.warn('[Socket.io] bulkMarkDelivered error:', e.message);
        }
    });

    return io;
}

module.exports = { initWebSocketServer, emit, emitToRoom, broadcastToDrivers };
