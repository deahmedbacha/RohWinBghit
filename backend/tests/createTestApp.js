// Fichier createTestApp.js
// À remplir avec Express app isolée, sans BullMQ/WebSocket et mocks correspondants
/**
 * createTestApp.js
 * Builds an isolated Express app for Supertest — zero side-effects:
 *   - No httpServer.listen()
 *   - No BullMQ workers
 *   - No WebSocket server
 *   - No earnings reconciliation at boot
 *   - No Redis connection (mocked)
 *   - Uses the real test DB (rohwinbghit_test via NODE_ENV=test)
 *
 * Usage:
 *   const { app, db } = await createTestApp();
 *   // ... tests ...
 *   await db.destroy();
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

// ── Force test environment ─────────────────────────────────────────────────
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-rohwinbghit';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-rohwinbghit';
process.env.JWT_EXPIRES_IN = '15m';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const knex = require('knex');
const multer = require('multer');
const path = require('path');

// ── DB (test config from database.js) ─────────────────────────────────────
const dbConfig = require('../src/config/database');

// ── Models ─────────────────────────────────────────────────────────────────
const UserModel = require('../src/models/User.model');
const ChatModel = require('../src/models/Chat.model');
const TripModel = require('../src/models/Trip.model');
const BookingModel = require('../src/models/Booking.model');
const ReviewModel = require('../src/models/Review.model');
const VehicleModel = require('../src/models/Vehicle.model');
const WilayaModel = require('../src/models/Wilaya.model');

// ── Controllers ────────────────────────────────────────────────────────────
const AuthController = require('../src/controllers/auth.controller');
const ChatsController = require('../src/controllers/chats.controller');
const UsersController = require('../src/controllers/users.controller');
const RidesController = require('../src/controllers/rides.controller');
const VerificationController = require('../src/controllers/verification.controller');
const AdminController = require('../src/controllers/admin.controller');
const TripsController = require('../src/controllers/trips.controller');
const BookingsController = require('../src/controllers/bookings.controller');

// ── Routes ─────────────────────────────────────────────────────────────────
const authRoutes = require('../src/routes/auth.routes');
const chatsRoutes = require('../src/routes/chats.routes');
const usersRoutes = require('../src/routes/users.routes');
const ridesRoutes = require('../src/routes/rides.routes');
const verificationRoutes = require('../src/routes/verification.routes');
const adminRoutes = require('../src/routes/admin.routes');
const tripsRoutes = require('../src/routes/trips.routes');
const bookingsRoutes = require('../src/routes/bookings.routes');

// ── Error middleware ────────────────────────────────────────────────────────
const { notFoundHandler, globalErrorHandler } = require('../src/middlewares/error.middleware');
const ResponseUtil = require('../src/utils/response.util');

const os = require('os');
const upload = multer({ 
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, os.tmpdir()),
        filename: (req, file, cb) => cb(null, file.fieldname + '-' + Date.now())
    }) 
});

// ── Redis stub — prevents real Redis connection in tests ───────────────────
const redisMock = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    exists: jest.fn().mockResolvedValue(0),
    disconnect: jest.fn(),
};

async function createTestApp() {
    const db = knex(dbConfig);

    // Run migrations so test DB is always in sync
    await db.migrate.latest();

    // Ensure core reference data is seeded
    await db('wilayas').insert([
        { code: 1, name: 'Adrar', name_ar: 'أدرار', name_fr: 'Adrar' },
        { code: 2, name: 'Chlef', name_ar: 'الشلف', name_fr: 'Chlef' },
        { code: 16, name: 'Algiers', name_ar: 'الجزائر', name_fr: 'Algiers' },
        { code: 31, name: 'Oran', name_ar: 'وهران', name_fr: 'Oran' }
    ]).onConflict('code').ignore();

    const userModel = new UserModel(db);
    const chatModel = new ChatModel(db);
    const tripModel = new TripModel(db);
    const bookingModel = new BookingModel(db);
    const reviewModel = new ReviewModel(db);
    const vehicleModel = new VehicleModel(db);
    const wilayaModel = new WilayaModel(db);

    const deps = {
        db,
        redis: redisMock,
        userModel,
        chatModel,
        tripModel,
        bookingModel,
        reviewModel,
        vehicleModel,
        wilayaModel,
        upload,
    };

    const app = express();

    app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
    app.use(cors({ origin: true, credentials: true }));
    app.use(express.json({ limit: '50mb' }));
    app.use(express.urlencoded({ extended: true }));
    app.use(compression());

    // Health check
    app.get('/api/health', (req, res) => ResponseUtil.success(res, { status: 'healthy' }));

    // Mount routes under test
    const authController = new AuthController(deps);
    const chatsController = new ChatsController(deps);
    const usersController = new UsersController(deps);
    const ridesController = new RidesController(deps);
    const verificationController = new VerificationController(deps);
    const adminController = new AdminController(deps);
    const tripsController = new TripsController(deps);
    const bookingsController = new BookingsController(deps);

    app.use('/api/auth', authRoutes(authController));
    app.use('/api/chats', chatsRoutes(chatsController, { upload }));
    app.use('/api/users', usersRoutes(usersController, { upload }));
    app.use('/api/rides', ridesRoutes(ridesController));
    app.use('/api/verification', verificationRoutes(verificationController, { upload }));
    app.use('/api/admin', adminRoutes(adminController));
    app.use('/api/trips', tripsRoutes(tripsController, db));
    app.use('/api/bookings', bookingsRoutes(bookingsController, db));

    app.use(notFoundHandler);
    app.use(globalErrorHandler);

    return { app, db, deps };
}

module.exports = { createTestApp, redisMock };