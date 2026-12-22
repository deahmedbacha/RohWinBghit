const TripModel = require('../src/models/Trip.model');
const BookingModel = require('../src/models/Booking.model');
const UserModel = require('../src/models/User.model');
const knex = require('knex');
const dbConfig = require('../src/config/database');

describe('Trip & Booking Models', () => {
    let db;
    let tripModel;
    let bookingModel;
    let userModel;
    let driverId, passengerId;

    beforeAll(async () => {
        db = knex(dbConfig);
        await db.migrate.latest();
        tripModel = new TripModel(db);
        bookingModel = new BookingModel(db);
        userModel = new UserModel(db);

        // Seed necessary wilayas for foreign key constraints
        await db('wilayas').insert([
            { code: 1, name: 'Adrar', name_ar: 'أدرار', name_fr: 'Adrar' },
            { code: 2, name: 'Chlef', name_ar: 'الشلف', name_fr: 'Chlef' },
            { code: 16, name: 'Algiers', name_ar: 'الجزائر', name_fr: 'Algiers' },
            { code: 31, name: 'Oran', name_ar: 'وهران', name_fr: 'Oran' }
        ]).onConflict('code').ignore();
    });

    afterAll(async () => {
        await db.destroy();
    });

    beforeEach(async () => {
        await db('bookings').del();
        await db('trip_waypoints').del();
        await db('trips').del();
        await db('users').del();

        const driver = await userModel.create({
            email: 'driver@test.com',
            password: 'p',
            firstName: 'D',
            lastName: 'R',
            phone: '555123451',
            role: 'driver'
        });
        driverId = driver.id;

        const passenger = await userModel.create({
            email: 'pass@test.com',
            password: 'p',
            firstName: 'P',
            lastName: 'S',
            phone: '555123452',
            role: 'passenger'
        });
        passengerId = passenger.id;
    });

    test('Trip: should create and find with details', async () => {
        const tripData = {
            driverId,
            fromWilayaId: 16,
            fromCity: 'Algiers',
            toWilayaId: 31,
            toCity: 'Oran',
            departureDate: '2025-12-01',
            departureTime: '10:00',
            availableSeats: 4,
            pricePerSeat: 1000
        };
        
        const created = await tripModel.create(tripData);
        expect(created.id).toBeDefined();
        
        const found = await tripModel.findByIdWithDriver(created.id);
        expect(found.driver.id).toBe(driverId);
        expect(found.from.city).toBe('Algiers');
    });

    test('Booking: should create and decrement trip seats', async () => {
        const trip = await tripModel.create({
            driverId,
            fromWilayaId: 1, toWilayaId: 2,
            fromCity: 'C1', toCity: 'C2',
            departureDate: '2025-12-01', departureTime: '10:00',
            availableSeats: 4, pricePerSeat: 1000
        });

        const booking = await bookingModel.create({
            trip_id: trip.id,
            passenger_id: passengerId,
            num_seats: 2,
            total_price: 2000
        });

        expect(booking.id).toBeDefined();
        
        const success = await tripModel.decrementSeats(trip.id, 2);
        expect(success).toBe(true);
        
        const updatedTrip = await tripModel.findById(trip.id);
        expect(updatedTrip.seats.available).toBe(2);
    });

    test('Trip: search filters', async () => {
        // Use a date far in the future to pass the ">= CURRENT_DATE" filter
        const futureDate = '2030-12-10';
        await tripModel.create({
            driverId,
            fromWilayaId: 16, toWilayaId: 31,
            fromCity: 'Algiers', toCity: 'Oran',
            departureDate: futureDate, departureTime: '08:00',
            availableSeats: 4, pricePerSeat: 1000
        });

        const results = await tripModel.search({
            fromWilayaId: 16,
            toWilayaId: 31,
            date: futureDate
        });

        expect(results.length).toBe(1);
    });

    test('Booking: findByPassengerIdWithDetails', async () => {
         const trip = await tripModel.create({
            driverId,
            fromWilayaId: 1, toWilayaId: 2,
            fromCity: 'C1', toCity: 'C2',
            departureDate: '2025-12-01', departureTime: '10:00',
            availableSeats: 4, pricePerSeat: 1000
        });

        await bookingModel.create({
            trip_id: trip.id,
            passenger_id: passengerId,
            num_seats: 1,
            total_price: 1000
        });

        const bookings = await bookingModel.findByPassengerIdWithDetails(passengerId);
        expect(bookings.length).toBe(1);
        expect(bookings[0].trip.id).toBe(trip.id);
    });

    test('Trip & Booking: statistics', async () => {
        const statsT = await tripModel.getStatistics();
        expect(statsT).toBeDefined();
        
        // Add more complex logic if needed to hit specific CASE branches
    });
});
