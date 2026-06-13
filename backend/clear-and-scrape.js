/**
 * Clear all transport seed data and run the real scrapers.
 * Run: node clear-and-scrape.js
 */
require('dotenv').config();
const knex = require('knex');
const dbConfig = require('./src/config/database');

const db = knex(dbConfig);

async function main() {
    try {
        // Test connection first
        await db.raw('SELECT 1');
        console.log('✅ Database connected.\n');

        // Clear all existing transport data
        console.log('🗑️  Clearing transport_bookings...');
        const bookingsDeleted = await db('transport_bookings').del();
        console.log(`   Deleted ${bookingsDeleted} bookings`);

        console.log('🗑️  Clearing transport_schedules...');
        const schedulesDeleted = await db('transport_schedules').del();
        console.log(`   Deleted ${schedulesDeleted} schedules`);
        console.log('✅ All seed/static data cleared.\n');

        // Now run the actual scrapers
        const winston = require('winston');
        const logger = winston.createLogger({
            level: 'info',
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.colorize(),
                winston.format.simple()
            ),
            transports: [new winston.transports.Console()],
        });

        // SOGRAL
        let busCount = 0;
        try {
            const { scrapeSogral } = require('./scraper/scrapers/sogral.scraper');
            logger.info('🚌 Running SOGRAL scraper...');
            const busSchedules = await scrapeSogral(logger);
            if (busSchedules && busSchedules.length > 0) {
                for (let i = 0; i < busSchedules.length; i += 100) {
                    const batch = busSchedules.slice(i, i + 100).map(s => ({
                        type: s.type || 'bus',
                        from_city: s.from_city,
                        to_city: s.to_city,
                        from_station: s.from_station || null,
                        to_station: s.to_station || null,
                        departure_time: s.departure_time,
                        arrival_time: s.arrival_time || null,
                        duration_minutes: s.duration_minutes || null,
                        price: s.price || null,
                        company_name: s.company_name || 'SOGRAL',
                        train_class: null,
                        seats_available: s.seats_available || null,
                        is_available: true,
                        scraped_at: new Date().toISOString(),
                        raw_data: JSON.stringify(s.raw_data || {}),
                    }));
                    await db('transport_schedules').insert(batch);
                }
                busCount = busSchedules.length;
            }
            console.log(`\n✅ SOGRAL: ${busCount} bus schedules scraped and saved\n`);
        } catch (err) {
            console.error(`❌ SOGRAL error: ${err.message}\n`);
        }

        // SNTF
        let trainCount = 0;
        try {
            const { scrapeSntf } = require('./scraper/scrapers/sntf.scraper');
            logger.info('🚂 Running SNTF scraper...');
            const trainSchedules = await scrapeSntf(logger);
            if (trainSchedules && trainSchedules.length > 0) {
                for (let i = 0; i < trainSchedules.length; i += 100) {
                    const batch = trainSchedules.slice(i, i + 100).map(s => ({
                        type: 'train',
                        from_city: s.from_city,
                        to_city: s.to_city,
                        from_station: s.from_station || null,
                        to_station: s.to_station || null,
                        departure_time: s.departure_time,
                        arrival_time: s.arrival_time || null,
                        duration_minutes: s.duration_minutes || null,
                        price: s.price || null,
                        company_name: s.company_name || 'SNTF',
                        train_class: s.train_class || null,
                        seats_available: s.seats_available || null,
                        is_available: true,
                        scraped_at: new Date().toISOString(),
                        raw_data: JSON.stringify(s.raw_data || {}),
                    }));
                    await db('transport_schedules').insert(batch);
                }
                trainCount = trainSchedules.length;
            }
            console.log(`\n✅ SNTF: ${trainCount} train schedules scraped and saved\n`);
        } catch (err) {
            console.error(`❌ SNTF error: ${err.message}\n`);
        }

        console.log('═'.repeat(60));
        console.log(`🎉 Done! ${busCount} bus + ${trainCount} trains = ${busCount + trainCount} total`);
        console.log('═'.repeat(60));
    } catch (err) {
        console.error('❌ Fatal error:', err.message);
    } finally {
        await db.destroy();
    }
}

main();
