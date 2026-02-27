/**
 * WebSocket Matching Service
 *
 * Handles all real-time communication for on-demand ride matching:
 *   - Driver online/offline & location streaming
 *   - Passenger ride requests → nearest driver matching
 *   - Offer → Accept/Decline lifecycle
 *   - Ride status updates (arrived, started, completed)
 *
 * Architecture:
 *   - Uses 'ws' (native WebSocket library — no socket.io overhead)
 *   - Stateful: in-memory Map tracks connected clients by userId
 *   - Redis: GEO pool for driver positions, ride state storage
 *   - PostgreSQL: persists final ride records and earnings
 *
 * Event protocol: JSON { event: string, payload: Object }
 */

'use strict';

const WebSocket = require('ws');
const JWTUtil = require('../utils/jwt.util');
const LocationService = require('./location.service');
const FareService = require('./fare.service');
const SurgeService = require('./surge.service');
const redis = require('../config/redis');

// ── Constants ──────────────────────────────────────────────────────────────
const OFFER_TIMEOUT_MS = 30_000;  // 30s for driver to accept/decline
const SEARCH_RADIUS_KM = 10;      // Initial search radius
const SEARCH_RADIUS_EXPAND = 15;      // Expand to if no drivers at 10km
const MAX_SEARCH_ATTEMPTS = 3;       // Retry cycles before giving up
const LOCATION_BROADCAST_MS = 2_000;   // Stream driver location every 2s
const HEARTBEAT_INTERVAL_MS = 15_000;  // Ping/pong interval

/**
 * In-memory registry of connected clients.
 * Map<userId: string, { ws: WebSocket, role: string, rideId?: string }>
 */
const clients = new Map();

/**
 * Active offer timeouts — cleared when driver accepts/declines.
 * Map<rideId: string, TimeoutId>
 */
const offerTimeouts = new Map();

/**
 * Active location broadcast intervals.
 * Map<rideId: string, IntervalId>
 */
const locationBroadcasts = new Map();

// ── Helpers ────────────────────────────────────────────────────────────────

/** Send a structured JSON message to a client (safe — checks ws.readyState) */
function send(ws, event, payload = {}) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ event, payload }));
    }
}

/** Resolve the WebSocket for a user by ID */
function getClient(userId) {
    return clients.get(userId);
}

/** Emit to a user by ID (if connected) */
function emit(userId, event, payload) {
    const client = getClient(userId);
    if (client) send(client.ws, event, payload);
}

// ── Matching Logic ─────────────────────────────────────────────────────────

/**
 * Core matching loop. Tries drivers in order of proximity.
 * Each driver gets OFFER_TIMEOUT_MS to accept. If declined or timed out,
 * the next driver is tried. After exhausting all drivers, the radius is
 * expanded. After MAX_SEARCH_ATTEMPTS, the ride is cancelled.
 *
 * @param {string} rideId
 * @param {Object} rideData  - { passengerId, pickupLat, pickupLng, dropoffLat, dropoffLng, baseFare, surgeMultiplier, finalFare }
 * @param {string[]} triedDriverIds - already-tried driver IDs to skip
 * @param {number} attemptCount - number of radius expansion cycles
 * @param {Object} db - Knex instance
 */
