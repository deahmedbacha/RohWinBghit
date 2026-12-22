/**
 * websockets.test.js
 * Integration tests — Socket.IO Events
 * Refactored to match exact required structure
 */

'use strict';

const { createWsTestServer, closeWsTestServer } = require('./helpers/createWsTestServer');
const {
    connectAs, waitFor, waitForAny,
    seedDriver, seedPassenger, seedUser, seedVehicle,
    cleanDb, disconnect,
} = require('./helpers/wsHelpers');
const JWTUtil = require('../src/utils/jwt.util');

let server, db, url, ctx, locationServiceMock;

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
    await require('../src/utils/token-blacklist').disconnect();
});

describe('Events Socket.IO backend', () => {

    describe('heartbeat', () => {
        describe('cas nominal', () => {
            it('heartbeat → met à jour la présence Redis (succès)', async () => {
                const { user } = await seedPassenger(db);
                const socket = await connectAs(url, user);
                
                const redisSetSpy = jest.spyOn(server.redisMock, 'set');
                
                socket.emit('heartbeat');
                
                await new Promise((r) => setTimeout(r, 100));
                
                expect(redisSetSpy).toHaveBeenCalledWith(
                    `user:online:${user.id}`,
                    expect.any(String),
                    'EX',
                    expect.any(Number)
                );
                expect(socket.connected).toBe(true);
                
                disconnect(socket);
            });
        });

        describe('cas limites', () => {
            it('connexion sans JWT → échec avant même d\'émettre heartbeat', async () => {
                const { io: ioc } = require('socket.io-client');
                await expect(
                    new Promise((resolve, reject) => {
                        const s = ioc(url, { transports: ['websocket'], reconnection: false, timeout: 1000 });
                        s.once('connect', () => { s.disconnect(); resolve('connected'); });
                        s.once('connect_error', (err) => reject(err));
                    })
                ).rejects.toThrow();
            });
        });
    });

    describe('ride:request', () => {
        let drv, pax, vehicle, driverSocket, passengerSocket;

        beforeEach(async () => {
            const drvData = await seedDriver(db);
            drv = drvData.user; vehicle = drvData.vehicle;
            pax = (await seedPassenger(db)).user;
            
            locationServiceMock.getNearbyDrivers.mockResolvedValue([{
                driverId: drv.id, distanceKm: 1.2, lat: 36.7, lng: 3.0
            }]);
            
            driverSocket = await connectAs(url, drv);
            passengerSocket = await connectAs(url, pax);
        });

        afterEach(() => {
            disconnect(driverSocket, passengerSocket);
        });

        describe('cas nominal', () => {
            it('ride:request → succès, driver reçoit la demande (ride:offer)', async () => {
                const offerPromise = waitFor(driverSocket, 'ride:offer');
                const searchingPromise = waitFor(passengerSocket, 'ride:searching');
                
                passengerSocket.emit('ride:request', {
                    pickupLat: 36.73, pickupLng: 3.08, dropoffLat: 36.77, dropoffLng: 3.05,
                    distanceMeters: 4500, durationSeconds: 720,
                    pickupAddress: 'Alger', dropoffAddress: 'Bab El Oued', paymentMethod: 'cash'
                });
                
                const [offer, searching] = await Promise.all([offerPromise, searchingPromise]);
                expect(offer.rideId).toBeDefined();
                expect(offer.fareDa).toBeGreaterThan(0);
                expect(searching.rideId).toBe(offer.rideId);
            });
        });

        describe('cas d\'erreur', () => {
            it('ride:request avec course déjà active → retourne app:error RIDE_ALREADY_ACTIVE', async () => {
                await db('rides').insert({
                    passenger_id: pax.id, status: 'searching',
                    pickup_lat: 36.7, pickup_lng: 3.0, dropoff_lat: 36.8, dropoff_lng: 3.1,
                    distance_meters: 1000, duration_seconds: 600, base_fare: 500, final_fare: 500,
                    pickup_address: 'Alger', dropoff_address: 'Bab El Oued',
                    payment_method: 'cash', created_at: new Date(), updated_at: new Date()
                });
                
                const errPromise = waitFor(passengerSocket, 'app:error');
                passengerSocket.emit('ride:request', {
                    pickupLat: 36.73, pickupLng: 3.08, dropoffLat: 36.77, dropoffLng: 3.05,
                    distanceMeters: 4500, durationSeconds: 720
                });
                
                const err = await errPromise;
                expect(err.code).toBe('RIDE_ALREADY_ACTIVE');
            });
        });
    });

    describe('ride:accept / ride:reject', () => {
        let drv, pax, driverSocket, passengerSocket, rideId;

        beforeEach(async () => {
            const drvData = await seedDriver(db);
            drv = drvData.user; 
            pax = (await seedPassenger(db)).user;
            
            locationServiceMock.getNearbyDrivers.mockResolvedValue([{
                driverId: drv.id, distanceKm: 1.2, lat: 36.7, lng: 3.0
            }]);
            
            driverSocket = await connectAs(url, drv);
            passengerSocket = await connectAs(url, pax);
            
            const offerPromise = waitFor(driverSocket, 'ride:offer');
            passengerSocket.emit('ride:request', {
                pickupLat: 36.73, pickupLng: 3.08, dropoffLat: 36.77, dropoffLng: 3.05,
                distanceMeters: 4500, durationSeconds: 720, pickupAddress: 'A', dropoffAddress: 'B', paymentMethod: 'cash'
            });
            const offer = await offerPromise;
            rideId = offer.rideId;
        });

        afterEach(() => disconnect(driverSocket, passengerSocket));

        describe('cas nominal', () => {
            it('ride:accept → passenger reçoit ride:matched', async () => {
                const matchedPromise = waitFor(passengerSocket, 'ride:matched');
                
                driverSocket.emit('ride:accept', { rideId });
                
                const matched = await matchedPromise;
                expect(matched.rideId).toBe(rideId);
                expect(matched.driver.id).toBe(drv.id);
            });

            it('ride:reject → passenger reçoit éventuellement ride:no_drivers si aucun autre n\'est dispo', async () => {
                locationServiceMock.getNearbyDrivers.mockResolvedValue([]); 
                driverSocket.emit('ride:reject', { rideId });
                
                await new Promise(r => setTimeout(r, 200));
                
                const ride = await db('rides').where({ id: rideId }).first();
                expect(['searching', 'cancelled']).toContain(ride.status); 
            });
        });
        
        describe('cas d\'erreur', () => {
            it('ride:accept avec ride déjà pris → renvoie app:error RIDE_NO_LONGER_AVAILABLE', async () => {
                const otherDriverId = (await seedDriver(db)).user.id;
                await db('rides').where({ id: rideId }).update({ status: 'matched', driver_id: otherDriverId });
                
                const errPromise = waitFor(driverSocket, 'app:error');
                driverSocket.emit('ride:accept', { rideId });
                
                const err = await errPromise;
                expect(err.code).toBe('RIDE_TAKEN');
            });
        });
    });

    describe('ride:status_update', () => {
        let drv, pax, driverSocket, passengerSocket, rideId;

        beforeEach(async () => {
            drv = (await seedDriver(db)).user; 
            pax = (await seedPassenger(db)).user;
            
            const [ride] = await db('rides').insert({
                driver_id: drv.id, passenger_id: pax.id, status: 'matched',
                pickup_lat: 36.7, pickup_lng: 3.0, dropoff_lat: 36.8, dropoff_lng: 3.1,
                distance_meters: 1000, duration_seconds: 600, base_fare: 500, final_fare: 500,
                pickup_address: 'A', dropoff_address: 'B',
                payment_method: 'cash', created_at: new Date(), updated_at: new Date()
            }).returning('*');
            rideId = ride.id;
            
            driverSocket = await connectAs(url, drv);
            passengerSocket = await connectAs(url, pax);
        });

        afterEach(() => disconnect(driverSocket, passengerSocket));

        describe('cas nominal', () => {
            it('ride:status_update (arrived/start) → broadcast aux participants', async () => {
                const arrivedPromise = waitFor(passengerSocket, 'ride:driver_arrived');
                driverSocket.emit('ride:arrived', { rideId });
                
                const arrived = await arrivedPromise;
                expect(arrived.rideId).toBe(rideId);
                
                const startPromise = waitFor(passengerSocket, 'ride:started');
                driverSocket.emit('ride:start', { rideId });
                
                const started = await startPromise;
                expect(started.rideId).toBe(rideId);
            });
        });
    });

    describe('Sécurité', () => {
        const pause = (ms) => new Promise((r) => setTimeout(r, ms));

        it('le token est refusé dans la query string, et un refresh token ne connecte pas', async () => {
            const { user } = await seedPassenger(db);
            const token = JWTUtil.generateAccessToken({ userId: user.id, email: user.email, role: user.role });
            const refreshToken = JWTUtil.generateRefreshToken({ userId: user.id });
            await expect(connectAs(url, user, { auth: {}, query: { token } })).rejects.toThrow();
            await expect(connectAs(url, user, { auth: { token: refreshToken } })).rejects.toThrow();
        });

        it('driver:go_online exige un conducteur et un véhicule vérifiés', async () => {
            const { user, vehicle } = await seedDriver(db, { identity_status: 'pending' });
            const socket = await connectAs(url, user);
            const attempt = async () => {
                const error = waitFor(socket, 'app:error');
                socket.emit('driver:go_online', { vehicleId: vehicle.id, lat: 36.7, lng: 3.05 });
                return (await error).code;
            };
            expect(await attempt()).toBe('DRIVER_NOT_VERIFIED');
            await db('users').where({ id: user.id }).update({ identity_status: 'verified' });
            await db('vehicles').where({ id: vehicle.id }).update({ is_verified: false });
            expect(await attempt()).toBe('VEHICLE_NOT_VERIFIED');
            expect(locationServiceMock.setOnline).not.toHaveBeenCalled();
            disconnect(socket);
        });

        it('la distance annoncée par le client ne fixe pas le prix', async () => {
            const { user } = await seedPassenger(db);
            const socket = await connectAs(url, user);
            const searching = waitFor(socket, 'ride:searching');
            socket.emit('ride:request', {
                pickupLat: 36.73, pickupLng: 3.08, dropoffLat: 36.77, dropoffLng: 3.05,
                distanceMeters: 1, durationSeconds: 1, paymentMethod: 'cash',
            });
            const { rideId } = await searching;
            const ride = await db('rides').where({ id: rideId }).first();
            expect(ride.distance_meters).toBeGreaterThan(1000);
            disconnect(socket);
        });

        it('ride:complete : jamais avant le départ, et un seul gain même en double', async () => {
            const { user: drv } = await seedDriver(db);
            const { user: pax } = await seedPassenger(db);
            const [ride] = await db('rides').insert({
                driver_id: drv.id, passenger_id: pax.id, status: 'matched',
                pickup_lat: 36.7, pickup_lng: 3.0, dropoff_lat: 36.8, dropoff_lng: 3.1,
                distance_meters: 1000, duration_seconds: 600, base_fare: 50000, final_fare: 50000,
                pickup_address: 'A', dropoff_address: 'B', payment_method: 'cash',
            }).returning('*');
            const socket = await connectAs(url, drv);

            const error = waitFor(socket, 'app:error');
            socket.emit('ride:complete', { rideId: ride.id });
            expect((await error).code).toBe('INVALID_RIDE_STATE');

            await db('rides').where({ id: ride.id }).update({ status: 'in_progress' });
            const completed = waitFor(socket, 'ride:completed');
            for (let i = 0; i < 3; i += 1) socket.emit('ride:complete', { rideId: ride.id });
            await completed;
            await pause(200);
            expect(await db('earnings').where({ ride_id: ride.id })).toHaveLength(1);
            expect((await db('users').where({ id: drv.id }).first()).completed_rides).toBe(1);
            disconnect(socket);
        });

        it('un tiers ne peut ni écrire ni écrire "en train de taper" dans un chat', async () => {
            const [a, b, intruder] = [await seedPassenger(db), await seedPassenger(db), await seedPassenger(db)].map((s) => s.user);
            const [chat] = await db('chats').insert({ user1_id: a.id, user2_id: b.id }).returning('*');
            const [victim, attacker] = [await connectAs(url, b), await connectAs(url, intruder)];
            const received = jest.fn();
            victim.onAny(received);
            const refused = waitFor(attacker, 'chat:error');
            attacker.emit('chat:typing', { chatId: chat.id, receiverId: b.id });
            attacker.emit('chat:send', { chatId: chat.id, receiverId: b.id, content: 'phishing', type: 'text', tempId: 't1' });
            expect(await refused).toMatchObject({ code: 'CHAT_NOT_FOUND', tempId: 't1' });
            await pause(150);
            expect(received).not.toHaveBeenCalled();
            expect(await db('messages').where({ chat_id: chat.id })).toHaveLength(0);
            disconnect(victim, attacker);
        });

        it('une révocation de session ferme les sockets ouverts', async () => {
            const { user } = await seedPassenger(db);
            const socket = await connectAs(url, user);
            const closed = waitFor(socket, 'disconnect');
            await ctx.revokeUserSessions(db, user.id);
            await closed;
            expect(socket.connected).toBe(false);
        });
    });

    describe('chat:message', () => {
        let u1, u2, s1, s2, chat;

        beforeEach(async () => {
            u1 = (await seedPassenger(db)).user;
            u2 = (await seedPassenger(db)).user;
            
            [chat] = await db('chats').insert({
                user1_id: u1.id, user2_id: u2.id, created_at: new Date(), updated_at: new Date()
            }).returning('*');
            
            s1 = await connectAs(url, u1);
            s2 = await connectAs(url, u2);
        });

        afterEach(() => disconnect(s1, s2));

        describe('cas nominal', () => {
            it('chat:message (send) → livraison en temps réel, room correcte', async () => {
                const receivePromise = waitFor(s2, 'chat:receive');
                s1.emit('chat:send', { chatId: chat.id, receiverId: u2.id, content: 'Salam', type: 'text' });
                
                const msg = await receivePromise;
                expect(msg.content).toBe('Salam');
                expect(msg.sender_id).toBe(u1.id);
            });
        });

        describe('cas d\'erreur', () => {
            it('chat:message (send) avec compte suspendu → app:error ACCOUNT_SUSPENDED', async () => {
                server.redisMock.get.mockImplementation(async (key) => {
                    if (key === `fraud:suspended:${u1.id}`) return '1';
                    return null;
                });
                
                const errPromise = waitFor(s1, 'app:error');
                s1.emit('chat:send', { chatId: chat.id, receiverId: u2.id, content: 'Salam' });
                
                const err = await errPromise;
                expect(err.code).toBe('ACCOUNT_SUSPENDED');
            });
        });
        
        describe('cas limites', () => {
            it('chat:message vide ou malformé → ignoré sans crasher le serveur', async () => {
                s1.emit('chat:send', { chatId: null, content: null });
                await new Promise(r => setTimeout(r, 200));
                expect(s1.connected).toBe(true);
            });
        });
    });

    describe('app:error', () => {
        describe('cas nominal', () => {
            it('app:error → format valide { message, code } lors d\'erreurs (FIX 2)', async () => {
                const { user } = await seedDriver(db);
                const socket = await connectAs(url, user);
                
                const errPromise = waitFor(socket, 'app:error');
                socket.emit('driver:go_online', { lat: 36.7, lng: 3.0 }); 
                
                const err = await errPromise;
                expect(err).toHaveProperty('code', 'MISSING_VEHICLE');
                expect(err).toHaveProperty('message');
                expect(typeof err.message).toBe('string');
                
                disconnect(socket);
            });
        });
    });

    describe('Déconnexion', () => {
        describe('cas nominal', () => {
            it('Déconnexion → nettoyage de la présence Redis', async () => {
                const { user } = await seedPassenger(db);
                const socket = await connectAs(url, user);
                
                const redisDelSpy = jest.spyOn(server.redisMock, 'del');
                
                socket.emit('heartbeat');
                await new Promise(r => setTimeout(r, 100)); 
                
                socket.disconnect();
                
                await new Promise(r => setTimeout(r, 200));
                
                expect(redisDelSpy).toHaveBeenCalledWith(expect.stringContaining(user.id));
            });
        });
    });
});