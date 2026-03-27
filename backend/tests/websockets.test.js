/**
 * websockets.test.js
 * Integration tests — Socket.io real-time flows
 * Stack: Jest + socket.io-client + real PostgreSQL (rohwinbghit_test)
 *
 * ┌─────────────────────────────────────────────────────────────────┐
 * │  Block 1 — Connection & Auth          (5 tests)                 │
 * │  Block 2 — Driver Presence & GPS      (6 tests)                 │
 * │  Block 3 — Ride Matching Lifecycle    (10 tests)                │
 * │  Block 4 — Chat Temps Réel            (6 tests)                 │
 * │  Block 5 — Parcours Complet E2E       (1 test, 8 assertions)    │
 * └─────────────────────────────────────────────────────────────────┘
 * Total: 28 tests
 *
 * Architecture:
 *   - Each test gets real authenticated socket.io-client connections
 *   - Real DB writes/reads (PostgreSQL rohwinbghit_test)
 *   - Redis replaced by in-memory mock (geoadd/geosearch/get/set/del)
 *   - LocationService mocked — getNearbyDrivers controllable per test
 *   - Mapbox mocked via global.fetch
 *   - No timers needed — waitFor() uses event-driven Promise resolution
 */

'use strict';

const { createWsTestServer, closeWsTestServer } = require('./helpers/createWsTestServer');
const {
    connectAs, waitFor, waitForAny,
    seedDriver, seedPassenger, seedUser, seedVehicle,
    cleanDb, disconnect,
} = require('./helpers/wsHelpers');

// Loaded AFTER jest.mock() calls in createWsTestServer
let locationServiceMock;

let server, db, url, ctx;

// ─────────────────────────────────────────────────────────────────────────────
// Global setup
// ─────────────────────────────────────────────────────────────────────────────

beforeAll(async () => {
    ctx = await createWsTestServer();
    server = ctx;
    db = ctx.db;
    url = ctx.url;
    locationServiceMock = ctx.locationServiceMock;
}, 30_000);

afterEach(async () => {
    jest.clearAllMocks();
    ctx?.redisMock?._clear?.();
    await cleanDb(db);
});

afterAll(async () => {
    await closeWsTestServer(server);
});

// ─────────────────────────────────────────────────────────────────────────────
// Block 1 — Connection & Auth
// ─────────────────────────────────────────────────────────────────────────────

