/**
 * RohWinBghit Backend Server
 * Production-hardened entry point
 *
 * This file handles ONLY:
 *   - App bootstrap & middleware registration
 *   - Route mounting
 *   - Scheduler
 *   - Graceful shutdown
 *
 * Business logic lives in controllers/ and services/.
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit'); // rate limiting
const { createServer } = require('http');
const knex = require('knex');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------
// Real-Time Services
// ---------------------------------------------
const { initWebSocketServer } = require('./services/matching.service');
const SurgeService = require('./services/surge.service');
const redis = require('./config/redis');

// ---------------------------------------------
// Configuration & Utilities
// ---------------------------------------------
const dbConfig = require('./config/database');
const ResponseUtil = require('./utils/response.util');
const { notFoundHandler, globalErrorHandler } = require('./middlewares/error.middleware');

// ---------------------------------------------
// Models
// ---------------------------------------------
const UserModel = require('./models/User.model');
const TripModel = require('./models/Trip.model');
const BookingModel = require('./models/Booking.model');
const ReviewModel = require('./models/Review.model');
const VehicleModel = require('./models/Vehicle.model');
const WilayaModel = require('./models/Wilaya.model');
const RouteModel = require('./models/Route.model');
const ChatModel = require('./models/Chat.model');

// ---------------------------------------------
// Controllers
// ---------------------------------------------
const AuthController = require('./controllers/auth.controller');
const TripsController = require('./controllers/trips.controller');
const BookingsController = require('./controllers/bookings.controller');
const VehiclesController = require('./controllers/vehicles.controller');
const ReviewsController = require('./controllers/reviews.controller');
const ChatsController = require('./controllers/chats.controller');
const UsersController = require('./controllers/users.controller');
const DriverController = require('./controllers/driver.controller');
const AdminController = require('./controllers/admin.controller');
const PaymentsController = require('./controllers/payments.controller');
const WilayasController = require('./controllers/wilayas.controller');
const EarningsController = require('./controllers/earnings.controller');
const RatingsController = require('./controllers/ratings.controller');
const RidesController = require('./controllers/rides.controller');

// ---------------------------------------------
// Route Factories
// ---------------------------------------------
const authRoutes = require('./routes/auth.routes');
const tripsRoutes = require('./routes/trips.routes');
const bookingsRoutes = require('./routes/bookings.routes');
const vehiclesRoutes = require('./routes/vehicles.routes');
const reviewsRoutes = require('./routes/reviews.routes');
const chatsRoutes = require('./routes/chats.routes');
const usersRoutes = require('./routes/users.routes');
const driverRoutes = require('./routes/driver.routes');
const adminRoutes = require('./routes/admin.routes');
const paymentsRoutes = require('./routes/payments.routes');
const wilayasRoutes = require('./routes/wilayas.routes');
const earningsRoutes = require('./routes/earnings.routes');
const ratingsRoutes = require('./routes/ratings.routes');
const ridesRoutes = require('./routes/rides.routes');

// =============================================
// App Setup
// =============================================
const app = express();
const httpServer = createServer(app);
const db = knex(dbConfig);

// Initialize models
const userModel = new UserModel(db);
const tripModel = new TripModel(db);
const bookingModel = new BookingModel(db);
const reviewModel = new ReviewModel(db);
const vehicleModel = new VehicleModel(db);
const wilayaModel = new WilayaModel(db);
const routeModel = new RouteModel(db);
const chatModel = new ChatModel(db);

// =============================================
// Middleware
// =============================================

// Security headers
app.use(helmet());

// CORS
const corsOptions = {
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
};

const allowedOrigins = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : [];
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
    if (allowedOrigins.length === 0) {
        console.warn('WARNING: Running in production without CORS_ORIGIN set — requests will be blocked');
    }
    corsOptions.origin = allowedOrigins.length > 0 ? allowedOrigins : false;
} else {
    corsOptions.origin = true;
}
app.use(cors(corsOptions));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// GLOBAL DEBUG LOGGER (After body parsing)
app.use((req, res, next) => {
    if (req.url.includes('/auth/')) {
        console.log(`\n--- [INCOMING REQUEST] ---`);
        console.log(`Method: ${req.method} | URL: ${req.url}`);
        console.log(`Body:`, JSON.stringify(req.body, null, 2));
        console.log(`--------------------------\n`);
    }
    next();
});

// Compression
app.use(compression());

// Logging
app.use(morgan(isProduction ? 'combined' : 'dev'));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: { success: false, message: 'Too many requests, please try again later.' },
    skip: (req) => req.originalUrl.includes('/api/chats') || req.originalUrl.includes('/api/bookings'),
});
app.use('/api/', limiter);

// Static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// =============================================
// Multer Configuration
// =============================================
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let dir = 'uploads/general/';
        if (file.fieldname.includes('vehicle')) dir = 'uploads/vehicles/';
        if (file.fieldname.includes('identity') || file.fieldname.includes('license')) dir = 'uploads/verifications/';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|webp/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        if (mimetype && extname) return cb(null, true);
        cb(new Error('Only images are allowed!'));
    },
});

// =============================================
// Controller Initialization (Dependency Injection)
// =============================================
const deps = { db, redis, userModel, tripModel, bookingModel, reviewModel, vehicleModel, wilayaModel, routeModel, chatModel, upload };

const authController = new AuthController(deps);
const tripsController = new TripsController(deps);
const bookingsController = new BookingsController(deps);
const vehiclesController = new VehiclesController(deps);
const reviewsController = new ReviewsController(deps);
const chatsController = new ChatsController(deps);
const usersController = new UsersController(deps);
const driverController = new DriverController(deps);
const adminController = new AdminController(deps);
const paymentsController = new PaymentsController();
const wilayasController = new WilayasController(deps);
const earningsController = new EarningsController(deps);
const ratingsController = new RatingsController(deps);
const ridesController = new RidesController(deps);

// =============================================
// Routes
// =============================================
const apiPrefix = process.env.API_PREFIX || '/api';

// Health checks
app.get('/', (req, res) => {
    ResponseUtil.success(res, {
        name: 'RohWinBghit API',
        version: '1.0.0',
        status: 'running',
        timestamp: new Date().toISOString(),
    }, 'API is running');
});
app.get(`${apiPrefix}/health`, (req, res) => {
    ResponseUtil.success(res, { status: 'healthy' }, 'Server is healthy');
});

// Mount routes
app.use(`${apiPrefix}/auth`, authRoutes(authController));
app.use(`${apiPrefix}/trips`, tripsRoutes(tripsController));
app.use(`${apiPrefix}/bookings`, bookingsRoutes(bookingsController));
app.use(`${apiPrefix}/vehicles`, vehiclesRoutes(vehiclesController, { upload }));
app.use(`${apiPrefix}/reviews`, reviewsRoutes(reviewsController));
app.use(`${apiPrefix}/chats`, chatsRoutes(chatsController));
app.use(`${apiPrefix}/users`, usersRoutes(usersController, { upload }));
app.use(`${apiPrefix}/driver`, driverRoutes(driverController));
app.use(`${apiPrefix}/admin`, adminRoutes(adminController));
app.use(`${apiPrefix}/payments`, paymentsRoutes(paymentsController));
app.use(`${apiPrefix}/wilayas`, wilayasRoutes(wilayasController));
app.use(`${apiPrefix}/earnings`, earningsRoutes(earningsController));
app.use(`${apiPrefix}/ratings`, ratingsRoutes(ratingsController));
app.use(`${apiPrefix}/rides`, ridesRoutes(ridesController));

// Error handling
app.use(notFoundHandler);
app.use(globalErrorHandler);

// =============================================
// Trip Status Scheduler
// =============================================
const startTripStatusScheduler = () => {
    console.log('--- ⏱️ SCHEDULER: Advanced Trip Lifecycle Active ---');
    setInterval(async () => {
        try {
            const now = new Date();

            const started = await db('trips')
                .where('status', 'active')
                .where('departure_time', '<=', now)
                .update({ status: 'in_progress', updated_at: now });
            if (started > 0) console.log(`[SCHEDULER] ${started} trips -> IN_PROGRESS`);

            const finished = await db('trips')
                .whereIn('status', ['active', 'in_progress'])
                .whereRaw("departure_time + interval '6 hours' <= ?", [now])
                .update({ status: 'completed', updated_at: now });
            if (finished > 0) console.log(`[SCHEDULER] ${finished} trips -> FINISHED`);
        } catch (error) {
            console.error('[SCHEDULER] Error updating trip statuses:', error);
        }
    }, 2 * 60 * 1000);
};

// =============================================
// Start Server
// =============================================
const PORT = parseInt(process.env.PORT || '8080', 10);

httpServer.listen(PORT, '0.0.0.0', () => {
    // Scheduled trip status updates
    startTripStatusScheduler();

    // Surge pricing worker — recomputes demand/supply every 60s
    const surgeWorker = setInterval(async () => {
        try {
            await SurgeService.recomputeAndCache(db);
        } catch (err) {
            console.error('[SurgeWorker] Error:', err.message);
        }
    }, 60_000);

    // Attach WebSocket server for real-time ride matching
    initWebSocketServer(httpServer, db);

    console.log(`
╔══════════════════════════════════════════════╗
║     🚗 RohWinBghit Backend Server 🚗        ║
║                                              ║
║  🌍 Environment: ${(process.env.NODE_ENV || 'development').padEnd(25)}║
║  🔗 Port:        ${String(PORT).padEnd(25)}║
║  📡 API:         http://0.0.0.0:${PORT}/api${' '.repeat(4)}║
║                                              ║
║  روح وين بغيت - Go Where You Want           ║
╚══════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    await db.destroy();
    redis.disconnect();
    httpServer.close(() => { console.log('Server closed.'); process.exit(0); });
});

process.on('SIGINT', async () => {
    console.log('SIGINT received. Shutting down...');
    await db.destroy();
    redis.disconnect();
    httpServer.close(() => { console.log('Server closed.'); process.exit(0); });
});

module.exports = app;
