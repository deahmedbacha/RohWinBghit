'use strict';

const { io } = require('socket.io-client');
const { createWsTestServer, closeWsTestServer } = require('../helpers/createWsTestServer');
const { cleanDb, createTestUser } = require('../dbHelpers');

let serverCtx, db, url;
let driverConn, passengerConn;

beforeAll(async () => {
    serverCtx = await createWsTestServer();
    db = serverCtx.db;
    url = serverCtx.url;
}, 30000);

afterAll(async () => {
    if (driverConn) driverConn.disconnect();
    if (passengerConn) passengerConn.disconnect();
    await cleanDb(db);
    await closeWsTestServer(serverCtx);
    // Explicit token-blacklist disconnect if needed
    const tokenBlacklist = require('../../src/utils/token-blacklist');
    if (tokenBlacklist && tokenBlacklist.disconnect) {
        await tokenBlacklist.disconnect();
    }
});

describe('Websocket Realtime Flow', () => {

    it('Executes the exact socket interaction sequence', () => {
        return new Promise(async (resolveMain, rejectMain) => {
            try {
                // 1. Seed one driver and one passenger with valid JWTs
                const driverData = await createTestUser(db, { role: 'driver', email: 'driver_ws@test.com' });
                const passengerData = await createTestUser(db, { role: 'passenger', email: 'pass_ws@test.com' });
                const driverJWT = driverData.accessToken;
                const passengerJWT = passengerData.accessToken;

                // Seed a ride in progress to link them (otherwise matching.service limits event propagation)
                const [ride] = await db('rides').insert({
                    driver_id: driverData.user.id,
                    passenger_id: passengerData.user.id,
                    status: 'matched',
                    pickup_lat: 36.7,
                    pickup_lng: 3.0,
                    pickup_address: 'Point A',
                    dropoff_lat: 36.8,
                    dropoff_lng: 3.1,
                    dropoff_address: 'Point B',
                    distance_meters: 1000,
                    duration_seconds: 600,
                    base_fare: 500,
                    final_fare: 500,
                    payment_method: 'cash',
                    duration_seconds: 600,
                    base_fare: 500,
                    final_fare: 500,
                    created_at: new Date(),
                    updated_at: new Date()
                }).returning('*');
                
                const tripId = ride.id; // Prompt uses 'tripId'
                
                // Emulate matching.service.js' redis active ride dependency
                await serverCtx.redisMock.set(`rwb:driver:${driverData.user.id}:active_ride`, tripId);

                // 2. Connect two Socket.io clients
                driverConn = io(url, { auth: { token: driverJWT }, transports: ['websocket'], forceNew: true });
                passengerConn = io(url, { auth: { token: passengerJWT }, transports: ['websocket'], forceNew: true });

                // 3. Wait for both 'connect' events before proceeding 
                await Promise.all([
                    new Promise(r => driverConn.on('connect', r)),
                    new Promise(r => passengerConn.on('connect', r))
                ]);

                // 4. Passenger joins the trip room
                passengerConn.emit('join:trip', { tripId });

                // 5. Driver emits: driver:location_update { lat: 36.7, lng: 3.0, tripId }
                // Also emulate 'driver:go_online' to ensure they join drivers room if needed, though location_update might strictly be enough
                driverConn.emit('driver:location_update', { lat: 36.7, lng: 3.0, heading: 90, tripId });

                // 6. Assert passenger receives ride:driver_location within 2000ms
                await new Promise((resolve, reject) => {
                    const timer = setTimeout(() => reject(new Error('timeout waiting for ride:driver_location')), 2000);
                    passengerConn.once('ride:driver_location', (data) => {
                        clearTimeout(timer);
                        expect(data.lat).toBeCloseTo(36.7);
                        resolve();
                    });
                });

                // 7. Driver emits: ride:start { tripId } / ride:arrived { tripId } 
                // Using ride:arrived based on matching.service naming convention (rideId or tripId depending)
                driverConn.emit('ride:arrived', { rideId: tripId });

                // 8. Assert passenger receives ride:driver_arrived OR ride:started within 2000ms
                await new Promise((resolve, reject) => {
                    const timer = setTimeout(() => reject(new Error('timeout waiting for ride:driver_arrived')), 2000);
                    passengerConn.once('ride:driver_arrived', (data) => {
                        clearTimeout(timer);
                        expect(data.rideId).toBe(tripId);
                        resolve();
                    });
                    // Fallback in case ride:started is emitted instead
                    passengerConn.once('ride:started', (data) => {
                        clearTimeout(timer);
                        expect(data.rideId).toBe(tripId);
                        resolve();
                    });
                });

                resolveMain();
            } catch (err) {
                rejectMain(err);
            }
        });
    });

});