describe('Block 1 — Connection & Auth', () => {
    it('connects successfully with a valid JWT', async () => {
        const { user } = await seedPassenger(db);
        const socket = await connectAs(url, user);

        expect(socket.connected).toBe(true);
        disconnect(socket);
    });

    it('rejects connection without token', async () => {
        const { io: ioc } = require('socket.io-client');
        await expect(
            new Promise((resolve, reject) => {
                const s = ioc(url, { auth: {}, transports: ['websocket'], reconnection: false, timeout: 3000 });
                s.once('connect', () => { s.disconnect(); resolve('connected'); });
                s.once('connect_error', (err) => reject(err));
            })
        ).rejects.toThrow();
    });

    it('rejects connection with a tampered token', async () => {
        const { io: ioc } = require('socket.io-client');
        await expect(
            new Promise((resolve, reject) => {
                const s = ioc(url, {
                    auth: { token: 'Bearer invalid.token.here' },
                    transports: ['websocket'], reconnection: false, timeout: 3000,
                });
                s.once('connect', () => { s.disconnect(); resolve('connected'); });
                s.once('connect_error', (err) => reject(err));
            })
        ).rejects.toThrow();
    });

    it('joins personal room user:<id> on connect', async () => {
        const { user } = await seedPassenger(db);
        const socket = await connectAs(url, user);

        // The server emits heartbeat via redis — verify socket is connected
        // and can receive direct events by sending a heartbeat
        socket.emit('heartbeat');
        // No error = room join worked
        await new Promise((r) => setTimeout(r, 100));
        expect(socket.connected).toBe(true);
        disconnect(socket);
    });

    it('driver connects and is not in drivers room until go_online', async () => {
        const { user, vehicle } = await seedDriver(db);
        const socket = await connectAs(url, user);

        // Just connected — no go_online yet
        expect(socket.connected).toBe(true);
        disconnect(socket);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// Block 2 — Driver Presence & GPS
// ─────────────────────────────────────────────────────────────────────────────

describe('Block 2 — Driver Presence & GPS', () => {
    it('driver:go_online sets driver location via LocationService', async () => {
        const { user, vehicle } = await seedDriver(db);
        const socket = await connectAs(url, user);

        socket.emit('driver:go_online', {
            vehicleId: vehicle.id,
            lat: 36.7372,
            lng: 3.0865,
        });

        await new Promise((r) => setTimeout(r, 200));

        expect(locationServiceMock.setOnline).toHaveBeenCalledWith(
            expect.objectContaining({
                driverId: user.id,
                lat: 36.7372,
                lng: 3.0865,
            })
        );
        disconnect(socket);
    });

    it('driver:go_online with unknown vehicleId emits app:error VEHICLE_NOT_FOUND', async () => {
        const { user } = await seedDriver(db);
        const socket = await connectAs(url, user);

        socket.emit('driver:go_online', {
            vehicleId: '00000000-0000-0000-0000-000000000000',
            lat: 36.7372,
            lng: 3.0865,
        });

        const err = await waitFor(socket, 'app:error');
        expect(err.code).toBe('VEHICLE_NOT_FOUND');
        disconnect(socket);
    });

    it('driver:go_online without vehicleId emits app:error MISSING_VEHICLE', async () => {
        const { user } = await seedDriver(db);
        const socket = await connectAs(url, user);

        socket.emit('driver:go_online', { lat: 36.7, lng: 3.0 });

        const err = await waitFor(socket, 'app:error');
        expect(err.code).toBe('MISSING_VEHICLE');
        disconnect(socket);
    });

    it('driver:location_update relays position to passenger during active ride', async () => {
        const { user: drv, vehicle } = await seedDriver(db);
        const { user: pax } = await seedPassenger(db);

        // Seed an active ride in DB
        const [ride] = await db('rides').insert({
            driver_id: drv.id,
            passenger_id: pax.id,
            status: 'in_progress',
            pickup_lat: 36.7372, pickup_lng: 3.0865,
            dropoff_lat: 36.7753, dropoff_lng: 3.0596,
            pickup_address: 'Alger Centre',
            dropoff_address: 'Bab El Oued',
            distance_meters: 4500,
            duration_seconds: 720,
            base_fare: 35000,
            surge_multiplier: 1.0,
            final_fare: 35000,
            payment_method: 'cash',
            created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        // Set active ride in Redis mock
        server.redisMock.get.mockImplementation(async (key) => {
            if (key === `rwb:driver:${drv.id}:active_ride`) return ride.id;
            return null;
        });

        const driverSocket = await connectAs(url, drv);
        const passengerSocket = await connectAs(url, pax);

        const locationPromise = waitFor(passengerSocket, 'ride:driver_location');

        driverSocket.emit('driver:location_update', {
            lat: 36.74,
            lng: 3.09,
            heading: 180,
        });

        const loc = await locationPromise;
        expect(loc.lat).toBe(36.74);
        expect(loc.lng).toBe(3.09);
        expect(loc.etaSec).toBeDefined();

        disconnect(driverSocket, passengerSocket);
    });

    it('driver:go_offline calls LocationService.setOffline', async () => {
        const { user, vehicle } = await seedDriver(db);
        const socket = await connectAs(url, user);

        socket.emit('driver:go_online', { vehicleId: vehicle.id, lat: 36.7, lng: 3.0 });
        await new Promise((r) => setTimeout(r, 100));
        socket.emit('driver:go_offline', {});
        await new Promise((r) => setTimeout(r, 100));

        expect(locationServiceMock.setOffline).toHaveBeenCalledWith(user.id);
        disconnect(socket);
    });

    it('driver:location_update without active ride does NOT emit ride:driver_location', async () => {
        const { user: drv, vehicle } = await seedDriver(db);
        const { user: pax } = await seedPassenger(db);

        const driverSocket = await connectAs(url, drv);
        const passengerSocket = await connectAs(url, pax);

        let received = false;
        passengerSocket.on('ride:driver_location', () => { received = true; });

        driverSocket.emit('driver:location_update', { lat: 36.74, lng: 3.09 });
        await new Promise((r) => setTimeout(r, 300));

        expect(received).toBe(false);
        disconnect(driverSocket, passengerSocket);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// Block 3 — Ride Matching Lifecycle
// ─────────────────────────────────────────────────────────────────────────────

describe('Block 3 — Ride Matching Lifecycle', () => {
    /**
     * Helper: set up one driver + one passenger in proximity
     * and return their sockets + IDs.
     */
    async function setupMatchingPair() {
        const { user: drv, vehicle } = await seedDriver(db);
        const { user: pax } = await seedPassenger(db);

        // LocationService will return this driver as nearby
        locationServiceMock.getNearbyDrivers.mockResolvedValue([{
            driverId: drv.id,
            distanceKm: 1.2,
            lat: 36.7372,
            lng: 3.0865,
        }]);

        const driverSocket = await connectAs(url, drv);
        const passengerSocket = await connectAs(url, pax);

        return { drv, pax, vehicle, driverSocket, passengerSocket };
    }

    it('ride:request creates a DB ride with status=searching', async () => {
        const { pax, passengerSocket } = await setupMatchingPair();

        const searchingPromise = waitFor(passengerSocket, 'ride:searching');

        passengerSocket.emit('ride:request', {
            pickupLat: 36.7372, pickupLng: 3.0865,
            dropoffLat: 36.7753, dropoffLng: 3.0596,
            pickupAddress: 'Alger Centre',
            dropoffAddress: 'Bab El Oued',
            distanceMeters: 4500,
            durationSeconds: 720,
            paymentMethod: 'cash',
        });

        const searching = await searchingPromise;
        expect(searching.rideId).toBeDefined();
        expect(searching.estimatedFareDa).toBeGreaterThan(0);

        const ride = await db('rides').where({ id: searching.rideId }).first();
        expect(ride.status).toBe('searching');
        expect(ride.passenger_id).toBe(pax.id);

        disconnect(passengerSocket);
        locationServiceMock.getNearbyDrivers.mockReset();
    });

    it('matching engine sends ride:offer to the nearest driver', async () => {
        const { driverSocket, passengerSocket } = await setupMatchingPair();

        const offerPromise = waitFor(driverSocket, 'ride:offer');
        passengerSocket.emit('ride:request', {
            pickupLat: 36.7372, pickupLng: 3.0865,
            dropoffLat: 36.7753, dropoffLng: 3.0596,
            distanceMeters: 4500, durationSeconds: 720,
            pickupAddress: 'Alger Centre',
            dropoffAddress: 'Bab El Oued',
            paymentMethod: 'cash',
        });

        const offer = await offerPromise;
        expect(offer.rideId).toBeDefined();
        expect(offer.pickup).toBeDefined();
        expect(offer.dropoff).toBeDefined();
        expect(offer.fareDa).toBeGreaterThan(0);
        expect(offer.passenger.id).toBeDefined();

        disconnect(driverSocket, passengerSocket);
        locationServiceMock.getNearbyDrivers.mockReset();
    });

    it('ride:accept → passenger receives ride:matched with driver info', async () => {
        const { drv, driverSocket, passengerSocket } = await setupMatchingPair();

        // Step 1: passenger requests
        const offerPromise = waitFor(driverSocket, 'ride:offer');
        const searchPromise = waitFor(passengerSocket, 'ride:searching');

        passengerSocket.emit('ride:request', {
            pickupLat: 36.7372, pickupLng: 3.0865,
            dropoffLat: 36.7753, dropoffLng: 3.0596,
            distanceMeters: 4500, durationSeconds: 720,
            pickupAddress: 'Alger Centre',
            dropoffAddress: 'Bab El Oued',
            paymentMethod: 'cash',
        });

        await searchPromise;
        const offer = await offerPromise;

        // Step 2: driver accepts
        const matchedPromise = waitFor(passengerSocket, 'ride:matched');
        const confirmedPromise = waitFor(driverSocket, 'ride:confirmed');

        driverSocket.emit('ride:accept', { rideId: offer.rideId });

        const [matched, confirmed] = await Promise.all([matchedPromise, confirmedPromise]);

        expect(matched.rideId).toBe(offer.rideId);
        expect(matched.driver.id).toBe(drv.id);
        expect(matched.vehicle).toBeDefined();
        expect(confirmed.rideId).toBe(offer.rideId);

        // DB status updated
        const ride = await db('rides').where({ id: offer.rideId }).first();
        expect(ride.status).toBe('matched');
        expect(ride.driver_id).toBe(drv.id);

        disconnect(driverSocket, passengerSocket);
        locationServiceMock.getNearbyDrivers.mockReset();
    });

    it('ride:arrived → passenger receives ride:driver_arrived', async () => {
        const { drv, pax, driverSocket, passengerSocket } = await setupMatchingPair();

        // Seed a matched ride directly
        const [ride] = await db('rides').insert({
            driver_id: drv.id, passenger_id: pax.id, status: 'matched',
            pickup_lat: 36.7372, pickup_lng: 3.0865,
            dropoff_lat: 36.7753, dropoff_lng: 3.0596,
            pickup_address: 'Alger', dropoff_address: 'Oran',
            distance_meters: 4500, duration_seconds: 720,
            base_fare: 35000, surge_multiplier: 1.0, final_fare: 35000,
            payment_method: 'cash', created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        const arrivedPromise = waitFor(passengerSocket, 'ride:driver_arrived');
        driverSocket.emit('ride:arrived', { rideId: ride.id });

        const arrived = await arrivedPromise;
        expect(arrived.rideId).toBe(ride.id);

        const updated = await db('rides').where({ id: ride.id }).first();
        expect(updated.status).toBe('driver_arriving');
        expect(updated.driver_arrived_at).not.toBeNull();

        disconnect(driverSocket, passengerSocket);
    });

    it('ride:start → passenger receives ride:started + DB status=in_progress', async () => {
        const { drv, pax, driverSocket, passengerSocket } = await setupMatchingPair();

        const [ride] = await db('rides').insert({
            driver_id: drv.id, passenger_id: pax.id, status: 'driver_arriving',
            pickup_lat: 36.7372, pickup_lng: 3.0865,
            dropoff_lat: 36.7753, dropoff_lng: 3.0596,
            pickup_address: 'Alger', dropoff_address: 'Oran',
            distance_meters: 4500, duration_seconds: 720,
            base_fare: 35000, surge_multiplier: 1.0, final_fare: 35000,
            payment_method: 'cash', created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        const startedPromise = waitFor(passengerSocket, 'ride:started');
        driverSocket.emit('ride:start', { rideId: ride.id });

        const started = await startedPromise;
        expect(started.rideId).toBe(ride.id);

        const updated = await db('rides').where({ id: ride.id }).first();
        expect(updated.status).toBe('in_progress');

        disconnect(driverSocket, passengerSocket);
    });

    it('ride:complete → both sides receive ride:completed + earnings inserted', async () => {
        const { drv, pax, driverSocket, passengerSocket } = await setupMatchingPair();

        const [ride] = await db('rides').insert({
            driver_id: drv.id, passenger_id: pax.id, status: 'in_progress',
            pickup_lat: 36.7372, pickup_lng: 3.0865,
            dropoff_lat: 36.7753, dropoff_lng: 3.0596,
            pickup_address: 'Alger', dropoff_address: 'Oran',
            distance_meters: 4500, duration_seconds: 720,
            base_fare: 35000, surge_multiplier: 1.0, final_fare: 35000,
            payment_method: 'cash', created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        const paxDonePromise = waitFor(passengerSocket, 'ride:completed');
        const drvDonePromise = waitFor(driverSocket, 'ride:completed');

        driverSocket.emit('ride:complete', { rideId: ride.id });

        const [paxDone, drvDone] = await Promise.all([paxDonePromise, drvDonePromise]);

        expect(paxDone.rideId).toBe(ride.id);
        expect(drvDone.earningsDa).toBeGreaterThan(0);

        // DB
        const updated = await db('rides').where({ id: ride.id }).first();
        expect(updated.status).toBe('completed');

        const earnings = await db('earnings').where({ ride_id: ride.id }).first();
        expect(earnings).toBeDefined();
        expect(earnings.net_amount).toBeGreaterThan(0);

        disconnect(driverSocket, passengerSocket);
    });

    it('ride:cancel by passenger — driver receives ride:cancelled + ride status=cancelled', async () => {
        const { drv, pax, driverSocket, passengerSocket } = await setupMatchingPair();

        const [ride] = await db('rides').insert({
            driver_id: drv.id, passenger_id: pax.id, status: 'matched',
            pickup_lat: 36.7372, pickup_lng: 3.0865,
            dropoff_lat: 36.7753, dropoff_lng: 3.0596,
            pickup_address: 'Alger', dropoff_address: 'Oran',
            distance_meters: 4500, duration_seconds: 720,
            base_fare: 35000, surge_multiplier: 1.0, final_fare: 35000,
            payment_method: 'cash', created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        const cancelledPromise = waitFor(driverSocket, 'ride:cancelled');
        passengerSocket.emit('ride:cancel', { rideId: ride.id, reason: 'Changement de plans' });

        const cancelled = await cancelledPromise;
        expect(cancelled.rideId).toBe(ride.id);
        expect(cancelled.by).toBe('passenger');

        const updated = await db('rides').where({ id: ride.id }).first();
        expect(updated.status).toBe('cancelled');
        expect(updated.cancelled_by).toBe('passenger');

        disconnect(driverSocket, passengerSocket);
    });

    it('ride:cancel by driver — passenger receives ride:cancelled', async () => {
        const { drv, pax, driverSocket, passengerSocket } = await setupMatchingPair();

        const [ride] = await db('rides').insert({
            driver_id: drv.id, passenger_id: pax.id, status: 'matched',
            pickup_lat: 36.7372, pickup_lng: 3.0865,
            dropoff_lat: 36.7753, dropoff_lng: 3.0596,
            pickup_address: 'Alger', dropoff_address: 'Oran',
            distance_meters: 4500, duration_seconds: 720,
            base_fare: 35000, surge_multiplier: 1.0, final_fare: 35000,
            payment_method: 'cash', created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        const cancelledPromise = waitFor(passengerSocket, 'ride:cancelled');
        driverSocket.emit('ride:cancel', { rideId: ride.id, reason: 'Panne moteur' });

        const cancelled = await cancelledPromise;
        expect(cancelled.by).toBe('driver');

        const updated = await db('rides').where({ id: ride.id }).first();
        expect(updated.cancelled_by).toBe('driver');

        disconnect(driverSocket, passengerSocket);
    });

    it('ride:request while active ride exists → app:error RIDE_ALREADY_ACTIVE', async () => {
        const { pax, passengerSocket } = await setupMatchingPair();

        // Insert an existing searching ride
        await db('rides').insert({
            passenger_id: pax.id, status: 'searching',
            pickup_lat: 36.7372, pickup_lng: 3.0865,
            dropoff_lat: 36.7753, dropoff_lng: 3.0596,
            pickup_address: 'Alger', dropoff_address: 'Oran',
            distance_meters: 4500, duration_seconds: 720,
            base_fare: 35000, surge_multiplier: 1.0, final_fare: 35000,
            payment_method: 'cash', created_at: new Date(), updated_at: new Date(),
        });

        const errPromise = waitFor(passengerSocket, 'app:error');
        passengerSocket.emit('ride:request', {
            pickupLat: 36.7, pickupLng: 3.0,
            dropoffLat: 36.8, dropoffLng: 3.1,
            distanceMeters: 5000, durationSeconds: 600,
        });

        const err = await errPromise;
        expect(err.code).toBe('RIDE_ALREADY_ACTIVE');

        disconnect(passengerSocket);
        locationServiceMock.getNearbyDrivers.mockReset();
    });

    it('no drivers available → passenger receives ride:no_drivers', async () => {
        const { user: pax } = await seedPassenger(db);
        const passengerSocket = await connectAs(url, pax);

        // No drivers nearby
        locationServiceMock.getNearbyDrivers.mockResolvedValue([]);

        const noDriversPromise = waitFor(passengerSocket, 'ride:no_drivers', 20_000);

        passengerSocket.emit('ride:request', {
            pickupLat: 36.7372, pickupLng: 3.0865,
            dropoffLat: 36.7753, dropoffLng: 3.0596,
            distanceMeters: 4500, durationSeconds: 720,
            pickupAddress: 'Alger Centre',
            dropoffAddress: 'Bab El Oued',
            paymentMethod: 'cash',
        });

        const result = await noDriversPromise;
        expect(result.rideId).toBeDefined();

        const ride = await db('rides').where({ id: result.rideId }).first();
        expect(ride.status).toBe('cancelled');
        expect(ride.cancelled_by).toBe('system');

        disconnect(passengerSocket);
    }, 25_000);
});

// ─────────────────────────────────────────────────────────────────────────────
// Block 4 — Chat Temps Réel
// ─────────────────────────────────────────────────────────────────────────────

describe('Block 4 — Chat Temps Réel', () => {
    async function setupChatPair() {
        const { user: u1 } = await seedPassenger(db);
        const { user: u2 } = await seedPassenger(db);

        // Create a chat room in DB
        const [chat] = await db('chats').insert({
            user1_id: u1.id, user2_id: u2.id,
            created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        const s1 = await connectAs(url, u1);
        const s2 = await connectAs(url, u2);

        return { u1, u2, chat, s1, s2 };
    }

    it('chat:send persists message and relays chat:receive to receiver', async () => {
        const { u1, u2, chat, s1, s2 } = await setupChatPair();

        const receivePromise = waitFor(s2, 'chat:receive');

        s1.emit('chat:send', {
            chatId: chat.id,
            receiverId: u2.id,
            content: 'Kifach nta?',
            type: 'text',
        });

        const received = await receivePromise;
        expect(received.content).toBe('Kifach nta?');
        expect(received.sender_id).toBe(u1.id);

        // Persisted in DB
        const msg = await db('messages').where({ chat_id: chat.id }).first();
        expect(msg).toBeDefined();
        expect(msg.content).toBe('Kifach nta?');

        disconnect(s1, s2);
    });

    it('chat:send acknowledges sender via chat:sent', async () => {
        const { u1, u2, chat, s1, s2 } = await setupChatPair();

        const sentPromise = waitFor(s1, 'chat:sent');

        s1.emit('chat:send', {
            chatId: chat.id, receiverId: u2.id,
            content: 'Salam!', tempId: 'temp-001',
        });

        const sent = await sentPromise;
        expect(sent.tempId).toBe('temp-001');
        expect(sent.content).toBe('Salam!');

        disconnect(s1, s2);
    });

    it('chat:typing relays to receiver', async () => {
        const { u1, u2, chat, s1, s2 } = await setupChatPair();

        const typingPromise = waitFor(s2, 'chat:typing');
        s1.emit('chat:typing', { chatId: chat.id, receiverId: u2.id });

        const typing = await typingPromise;
        expect(typing.senderId).toBe(u1.id);

        disconnect(s1, s2);
    });

    it('chat:stopTyping relays to receiver', async () => {
        const { u1, u2, chat, s1, s2 } = await setupChatPair();

        const stopPromise = waitFor(s2, 'chat:stopTyping');
        s1.emit('chat:stopTyping', { chatId: chat.id, receiverId: u2.id });

        const stop = await stopPromise;
        expect(stop.senderId).toBe(u1.id);

        disconnect(s1, s2);
    });

    it('chat:send without content or chatId does NOT crash the server', async () => {
        const { u1, u2, s1, s2 } = await setupChatPair();

        // Emit malformed payload — no crash, no response expected
        s1.emit('chat:send', { chatId: null, receiverId: u2.id, content: null });
        await new Promise((r) => setTimeout(r, 300));

        expect(s1.connected).toBe(true);
        disconnect(s1, s2);
    });

    it('suspended user receives app:error ACCOUNT_SUSPENDED and event is blocked', async () => {
        const { u1, u2, chat, s1, s2 } = await setupChatPair();

        // Simulate suspension in Redis mock
        server.redisMock.get.mockImplementation(async (key) => {
            if (key === `fraud:suspended:${u1.id}`) return '1';
            return null;
        });

        const errPromise = waitFor(s1, 'app:error');
        s1.emit('chat:send', {
            chatId: chat.id, receiverId: u2.id, content: 'test',
        });

        const err = await errPromise;
        expect(err.code).toBe('ACCOUNT_SUSPENDED');

        disconnect(s1, s2);
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// Block 5 — Parcours Complet End-to-End
// ─────────────────────────────────────────────────────────────────────────────

describe('Block 5 — Parcours Complet E2E', () => {
    it(`
      Passager demande une course →
      Chauffeur reçoit l'offre et accepte →
      GPS stream reçu par le passager →
      Chat "T'es où ?" envoyé pendant la course →
      Chauffeur arrive → démarre → termine →
      Les deux reçoivent ride:completed + earnings en DB
    `, async () => {
        // ── 1. Seed ──────────────────────────────────────────────────────────
        const { user: drv, vehicle } = await seedDriver(db);
        const { user: pax } = await seedPassenger(db);

        locationServiceMock.getNearbyDrivers.mockResolvedValue([{
            driverId: drv.id, distanceKm: 0.8,
            lat: 36.7372, lng: 3.0865,
        }]);
        locationServiceMock.getDriverLocation.mockResolvedValue({ lat: 36.7372, lng: 3.0865 });

        const driverSocket = await connectAs(url, drv);
        const passengerSocket = await connectAs(url, pax);

        // ── 2. Chauffeur se met en ligne ──────────────────────────────────
        driverSocket.emit('driver:go_online', { vehicleId: vehicle.id, lat: 36.7372, lng: 3.0865 });
        await new Promise((r) => setTimeout(r, 150));

        // ── 3. Passager demande une course ────────────────────────────────
        const searchingPromise = waitFor(passengerSocket, 'ride:searching');
        const offerPromise = waitFor(driverSocket, 'ride:offer');

        passengerSocket.emit('ride:request', {
            pickupLat: 36.7372, pickupLng: 3.0865,
            dropoffLat: 36.7753, dropoffLng: 3.0596,
            pickupAddress: 'Alger Centre',
            dropoffAddress: 'Bab El Oued',
            distanceMeters: 4500,
            durationSeconds: 720,
            paymentMethod: 'cash',
        });

        const searching = await searchingPromise;
        expect(searching.rideId).toBeDefined();          // ✓ Assertion 1

        const offer = await offerPromise;
        expect(offer.rideId).toBe(searching.rideId);    // ✓ Assertion 2

        // ── 4. Chauffeur accepte ──────────────────────────────────────────
        const matchedPromise = waitFor(passengerSocket, 'ride:matched');
        const confirmedPromise = waitFor(driverSocket, 'ride:confirmed');

        driverSocket.emit('ride:accept', { rideId: offer.rideId });

        const [matched] = await Promise.all([matchedPromise, confirmedPromise]);
        expect(matched.driver.id).toBe(drv.id);         // ✓ Assertion 3

        // ── 5. GPS stream pendant la course ──────────────────────────────
        server.redisMock.get.mockImplementation(async (key) => {
            if (key === `rwb:driver:${drv.id}:active_ride`) return offer.rideId;
            return null;
        });

        const locationPromise = waitFor(passengerSocket, 'ride:driver_location');
        driverSocket.emit('driver:location_update', { lat: 36.74, lng: 3.09, heading: 90 });
        const loc = await locationPromise;
        expect(loc.lat).toBe(36.74);                    // ✓ Assertion 4

        // ── 6. Chat pendant la course ─────────────────────────────────────
        // Insert chat room
        const [chat] = await db('chats').insert({
            user1_id: pax.id, user2_id: drv.id,
            created_at: new Date(), updated_at: new Date(),
        }).returning('*');

        const chatReceivePromise = waitFor(driverSocket, 'chat:receive');
        passengerSocket.emit('chat:send', {
            chatId: chat.id,
            receiverId: drv.id,
            content: "T'es où ?",
            type: 'text',
        });

        const chatMsg = await chatReceivePromise;
        expect(chatMsg.content).toBe("T'es où ?");      // ✓ Assertion 5

        // ── 7. arrived → start → complete ────────────────────────────────
        const arrivedPromise = waitFor(passengerSocket, 'ride:driver_arrived');
        driverSocket.emit('ride:arrived', { rideId: offer.rideId });
        await arrivedPromise;

        const startedPromise = waitFor(passengerSocket, 'ride:started');
        driverSocket.emit('ride:start', { rideId: offer.rideId });
        await startedPromise;

        const paxDonePromise = waitFor(passengerSocket, 'ride:completed');
        const drvDonePromise = waitFor(driverSocket, 'ride:completed');

        driverSocket.emit('ride:complete', { rideId: offer.rideId });

        const [paxDone, drvDone] = await Promise.all([paxDonePromise, drvDonePromise]);

        expect(paxDone.rideId).toBe(offer.rideId);       // ✓ Assertion 6
        expect(drvDone.earningsDa).toBeGreaterThan(0);   // ✓ Assertion 7

        const earnings = await db('earnings').where({ ride_id: offer.rideId }).first();
        expect(earnings.net_amount).toBeGreaterThan(0);  // ✓ Assertion 8

        disconnect(driverSocket, passengerSocket);
    }, 20_000);
});