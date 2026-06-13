/**
 * RohWinBghit Transport Scraper
 * Main entry point — runs SOGRAL and SNTF scrapers on a schedule.
 *
 * On startup: runs immediately, then every 2 hours via node-cron.
 * Results are upserted into the transport_schedules PostgreSQL table.
 */

require('dotenv').config();

const cron = require('node-cron');
const { Pool } = require('pg');
const winston = require('winston');
const path = require('path');

const { scrapeSogral } = require('./scrapers/sogral.scraper');
const { scrapeSntf } = require('./scrapers/sntf.scraper');

// ── Logger ──────────────────────────────────────────────────────────────
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    defaultMeta: { service: 'rohwinbghit-scraper' },
    transports: [
        new winston.transports.File({ filename: path.join(__dirname, 'logs/error.log'), level: 'error' }),
        new winston.transports.File({ filename: path.join(__dirname, 'logs/combined.log') }),
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
            )
        }),
    ],
});

// Ensure logs directory exists
const fs = require('fs');
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

// ── PostgreSQL Pool ─────────────────────────────────────────────────────
const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'rohwinbghit',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    max: 5,
    idleTimeoutMillis: 30000,
});

// ── Save Schedules to DB ────────────────────────────────────────────────
async function saveSchedules(schedules) {
    if (!schedules || schedules.length === 0) {
        logger.info('[DB] No schedules to save');
        return 0;
    }

    const client = await pool.connect();
    let inserted = 0;

    try {
        await client.query('BEGIN');

        for (const s of schedules) {
            try {
                // Upsert: if same type+from+to+departure exists, update it; else insert
                const result = await client.query(`
                    INSERT INTO transport_schedules (
                        type, from_city, to_city, from_station, to_station,
                        departure_time, arrival_time, duration_minutes,
                        price, company_name, train_class, seats_available,
                        is_available, scraped_at, raw_data
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), $14)
                    ON CONFLICT DO NOTHING
                    RETURNING id
                `, [
                    s.type,
                    s.from_city,
                    s.to_city,
                    s.from_station || null,
                    s.to_station || null,
                    s.departure_time,
                    s.arrival_time || null,
                    s.duration_minutes || null,
                    s.price || null,
                    s.company_name || null,
                    s.train_class || null,
                    s.seats_available || null,
                    true,
                    JSON.stringify(s.raw_data || {}),
                ]);

                if (result.rowCount > 0) inserted++;
            } catch (rowErr) {
                logger.warn(`[DB] Failed to insert schedule ${s.from_city} → ${s.to_city}: ${rowErr.message}`);
            }
        }

        // Mark old schedules as unavailable (departure in the past)
        await client.query(`
            UPDATE transport_schedules
            SET is_available = false, updated_at = NOW()
            WHERE departure_time < NOW() AND is_available = true
        `);

        await client.query('COMMIT');
        logger.info(`[DB] Inserted ${inserted} new schedules out of ${schedules.length} total`);
    } catch (err) {
        await client.query('ROLLBACK');
        logger.error(`[DB] Transaction failed: ${err.message}`);
    } finally {
        client.release();
    }

    return inserted;
}

// ── Run All Scrapers ────────────────────────────────────────────────────
async function runAllScrapers() {
    const startTime = Date.now();
    logger.info('═══════════════════════════════════════════════');
    logger.info('🚌🚂 Starting transport schedule scraping...');
    logger.info('═══════════════════════════════════════════════');

    let totalSchedules = 0;

    // 1. SOGRAL (Bus)
    try {
        logger.info('[SOGRAL] Starting bus scraper...');
        const busSchedules = await scrapeSogral(logger);
        const busSaved = await saveSchedules(busSchedules);
        totalSchedules += busSchedules.length;
        logger.info(`[SOGRAL] ✅ Done — ${busSchedules.length} scraped, ${busSaved} saved`);
    } catch (err) {
        logger.error(`[SOGRAL] ❌ Scraper failed: ${err.message}`, { stack: err.stack });
    }

    // 2. SNTF (Train)
    try {
        logger.info('[SNTF] Starting train scraper...');
        const trainSchedules = await scrapeSntf(logger);
        const trainSaved = await saveSchedules(trainSchedules);
        totalSchedules += trainSchedules.length;
        logger.info(`[SNTF] ✅ Done — ${trainSchedules.length} scraped, ${trainSaved} saved`);
    } catch (err) {
        logger.error(`[SNTF] ❌ Scraper failed: ${err.message}`, { stack: err.stack });
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    logger.info('═══════════════════════════════════════════════');
    logger.info(`✅ Scraping complete: ${totalSchedules} total schedules in ${elapsed}s`);
    logger.info('═══════════════════════════════════════════════');
}

// ── Startup ─────────────────────────────────────────────────────────────
async function main() {
    logger.info('🚀 RohWinBghit Transport Scraper starting...');

    // Verify DB connection
    try {
        const client = await pool.connect();
        await client.query('SELECT 1');
        client.release();
        logger.info('[DB] PostgreSQL connection verified ✅');
    } catch (err) {
        logger.error(`[DB] Cannot connect to PostgreSQL: ${err.message}`);
        logger.error('[DB] Retrying in 10 seconds...');
        await new Promise(r => setTimeout(r, 10000));

        try {
            const client = await pool.connect();
            await client.query('SELECT 1');
            client.release();
            logger.info('[DB] PostgreSQL connection verified on retry ✅');
        } catch (retryErr) {
            logger.error(`[DB] Still cannot connect: ${retryErr.message}. Exiting.`);
            process.exit(1);
        }
    }

    // Run immediately on startup
    await runAllScrapers();

    // Schedule: every 2 hours
    cron.schedule('0 */2 * * *', async () => {
        logger.info('[CRON] Scheduled scraping run triggered');
        await runAllScrapers();
    });

    logger.info('[CRON] Scheduled scraping every 2 hours (0 */2 * * *)');
    logger.info('🟢 Scraper running — waiting for next scheduled run...');
}

// Export for manual triggering
module.exports = { runNow: runAllScrapers };

// Run
main().catch(err => {
    logger.error(`Fatal error: ${err.message}`, { stack: err.stack });
    process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    logger.info('SIGTERM received. Shutting down...');
    await pool.end();
    process.exit(0);
});

process.on('SIGINT', async () => {
    logger.info('SIGINT received. Shutting down...');
    await pool.end();
    process.exit(0);
});
