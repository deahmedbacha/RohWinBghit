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

console.log('[BOOT] server.js process started');

require('dotenv').config();

// Make any early boot crash visible in the logs instead of dying silently.
process.on('uncaughtException', (err) => {
    console.error('[FATAL] uncaughtException during boot:', err);
    process.exit(1);
});
process.on('unhandledRejection', (err) => {
    console.error('[FATAL] unhandledRejection during boot:', err);
});

// Default configuration for AI service
process.env.AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

const Sentry = require('@sentry/node');

// Only initialise Sentry when a DSN is configured. The profiling integration
// pulls in a native binary that can fail to load on some platforms (e.g. the
// musl/Alpine base image), which would otherwise crash the process on boot —
// so it's loaded defensively and never blocks startup.
const sentryDsn = process.env.SENTRY_DSN || '';
if (sentryDsn) {
    try {
        const integrations = [];
        try {
            const { nodeProfilingIntegration } = require('@sentry/profiling-node');
            integrations.push(nodeProfilingIntegration());
        } catch (e) {
            console.warn('[Sentry] profiling integration unavailable:', e.message);
        }
        Sentry.init({
            dsn: sentryDsn,
            integrations,
            tracesSampleRate: 1.0,
            profilesSampleRate: 1.0,
        });
    } catch (e) {
        console.warn('[Sentry] init failed:', e.message);
    }
}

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
const redis = require('./config/redis');
const { initWorkers } = require('./workers');
const HeatmapService = require('./services/heatmap.service');

// ---------------------------------------------
// Configuration & Utilities
// ---------------------------------------------
const dbConfig = require('./config/database');
const ResponseUtil = require('./utils/response.util');
const { notFoundHandler, globalErrorHandler } = require('./middlewares/error.middleware');
const { authenticate } = require('./middlewares/auth.middleware');

// ---------------------------------------------
// Models
// ---------------------------------------------
const UserModel = require('./models/User.model');
const TripModel = require('./models/Trip.model');
const BookingModel = require('./models/Booking.model');
const ReviewModel = require('./models/Review.model');
const VehicleModel = require('./models/Vehicle.model');
const WilayaModel = require('./models/Wilaya.model');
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
const CheckinController = require('./controllers/checkin.controller');
const TrackController = require('./controllers/track.controller');
const VehicleMediaController = require('./controllers/vehicle-media.controller');
const DriverDocumentsController = require('./controllers/driver-documents.controller');
const SupportController = require('./controllers/support.controller');
const NotificationsController = require('./controllers/notifications.controller');
const TransportController = require('./controllers/transport.controller');

// ---------------------------------------------
// Route Factories
// ---------------------------------------------
const authRoutes = require('./routes/auth.routes');
const tripsRoutes = require('./routes/trips.routes');
const tripRequestsRoutes = require('./routes/trip-requests.routes');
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
const checkinRoutes = require('./routes/checkin.routes');
const trackRoutes = require('./routes/track.routes');
const vehicleMediaRoutes = require('./routes/vehicle-media.routes');
const driverDocumentsRoutes = require('./routes/driver-documents.routes');
const supportRoutes = require('./routes/support.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const transportRoutes = require('./routes/transport.routes');

// =============================================
// App Setup
// =============================================
const app = express();

// Behind Railway's (or any) reverse proxy: trust the first proxy hop so
// req.ip / X-Forwarded-For are read correctly. Required for express-rate-limit
// (otherwise it throws ERR_ERL_UNEXPECTED_X_FORWARDED_FOR on every request).
app.set('trust proxy', 1);

const httpServer = createServer(app);
const db = knex(dbConfig);

// Initialize models
const userModel = new UserModel(db);
const tripModel = new TripModel(db);
const bookingModel = new BookingModel(db);
const reviewModel = new ReviewModel(db);
const vehicleModel = new VehicleModel(db);
const wilayaModel = new WilayaModel(db);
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
            "frame-ancestors": ["'none'"],
        },
    },
}));

// CORS
const corsOptions = {
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
};

const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : [];
const isProduction = process.env.NODE_ENV === 'production';

corsOptions.origin = (origin, callback) => {
    // No Origin header → mobile apps, curl, server-to-server, health checks
    if (!origin) return callback(null, true);
    // Explicit allowlist from CORS_ORIGIN
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // Any Vercel deployment domain (preview + production URLs all end in .vercel.app)
    if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return callback(null, true);
    // Outside production, allow everything (local dev)
    if (!isProduction) return callback(null, true);
    console.warn(`[CORS] blocked origin: ${origin}`);
    return callback(new Error('Not allowed by CORS'));
};
app.use(cors(corsOptions));

// Chargily webhook must receive the RAW body to verify HMAC-SHA256 signature.
// Must be mounted BEFORE express.json — once json() runs, the request stream is consumed.
app.use(`${process.env.API_PREFIX || '/api'}/payments/chargily/webhook`, express.raw({ type: '*/*', limit: '1mb' }));

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));



// Compression
app.use(compression());

// Logging
app.use(morgan(isProduction ? 'combined' : 'dev'));

// General API limiter (applies to ALL /api routes, no exceptions)
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 1500, // increased for frontend polling
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Stricter limiter for write-heavy endpoints
const writeLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 150, // Increased to support chat polling
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please slow down.' },
});
app.use('/api/bookings', writeLimiter);
app.use('/api/chats', writeLimiter);

// Static files — public uploads (avatars, chats, audio, vehicles) served cross-origin
app.use('/uploads/avatars',  express.static(path.join(__dirname, '../uploads/avatars')));
app.use('/uploads/chats',    express.static(path.join(__dirname, '../uploads/chats')));
app.use('/uploads/audio',    express.static(path.join(__dirname, '../uploads/audio')));
app.use('/uploads/vehicles', express.static(path.join(__dirname, '../uploads/vehicles')));

