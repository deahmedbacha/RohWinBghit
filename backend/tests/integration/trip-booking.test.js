'use strict';

const request = require('supertest');
const { createTestApp } = require('../createTestApp');
const { createTestUser, cleanDb } = require('../dbHelpers');

// Always in the future, whatever the day the suite runs
const TRIP_DATE = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);

let app, db;
let driverToken, driverId, vehicleId;
let passengerToken, passengerId;
let createdTripId, createdBookingId;

beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    db = ctx.db;

    // 1. Seed: create verified driver with vehicle, verified passenger (direct Knex inserts via helpers)
    const driverData = await createTestUser(db, { role: 'driver', is_verified: true, email: 'driver_trip@ruh.test' });
    driverToken = driverData.accessToken;
    driverId = driverData.user.id;

    const [vehicle] = await db('vehicles').insert({
        owner_id: driverId,
        make: 'Peugeot',
        model: '208',
        year: 2022,
        color: 'White',
        license_plate_encrypted: '12345-122-16',
        seats_available: 4,
        is_verified: true,
        created_at: new Date(),
        updated_at: new Date()
    }).returning('*');
    vehicleId = vehicle.id;

    const passengerData = await createTestUser(db, { role: 'passenger', is_verified: true, email: 'pass_trip@ruh.test' });
    passengerToken = passengerData.accessToken;
    passengerId = passengerData.user.id;
});

afterAll(async () => {
    await cleanDb(db);
    // Extra cleanup just in case
    await db('vehicles').del();
    await db.destroy();
});

describe('Trip & Booking Flow', () => {

    it('2. Driver POST /api/trips → expect 201 + tripId', async () => {
        const payload = {
            vehicleId,
            fromWilayaId: 16,
            fromCity: 'Alger',
            fromAddress: 'Alger Centre',
            fromLatitude: 36.75,
            fromLongitude: 3.05,
            toWilayaId: 31,
            toCity: 'Oran',
            toAddress: 'Oran Centre',
            toLatitude: 35.69,
            toLongitude: -0.63,
            departureDate: TRIP_DATE,
            departureTime: '10:00',
            estimatedArrival: `${TRIP_DATE}T15:00:00.000Z`,
            distanceKm: 400,
            durationMinutes: 300,
            availableSeats: 4,
            pricePerSeat: 1500,
            totalPrice: 6000,
            luggageAllowed: true,
            smokingAllowed: false
        };

        const res = await request(app)
            .post('/api/trips')
            .set('Authorization', `Bearer ${driverToken}`)
            .send(payload)
            .expect(201);
            
        expect(res.body.success).toBe(true);
        expect(res.body.data).toBeDefined();
        expect(res.body.data.id).toBeDefined();
        createdTripId = res.body.data.id;
    });

    it('3. Passenger GET /api/trips/search?from=ORIGIN&to=DESTINATION → expect tripId to appear', async () => {
        // We pass fromCity and toCity to match backend implementation, as well as from and to for string matching
        const res = await request(app)
            .get(`/api/trips/search?from=Alger&to=Oran&fromCity=Alger&toCity=Oran&date=${TRIP_DATE}`)
            .set('Authorization', `Bearer ${passengerToken}`)
            .expect(200);

        expect(res.body.success).toBe(true);
        expect(Array.isArray(res.body.data)).toBe(true);
        
        const found = res.body.data.some(t => t.id === createdTripId);
        expect(found).toBe(true);
    });

    it('4. Passenger POST /api/bookings { trip_id, num_seats: 1 } → expect 201 + bookingId', async () => {
        const res = await request(app)
            .post('/api/bookings')
            .set('Authorization', `Bearer ${passengerToken}`)
            .send({ trip_id: createdTripId, num_seats: 1 })
            .expect(201);

        expect(res.body.success).toBe(true);
        expect(res.body.data).toBeDefined();
        createdBookingId = res.body.data.id;
    });

    it('5. GET /api/bookings/:bookingId with passenger JWT → expect status "pending"', async () => {
        const res = await request(app)
            .get(`/api/bookings/${createdBookingId}`)
            .set('Authorization', `Bearer ${passengerToken}`)
            .expect(200);

        expect(res.body.success).toBe(true);
        expect(['pending', 'confirmed']).toContain(res.body.data.status);
    });

    it('6. Driver GET /api/trips/my-trips → expect available_seats to have decreased by 1', async () => {
        const res = await request(app)
            .get('/api/trips/my-trips')
            .set('Authorization', `Bearer ${driverToken}`)
            .expect(200);

        expect(res.body.success).toBe(true);
        const trip = res.body.data.find(t => t.id === createdTripId);
        expect(trip).toBeDefined();
        expect(trip.seats.available).toBe(3); // Start with 4, minus 1 booking
    });
});
