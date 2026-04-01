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
const VerificationController = require('./controllers/verification.controller');
const VehicleMediaController = require('./controllers/vehicle-media.controller');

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
const verificationRoutes = require('./routes/verification.routes');
const vehicleMediaRoutes = require('./routes/vehicle-media.routes');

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

// Security headers — allow cross-origin resource loading for static files (images)
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            "frame-ancestors": ["'self'", "*"], // Allow iframe embedding in admin panel
        },
    },
}));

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
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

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

// Static files — served with cross-origin policy so frontend (port 3000) can load images from backend (port 5001)
app.use('/uploads', (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
}, express.static(path.join(__dirname, '../uploads')));

// =============================================
// Multer Configuration
// =============================================
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let dir = 'uploads/general/';
        if (file.fieldname === 'avatar') dir = 'uploads/avatars/';
        if (file.fieldname.includes('vehicle') || file.fieldname === 'photos' || file.fieldname === 'document') dir = 'uploads/vehicles/';
        if (
            file.fieldname.includes('identity') ||
            file.fieldname.includes('license') ||
            file.fieldname.includes('cin') ||
            file.fieldname.includes('liveness') ||
            file.fieldname.includes('medical') ||
            file.fieldname.includes('portrait')
        ) dir = 'uploads/verifications/';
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
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB — covers liveness videos
    fileFilter: (req, file, cb) => {
        const imageTypes = /jpeg|jpg|png|webp/;
        const videoTypes = /mp4|mov|mpeg|quicktime/;
        const pdfOk = file.mimetype === 'application/pdf' || /\.pdf$/i.test(path.extname(file.originalname));
        const imageOk = imageTypes.test(file.mimetype) && imageTypes.test(path.extname(file.originalname).toLowerCase());
        const videoOk = (videoTypes.test(file.mimetype) || file.mimetype === 'video/mp4') && videoTypes.test(path.extname(file.originalname).toLowerCase());
        if (imageOk || videoOk || pdfOk) return cb(null, true);
        cb(new Error(`File type not allowed: ${file.mimetype} / ${path.extname(file.originalname)}`));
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
const paymentsController = new PaymentsController(deps);
const wilayasController = new WilayasController(deps);
const earningsController = new EarningsController(deps);
const ratingsController = new RatingsController(deps);
const ridesController = new RidesController(deps);
const verificationController = new VerificationController(deps);
const vehicleMediaController = new VehicleMediaController(deps);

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
app.use(`${apiPrefix}/vehicles`, vehicleMediaRoutes(vehicleMediaController, { upload }));
app.use(`${apiPrefix}/reviews`, reviewsRoutes(reviewsController));
app.use(`${apiPrefix}/chats`, chatsRoutes(chatsController));
app.use(`${apiPrefix}/users`, usersRoutes(usersController, { upload }));
app.use(`${apiPrefix}/driver`, driverRoutes(driverController));
app.use(`${apiPrefix}/admin`, adminRoutes(adminController, vehicleMediaController));
app.use(`${apiPrefix}/payments`, paymentsRoutes(paymentsController));
app.use(`${apiPrefix}/wilayas`, wilayasRoutes(wilayasController));
app.use(`${apiPrefix}/earnings`, earningsRoutes(earningsController));
app.use(`${apiPrefix}/ratings`, ratingsRoutes(ratingsController));
app.use(`${apiPrefix}/rides`, ridesRoutes(ridesController));
app.use(`${apiPrefix}/verification`, verificationRoutes(verificationController, { upload }));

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
// Orphaned Rides Cleanup (fixes 3 critical bugs)
// =============================================
const LocationService = require('./services/location.service');

const startOrphanedRidesCleanup = () => {
    console.log('--- 🧹 CLEANUP: Orphaned Rides Monitor Active (every 5 min) ---');

    setInterval(async () => {
        try {
            const now = new Date();

            // ── Bug #1 — in_progress rides without activity for 30 min ──
            // Driver disconnected mid-ride → ride stuck forever
            const staleInProgress = await db('rides')
                .where('status', 'in_progress')
                .where('updated_at', '<', db.raw("NOW() - INTERVAL '30 minutes'"))
                .update({
                    status: 'cancelled',
                    cancelled_by: 'system',
                    cancel_reason: 'Course annulée automatiquement — inactivité de 30 min.',
                    updated_at: now,
                });
            if (staleInProgress > 0) {
                console.log(`[CLEANUP] ${staleInProgress} stale in_progress rides → CANCELLED`);
            }

            // ── Bug #2 — matched rides without activity for 10 min ──
            // Passenger closed app after match, driver never started
            const staleMatched = await db('rides')
                .whereIn('status', ['matched', 'driver_arriving'])
                .where('updated_at', '<', db.raw("NOW() - INTERVAL '10 minutes'"))
                .returning(['id', 'driver_id'])
                .update({
                    status: 'cancelled',
                    cancelled_by: 'system',
                    cancel_reason: 'Course annulée automatiquement — match expiré.',
                    updated_at: now,
                });

            // ── Bug #3 — Free stuck drivers in Redis ──
            // After server crash or stale rides, drivers stay 'busy' in Redis
            if (staleMatched && staleMatched.length > 0) {
                console.log(`[CLEANUP] ${staleMatched.length} stale matched rides → CANCELLED`);
                for (const ride of staleMatched) {
                    if (ride.driver_id) {
                        try {
                            await LocationService.setAvailable(ride.driver_id);
                            console.log(`[CLEANUP] Driver ${ride.driver_id} freed from 'busy' → 'online'`);
                        } catch (e) {
                            // Driver may already be offline — that's fine
                        }
                    }
                }
            }

            // Also free drivers stuck on cancelled in_progress rides
            const stuckDrivers = await db('rides')
                .where('status', 'cancelled')
                .where('cancelled_by', 'system')
                .whereNotNull('driver_id')
                .where('updated_at', '>=', db.raw("NOW() - INTERVAL '6 minutes'"))
                .select('driver_id');

            for (const row of stuckDrivers) {
                try {
                    const status = await redis.get(`rwb:driver:${row.driver_id}:status`);
                    if (status === 'busy') {
                        await LocationService.setAvailable(row.driver_id);
                        console.log(`[CLEANUP] Freed stuck busy driver: ${row.driver_id}`);
                    }
                } catch (e) {
                    // Redis error — skip
                }
            }

            // ── Stale searching rides (no match after 3 min) ──
            const staleSearching = await db('rides')
                .where('status', 'searching')
                .where('updated_at', '<', db.raw("NOW() - INTERVAL '3 minutes'"))
                .update({
                    status: 'cancelled',
                    cancelled_by: 'system',
                    cancel_reason: 'Aucun chauffeur disponible.',
                    updated_at: now,
                });
            if (staleSearching > 0) {
                console.log(`[CLEANUP] ${staleSearching} stale searching rides → CANCELLED`);
            }

        } catch (error) {
            console.error('[CLEANUP] Error in orphaned rides cleanup:', error);
        }
    }, 5 * 60 * 1000); // Every 5 minutes
};

// =============================================
// Start Server
// =============================================
const PORT = parseInt(process.env.PORT || '8080', 10);

httpServer.listen(PORT, '0.0.0.0', () => {
    // Scheduled trip status updates
    startTripStatusScheduler();

    // Orphaned rides cleanup — every 5 min
    startOrphanedRidesCleanup();

    // ── W5 FIX: Earnings Reconciliation ─────────────────────────────────────
    // Runs once at boot — inserts missing earnings for completed rides.
    // Guards against: server crash between UPDATE rides + INSERT earnings.
    (async () => {
        try {
            const orphanedRides = await db('rides as r')
                .leftJoin('earnings as e', 'r.id', 'e.ride_id')
                .whereNull('e.ride_id')                // no earnings record
                .where('r.status', 'completed')        // ride completed
                .whereNotNull('r.driver_id')           // has a driver
                .whereNotNull('r.final_fare')          // has a fare
                .select('r.id', 'r.driver_id', 'r.final_fare', 'r.completed_at');

            if (orphanedRides.length === 0) {
                console.log('[RECONCILE] No orphaned earnings — all good ✅');
            } else {
                const FareService = require('./services/fare.service');
                console.log(`[RECONCILE] Found ${orphanedRides.length} rides missing earnings — backfilling...`);
                for (const ride of orphanedRides) {
                    const { grossAmount, platformFee, netAmount } = FareService.calculateEarnings(ride.final_fare);
                    await db('earnings').insert({
                        driver_id: ride.driver_id,
                        ride_id: ride.id,
                        gross_amount: grossAmount,
                        platform_fee: platformFee,
                        net_amount: netAmount,
                        earned_at: ride.completed_at || new Date(),
                    });
                    console.log(`[RECONCILE] Backfilled earnings for ride ${ride.id} → driver ${ride.driver_id} (net: ${netAmount / 100} DA)`);
                }
            }
        } catch (err) {
            console.error('[RECONCILE] Earnings reconciliation failed:', err.message);
        }
    })();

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