// Sensitive uploads — KYC/CNI/liveness docs are NOT served statically.
// They are encrypted at rest and only readable by admins through the
// authenticated endpoint GET /api/admin/kyc/file/:filename (decrypts on the fly).
app.use('/uploads/verifications', (_req, res) => {
    res.status(403).json({ success: false, message: 'KYC documents are not publicly accessible' });
});

app.use(
    '/uploads/general',
    (_req, res, next) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        next();
    },
    express.static(path.join(__dirname, '../uploads/general'))
);

// =============================================
// Multer Configuration
// =============================================
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let dir = 'uploads/general/';
        if (file.fieldname === 'avatar') dir = 'uploads/avatars/';
        if (file.fieldname.includes('vehicle') || file.fieldname === 'photos' || file.fieldname === 'document') dir = 'uploads/vehicles/';
        if (file.fieldname === 'chat_media') {
            const isAudio = /audio/.test(file.mimetype) || /m4a|mp3|aac|ogg|webm/.test(file.originalname);
            dir = isAudio ? 'uploads/audio/' : 'uploads/chats/';
        }
        if (
            file.fieldname.includes('identity') ||
            file.fieldname.includes('license') ||
            file.fieldname.includes('cin') ||
            file.fieldname.includes('liveness') ||
            file.fieldname.includes('medical') ||
            file.fieldname.includes('portrait') ||
            file.fieldname.includes('selfie') ||
            file.fieldname === 'driver_document'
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
        const audioTypes = /m4a|mp3|aac|ogg|webm|mpeg/;
        const pdfOk = file.mimetype === 'application/pdf' || /\.pdf$/i.test(path.extname(file.originalname));
        // mime OR extension: phone galleries report the original asset's mime
        // (e.g. image/heif) even when the exported file is a re-encoded .jpeg
        const imageOk = imageTypes.test(file.mimetype) || imageTypes.test(path.extname(file.originalname).toLowerCase());
        const videoOk = (videoTypes.test(file.mimetype) || file.mimetype === 'video/mp4') && videoTypes.test(path.extname(file.originalname).toLowerCase());
        const audioOk = file.mimetype.startsWith('audio/') || audioTypes.test(path.extname(file.originalname).toLowerCase().replace('.', ''));
        if (imageOk || videoOk || pdfOk || audioOk) return cb(null, true);
        cb(new Error(`File type not allowed: ${file.mimetype} / ${path.extname(file.originalname)}`));
    },
});

// =============================================
// Controller Initialization (Dependency Injection)
// =============================================
const deps = { db, redis, userModel, tripModel, bookingModel, reviewModel, vehicleModel, wilayaModel, chatModel, upload };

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
const checkinController = new CheckinController(deps);
const trackController = new TrackController(deps);
const vehicleMediaController = new VehicleMediaController(deps);
const driverDocumentsController = new DriverDocumentsController(deps);
const supportController = new SupportController(deps);
const notificationsController = new NotificationsController(deps);
const transportController = new TransportController(deps);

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
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Mount routes
app.use(`${apiPrefix}/auth`, authRoutes(authController));
app.use(`${apiPrefix}/trips`, tripsRoutes(tripsController, db));
app.use(`${apiPrefix}/trip-requests`, tripRequestsRoutes(db));
app.use(`${apiPrefix}/bookings`, bookingsRoutes(bookingsController, db));
app.use(`${apiPrefix}/vehicles`, vehiclesRoutes(vehiclesController, { upload }));
app.use(`${apiPrefix}/vehicles`, vehicleMediaRoutes(vehicleMediaController, { upload }));
app.use(`${apiPrefix}/reviews`, reviewsRoutes(reviewsController));
app.use(`${apiPrefix}/chats`, chatsRoutes(chatsController, { upload }));
app.use(`${apiPrefix}/users`, usersRoutes(usersController, { upload }));
app.use(`${apiPrefix}/driver/documents`, driverDocumentsRoutes(driverDocumentsController, { upload }));
app.use(`${apiPrefix}/driver`, driverRoutes(driverController));
app.use(`${apiPrefix}/admin`, adminRoutes(adminController, vehicleMediaController, driverDocumentsController));
app.use(`${apiPrefix}/payments`, paymentsRoutes(paymentsController));
app.use(`${apiPrefix}/wilayas`, wilayasRoutes(wilayasController));
app.use(`${apiPrefix}/earnings`, earningsRoutes(earningsController));
app.use(`${apiPrefix}/ratings`, ratingsRoutes(ratingsController));
app.use(`${apiPrefix}/rides`, ridesRoutes(ridesController));
app.use(`${apiPrefix}/verification`, verificationRoutes(verificationController, { upload }));
app.use(`${apiPrefix}/checkin`, checkinRoutes(checkinController, { upload }));
app.use(`${apiPrefix}/track`, trackRoutes(trackController));
app.use(`${apiPrefix}/support`, supportRoutes(supportController));
app.use(`${apiPrefix}/notifications`, notificationsRoutes(notificationsController));
app.use(`${apiPrefix}/transport`, transportRoutes(transportController));

// Error handling
app.use(notFoundHandler);
app.use(globalErrorHandler);

// =============================================
// Background Jobs are now handled by BullMQ in src/workers
// =============================================

// =============================================
// Start Server
// =============================================
const PORT = parseInt(process.env.PORT || '8080', 10);

httpServer.listen(PORT, '0.0.0.0', async () => {
    // Start BullMQ workers
    await initWorkers();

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

    // Attach WebSocket server for real-time ride matching
    initWebSocketServer(httpServer, db);

    // Boot the global async Demand Heatmap Clustering engine
    HeatmapService.startBackgroundWorker();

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