async function matchNextDriver(rideId, rideData, triedDriverIds = [], attemptCount = 0, db) {
    const radius = attemptCount === 0 ? SEARCH_RADIUS_KM : SEARCH_RADIUS_EXPAND;

    const nearbyDrivers = await LocationService.getNearbyDrivers(
        rideData.pickupLat,
        rideData.pickupLng,
        radius,
        20  // get top 20 to skip tried ones
    );

    // Filter out already-tried drivers
    const candidates = nearbyDrivers.filter(d => !triedDriverIds.includes(d.driverId));

    if (candidates.length === 0) {
        if (attemptCount < MAX_SEARCH_ATTEMPTS - 1) {
            // Expand radius and retry after 5s
            console.log(`[Matching] No drivers within ${radius}km for ride ${rideId}. Expanding...`);
            setTimeout(() => matchNextDriver(rideId, rideData, triedDriverIds, attemptCount + 1, db), 5000);
            return;
        }

        // All options exhausted — cancel ride
        console.log(`[Matching] No drivers found for ride ${rideId}. Cancelling.`);
        await db('rides').where({ id: rideId }).update({ status: 'cancelled', cancelled_by: 'system' });
        emit(rideData.passengerId, 'ride:no_drivers', { rideId });
        return;
    }

    const driver = candidates[0];
    console.log(`[Matching] Offering ride ${rideId} to driver ${driver.driverId} (${driver.distanceKm}km away)`);

    // Send offer to driver
    emit(driver.driverId, 'ride:offer', {
        rideId,
        passenger: { id: rideData.passengerId },  // Expand from DB if needed
        pickup: { lat: rideData.pickupLat, lng: rideData.pickupLng, address: rideData.pickupAddress },
        dropoff: { lat: rideData.dropoffLat, lng: rideData.dropoffLng, address: rideData.dropoffAddress },
        fare: rideData.finalFare / 100,    // DA
        fareFormatted: FareService.formatDA(rideData.finalFare),
        surgeMultiplier: rideData.surgeMultiplier,
        distanceToPickupKm: driver.distanceKm,
        earnings: FareService.calculateEarnings(rideData.finalFare),
    });

    // Set offer expiry — if driver doesn't respond, try the next one
    const timeout = setTimeout(async () => {
        console.log(`[Matching] Driver ${driver.driverId} did not respond to ride ${rideId}. Moving on.`);
        offerTimeouts.delete(rideId);
        emit(driver.driverId, 'ride:offer_expired', { rideId });
        await matchNextDriver(rideId, rideData, [...triedDriverIds, driver.driverId], attemptCount, db);
    }, OFFER_TIMEOUT_MS);

    offerTimeouts.set(rideId, { timeout, currentDriverId: driver.driverId, rideData });
}

// ── Message Handler ────────────────────────────────────────────────────────

/**
 * Process an incoming event from an authenticated WebSocket client.
 *
 * @param {string} userId
 * @param {string} role
 * @param {string} event
 * @param {Object} payload
 * @param {Object} db  - Knex instance
 */
