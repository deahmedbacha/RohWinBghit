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

// ── Mapbox Directions helper (mirrors rides.controller — shared logic) ───────
const MAPBOX_DIRECTIONS_URL = 'https://api.mapbox.com/directions/v5/mapbox/driving';
async function fetchMapboxRoute(pickupLng, pickupLat, dropoffLng, dropoffLat) {
    const token = process.env.MAPBOX_TOKEN;
    if (!token) throw new Error('MAPBOX_TOKEN not configured');
    const url = `${MAPBOX_DIRECTIONS_URL}/${pickupLng},${pickupLat};${dropoffLng},${dropoffLat}` +
        `?access_token=${token}&overview=false&annotations=duration,distance`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length)
        throw new Error('Mapbox route unavailable');
    return {
        distanceMeters: Math.round(data.routes[0].distance),
        durationSeconds: Math.round(data.routes[0].duration),
    };
}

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

    // Fetch passenger info for the offer card
    let passengerData;
    try {
        passengerData = await db('users').where({ id: rideData.passengerId }).first();
    } catch { passengerData = {}; }

    // Send offer to driver — field names match IncomingOffer TypeScript type exactly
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
        fareDa: rideData.finalFare / 100,    // ← mobile reads fareDa
        surgeMultiplier: rideData.surgeMultiplier,
        distanceToPickupM: Math.round(driver.distanceKm * 1000),  // ← mobile reads distanceToPickupM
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
                if (!vehicleId) {
                    emit(userId, 'error', { code: 'MISSING_VEHICLE', message: 'vehicleId required to go online.' });
                    return;
                }

                // Fetch driver meta from DB for rating snapshot
                const user = await db('users').where({ id: userId }).first();
                const vehicle = await db('vehicles').where({ id: vehicleId, owner_id: userId }).first();
                if (!vehicle) {
                    emit(userId, 'error', { code: 'VEHICLE_NOT_FOUND', message: 'Vehicle not found or not owned by you.' });
                    return;
                }

                // lat/lng optional — driver may go online before first GPS fix.
                // First driver:location_update will register them in the GEO pool.
                if (lat && lng) {
                    await LocationService.setOnline({
                        driverId: userId, lat, lng,
                        vehicleId,
                        seats: vehicle.seats_available || 4,
                        rating: parseFloat(user.rating_avg) || 5.0,
                    });
                    console.log(`[WS] Driver ${userId} went online at (${lat}, ${lng})`);
                } else {
                    console.log(`[WS] Driver ${userId} went online (no GPS coords yet).`);
                }
            }

            else if (event === 'driver:go_offline') {
                await LocationService.setOffline(userId);
                console.log(`[WS] Driver ${userId} went offline`);
            }

            else if (event === 'driver:location_update') {
                const { lat, lng, heading } = payload;
                if (!lat || !lng) return;

                await LocationService.updateLocation(userId, lat, lng);

                // Broadcast to passenger if on an active ride — include rough ETA
                const client = getClient(userId);
                if (client?.rideId) {
                    const ride = await db('rides').where({ id: client.rideId }).first();
                    if (ride?.passenger_id) {
                        // Rough ETA: distance from driver to dropoff / avg 30km/h city speed
                        const dLat = (ride.dropoff_lat - lat) * 111000;
                        const dLng = (ride.dropoff_lng - lng) * 111000 * Math.cos(lat * Math.PI / 180);
                        const distM = Math.sqrt(dLat * dLat + dLng * dLng);
                        const etaSec = Math.round(distM / (30000 / 3600));  // 30km/h in m/s
                        emit(ride.passenger_id, 'ride:driver_location', {
                            lat, lng,
                            heading: heading ?? 0,
                            etaSec,   // ← mobile reads etaSec for ETA display + auto-promote
                        });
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

                // Fetch current driver location for immediate display
                const driverLoc = await LocationService.getDriverLocation(userId);

                // Notify passenger — field names match DriverInfo TypeScript type exactly
                const driver = await db('users').where({ id: userId }).first();
                const vehicle = await db('vehicles').where({ id: ride.vehicle_id }).first();
                emit(ride.passenger_id, 'ride:matched', {
                    rideId,
                    driver: {
                        id: userId,
                        firstName: driver.first_name,
                        lastName: driver.last_name,
                        avatarUrl: driver.avatar_url ?? null,
                        rating: parseFloat(driver.rating_avg) || 5.0,
                    },
                    vehicle: vehicle ? {
                        make: vehicle.make,
                        model: vehicle.model,
                        color: vehicle.color,
                        plateNumber: vehicle.plate_number,  // ← mobile reads plateNumber
                    } : null,
                    driverLoc: driverLoc ? {
                        lat: driverLoc.lat,
                        lng: driverLoc.lng,
                    } : null,
                    fareDa: offerEntry.rideData.finalFare / 100,  // ← mobile reads fareDa
                    etaSec: 0,  // Will be refined by driver:location_update events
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

                // Notify both parties — field names match CompletedRide TypeScript type
                const fareInfo = {
                    fareDa: ride.final_fare / 100,  // ← mobile reads fareDa
                    durationSec: ride.duration_seconds,  // ← mobile reads durationSec
                    distanceM: ride.distance_meters,   // ← mobile reads distanceM
                };
                emit(ride.passenger_id, 'ride:completed', { rideId, ...fareInfo });
                emit(userId, 'ride:completed', { rideId, earningsDa: netAmount / 100, ...fareInfo });

                console.log(`[WS] Ride ${rideId} completed. Driver earnings: ${netAmount / 100} DA`);
            }

            // ── C1 FIX: Driver cancels an on-demand ride ─────────────────────
            else if (event === 'ride:cancel') {
                const { rideId, reason } = payload;

                const ride = await db('rides')
                    .where({ id: rideId, driver_id: userId })
                    .whereIn('status', ['matched', 'driver_arriving', 'in_progress'])
                    .first();

                if (!ride) {
                    emit(userId, 'error', { code: 'RIDE_NOT_FOUND', message: 'Course introuvable ou déjà terminée.' });
                    return;
                }

                await db('rides').where({ id: rideId }).update({
                    status: 'cancelled',
                    cancelled_by: 'driver',
                    cancel_reason: reason || 'Annulé par le chauffeur.',
                    updated_at: new Date(),
                });

                // Notify passenger
                emit(ride.passenger_id, 'ride:cancelled', {
                    rideId,
                    by: 'driver',
                    reason: reason || 'Le chauffeur a annulé la course.',
                });

                // Free driver
                await LocationService.setAvailable(userId);
                const driverClient = getClient(userId);
                if (driverClient) driverClient.rideId = null;

                // Stop location broadcast if active
                const interval = locationBroadcasts.get(rideId);
                if (interval) { clearInterval(interval); locationBroadcasts.delete(rideId); }

                console.log(`[WS] Ride ${rideId} cancelled by driver ${userId}`);
            }
        }

        // ── PASSENGER EVENTS ────────────────────────────────────────────────
        else if (role === 'passenger') {

            if (event === 'ride:request') {
                // Mobile sends pickupAddr/dropoffAddr — accept both spellings for robustness
                const {
                    pickupLat, pickupLng,
                    dropoffLat, dropoffLng,
                    paymentMethod,
                } = payload;
                const pickupAddress = payload.pickupAddress ?? payload.pickupAddr ?? null;
                const dropoffAddress = payload.dropoffAddress ?? payload.dropoffAddr ?? null;

                if (!pickupLat || !pickupLng || !dropoffLat || !dropoffLng) {
                    emit(userId, 'error', { code: 'MISSING_COORDS', message: 'Pickup and dropoff coordinates are required.' });
                    return;
                }

                // ── W2 FIX: Prevent double booking ───────────────────────────
                const existingRide = await db('rides')
                    .where({ passenger_id: userId })
                    .whereIn('status', ['searching', 'matched', 'driver_arriving', 'in_progress'])
                    .first();
                if (existingRide) {
                    emit(userId, 'error', {
                        code: 'RIDE_ALREADY_ACTIVE',
                        message: 'Vous avez déjà une course en cours.',
                    });
                    // Re-emit the active ride's search event so mobile can sync
                    emit(userId, 'ride:searching', {
                        rideId: existingRide.id,
                        estimatedFareDa: existingRide.final_fare / 100,
                        surgeMultiplier: parseFloat(existingRide.surge_multiplier || 1),
                    });
                    return;
                }

                // Get route from Mapbox (mobile may not send distanceMeters/durationSeconds)
                let distanceMeters = payload.distanceMeters;
                let durationSeconds = payload.durationSeconds;
                if (!distanceMeters || !durationSeconds) {
                    try {
                        const route = await fetchMapboxRoute(pickupLng, pickupLat, dropoffLng, dropoffLat);
                        distanceMeters = route.distanceMeters;
                        durationSeconds = route.durationSeconds;
                    } catch (routeErr) {
                        console.error('[Matching] Mapbox route error:', routeErr.message);
                        emit(userId, 'error', { code: 'ROUTE_UNAVAILABLE', message: 'Route service unavailable. Please try again.' });
                        return;
                    }
                }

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

                // Tell passenger we're searching — estimatedFareDa matches mobile field
                emit(userId, 'ride:searching', {
                    rideId: ride.id,
                    estimatedFareDa: fareCalc.finalFareDA,  // ← mobile reads estimatedFareDa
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

/** Broadcast an event to all connected drivers */
function broadcastToDrivers(event, payload) {
    clients.forEach((client, userId) => {
        if (client.role === 'driver') {
            send(client.ws, event, payload);
        }
    });
}

module.exports = { initWebSocketServer, clients, emit, broadcastToDrivers };