async function handleMessage(userId, role, event, payload, db) {
    try {
        // ── DRIVER EVENTS ───────────────────────────────────────────────────
        if (role === 'driver') {

            if (event === 'driver:go_online') {
                const { vehicleId, lat, lng } = payload;
                if (!vehicleId || !lat || !lng) return;

                // Fetch driver meta from DB for rating snapshot
                const user = await db('users').where({ id: userId }).first();
                const vehicle = await db('vehicles').where({ id: vehicleId, owner_id: userId }).first();
                if (!vehicle) return;

                await LocationService.setOnline({
                    driverId: userId, lat, lng,
                    vehicleId,
                    seats: vehicle.seats_available || 4,
                    rating: parseFloat(user.rating_avg) || 5.0,
                });
                console.log(`[WS] Driver ${userId} went online at (${lat}, ${lng})`);
            }

            else if (event === 'driver:go_offline') {
                await LocationService.setOffline(userId);
                console.log(`[WS] Driver ${userId} went offline`);
            }

            else if (event === 'driver:location_update') {
                const { lat, lng } = payload;
                if (!lat || !lng) return;

                await LocationService.updateLocation(userId, lat, lng);

                // Broadcast to passenger if on an active ride
                const client = getClient(userId);
                if (client?.rideId) {
                    const ride = await db('rides').where({ id: client.rideId }).first();
                    if (ride?.passenger_id) {
                        emit(ride.passenger_id, 'ride:driver_location', { lat, lng, heading: payload.heading });
                    }
                }
            }

            else if (event === 'ride:accept') {
                const { rideId } = payload;
                const offerEntry = offerTimeouts.get(rideId);
                if (!offerEntry || offerEntry.currentDriverId !== userId) return;

                // Cancel the offer timeout
                clearTimeout(offerEntry.timeout);
                offerTimeouts.delete(rideId);

                // Update ride in DB
                const ride = await db('rides')
                    .where({ id: rideId, status: 'searching' })
                    .update({ driver_id: userId, status: 'matched', updated_at: new Date() })
                    .returning('*')
                    .then(rows => rows[0]);

                if (!ride) {
                    emit(userId, 'error', { code: 'RIDE_TAKEN', message: 'This ride is no longer available.' });
                    return;
                }

                // Mark driver busy in Redis
                await LocationService.setBusy(userId);

                // Track rideId on driver's client
                const driverClient = getClient(userId);
                if (driverClient) driverClient.rideId = rideId;

                // Notify passenger
                const driver = await db('users').where({ id: userId }).first();
                const vehicle = await db('vehicles').where({ id: ride.vehicle_id }).first();
                emit(ride.passenger_id, 'ride:matched', {
                    rideId,
                    driver: { id: userId, firstName: driver.first_name, lastName: driver.last_name, rating: driver.rating_avg, phone: driver.phone },
                    vehicle: vehicle ? { make: vehicle.make, model: vehicle.model, color: vehicle.color, plate: vehicle.license_plate_encrypted } : null,
                    fare: offerEntry.rideData.finalFare / 100,
                    fareFormatted: FareService.formatDA(offerEntry.rideData.finalFare),
                });

                // Notify driver with full pickup details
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

                // Try next driver
                await matchNextDriver(
                    rideId,
                    offerEntry.rideData,
                    [userId],  // Add current driver to tried list
                    0,
                    db
                );
            }

            else if (event === 'ride:arrived') {
                const { rideId } = payload;
                await db('rides').where({ id: rideId, driver_id: userId })
                    .update({ status: 'driver_arriving', driver_arrived_at: new Date(), updated_at: new Date() });

                const ride = await db('rides').where({ id: rideId }).first();
                if (ride) emit(ride.passenger_id, 'ride:driver_arrived', { rideId, arrivedAt: new Date() });
            }

            else if (event === 'ride:start') {
                const { rideId } = payload;
                await db('rides').where({ id: rideId, driver_id: userId })
                    .update({ status: 'in_progress', started_at: new Date(), updated_at: new Date() });

                const ride = await db('rides').where({ id: rideId }).first();
                if (ride) emit(ride.passenger_id, 'ride:started', { rideId, startedAt: new Date() });
            }

            else if (event === 'ride:complete') {
                const { rideId, finalLat, finalLng } = payload;

                const ride = await db('rides').where({ id: rideId, driver_id: userId, status: 'in_progress' }).first();
                if (!ride) return;

                const completedAt = new Date();
                await db('rides').where({ id: rideId }).update({
                    status: 'completed',
                    completed_at: completedAt,
                    dropoff_lat: finalLat || ride.dropoff_lat,
                    dropoff_lng: finalLng || ride.dropoff_lng,
                    updated_at: completedAt,
                });

                // Record earnings
                const { grossAmount, platformFee, netAmount } = FareService.calculateEarnings(ride.final_fare);
                await db('earnings').insert({
                    driver_id: userId,
                    ride_id: rideId,
                    gross_amount: grossAmount,
                    platform_fee: platformFee,
                    net_amount: netAmount,
                    earned_at: completedAt,
                });

                // Free driver
                await LocationService.setAvailable(userId);
                const driverClient = getClient(userId);
                if (driverClient) driverClient.rideId = null;

                // Stop location broadcast
                const interval = locationBroadcasts.get(rideId);
                if (interval) { clearInterval(interval); locationBroadcasts.delete(rideId); }

                // Notify both parties
                const fareInfo = { fare: ride.final_fare / 100, fareFormatted: FareService.formatDA(ride.final_fare), duration: ride.duration_seconds, distance: ride.distance_meters };
                emit(ride.passenger_id, 'ride:completed', { rideId, ...fareInfo });
                emit(userId, 'ride:completed', { rideId, earnings: netAmount / 100, ...fareInfo });

                console.log(`[WS] Ride ${rideId} completed. Driver earnings: ${netAmount / 100} DA`);
            }
        }

        // ── PASSENGER EVENTS ────────────────────────────────────────────────
        else if (role === 'passenger') {

            if (event === 'ride:request') {
                const { pickupLat, pickupLng, pickupAddress, dropoffLat, dropoffLng, dropoffAddress, distanceMeters, durationSeconds, paymentMethod } = payload;

                // Get surge multiplier for this zone
                const surgeMultiplier = await SurgeService.getMultiplier(db);

                // Calculate fare
                const fareCalc = FareService.calculateEstimate({ distanceMeters, durationSeconds, surgeMultiplier });

                // Persist ride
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
                    payment_method: paymentMethod || 'cash',
                }).returning('*');

                // Tell passenger we're searching
                emit(userId, 'ride:searching', {
                    rideId: ride.id,
                    fare: fareCalc.finalFareDA,
                    fareFormatted: FareService.formatDA(fareCalc.finalFareCentimes),
                    breakdown: fareCalc.breakdown,
                    surgeMultiplier: fareCalc.surgeMultiplier,
                });

                // Start matching
                await matchNextDriver(ride.id, {
                    passengerId: userId,
                    pickupLat,
                    pickupLng,
                    pickupAddress,
                    dropoffLat,
                    dropoffLng,
                    dropoffAddress,
                    baseFare: fareCalc.baseFareCentimes,
                    surgeMultiplier: fareCalc.surgeMultiplier,
                    finalFare: fareCalc.finalFareCentimes,
                }, [], 0, db);
            }

            else if (event === 'ride:cancel') {
                const { rideId, reason } = payload;

                // Cancel any pending offer
                const offerEntry = offerTimeouts.get(rideId);
                if (offerEntry) {
                    clearTimeout(offerEntry.timeout);
                    offerTimeouts.delete(rideId);
                    emit(offerEntry.currentDriverId, 'ride:offer_cancelled', { rideId });
                }

                await db('rides').where({ id: rideId, passenger_id: userId }).update({
                    status: 'cancelled',
                    cancelled_by: 'passenger',
                    cancel_reason: reason || null,
                    updated_at: new Date(),
                });

                // If driver was matched, notify them + free them
                const ride = await db('rides').where({ id: rideId }).first();
                if (ride?.driver_id) {
                    emit(ride.driver_id, 'ride:cancelled', { rideId, by: 'passenger', reason });
                    await LocationService.setAvailable(ride.driver_id);
                }
            }
        }

        // ── UNIVERSAL EVENTS ────────────────────────────────────────────────
        else if (event === 'ping') {
            const client = getClient(userId);
            if (client) send(client.ws, 'pong', { ts: Date.now() });
        }

    } catch (err) {
        console.error(`[WS] handleMessage error for user=${userId} event=${event}:`, err);
        const client = getClient(userId);
        if (client) send(client.ws, 'error', { code: 'SERVER_ERROR', message: 'Internal server error' });
    }
}

// ── Server Bootstrap ───────────────────────────────────────────────────────

/**
 * Attach the WebSocket server to an existing HTTP server.
 *
 * @param {http.Server} httpServer
 * @param {Knex} db  - Knex instance
 */
function initWebSocketServer(httpServer, db) {
    const wss = new WebSocket.Server({ server: httpServer, path: '/ws' });

    console.log('[WS] WebSocket server attached at /ws');

    wss.on('connection', async (ws, req) => {
        // ── Authentication ───────────────────────────────────────────────
        let userId, role;
        try {
            const url = new URL(req.url, 'http://localhost');
            const token = url.searchParams.get('token') ||
                (req.headers.authorization || '').replace('Bearer ', '');

            if (!token) throw new Error('No token');
            const decoded = JWTUtil.verifyAccessToken(token);
            userId = decoded.userId;
            role = decoded.role;
        } catch {
            ws.close(4001, 'Unauthorized');
            return;
        }

        console.log(`[WS] Connected: userId=${userId} role=${role}`);
        clients.set(userId, { ws, role, rideId: null });

        // ── Heartbeat (ping/pong) ────────────────────────────────────────
        ws.isAlive = true;
        ws.on('pong', () => { ws.isAlive = true; });

        // ── Message Routing ──────────────────────────────────────────────
        ws.on('message', async (raw) => {
            try {
                const { event, payload } = JSON.parse(raw.toString());
                await handleMessage(userId, role, event, payload || {}, db);
            } catch (err) {
                console.error('[WS] Message parse error:', err.message);
                send(ws, 'error', { code: 'INVALID_MESSAGE', message: 'Invalid JSON' });
            }
        });

        // ── Disconnect Cleanup ───────────────────────────────────────────
        ws.on('close', async () => {
            console.log(`[WS] Disconnected: userId=${userId} role=${role}`);
            clients.delete(userId);

            if (role === 'driver') {
                // Grace period: wait 30s then mark offline
                // (Redis TTL on status key handles this automatically if no reconnect)
                setTimeout(async () => {
                    const client = getClient(userId);
                    if (!client) {
                        await LocationService.setOffline(userId);
                    }
                }, 30_000);
            }
        });

        ws.on('error', (err) => {
            console.error(`[WS] Socket error for userId=${userId}:`, err.message);
        });
    });

    // ── Global Heartbeat Pump ────────────────────────────────────────────
    // Detects zombie connections (client crashed without sending close frame)
    const heartbeatInterval = setInterval(() => {
        wss.clients.forEach((ws) => {
            if (!ws.isAlive) {
                ws.terminate();
                return;
            }
            ws.isAlive = false;
            ws.ping();
        });
    }, HEARTBEAT_INTERVAL_MS);

    wss.on('close', () => clearInterval(heartbeatInterval));

    return wss;
}

module.exports = { initWebSocketServer, clients, emit };
