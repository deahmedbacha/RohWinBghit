const { Worker } = require('bullmq');
const { connection } = require('../config/queue');
const knex = require('knex');
const dbConfig = require('../config/database');
const db = knex(dbConfig);
const redis = require('../config/redis');
const LocationService = require('../services/location.service');

const rideCleanupWorker = new Worker('RideCleanupQueue', async (job) => {
    if (job.name === 'orphaned-rides-cleanup') {
        await cleanupOrphanedRides();
    }
}, { connection });

async function cleanupOrphanedRides() {
    try {
        const now = new Date();

        // ── Bug #1 — in_progress rides without activity for 30 min ──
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
            console.log(`[RideCleanup] ${staleInProgress} stale in_progress rides → CANCELLED`);
        }

        // ── Bug #2 — matched rides without activity for 10 min ──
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
        if (staleMatched && staleMatched.length > 0) {
            console.log(`[RideCleanup] ${staleMatched.length} stale matched rides → CANCELLED`);
            for (const ride of staleMatched) {
                if (ride.driver_id) {
                    try {
                        await LocationService.setAvailable(ride.driver_id);
                        console.log(`[RideCleanup] Driver ${ride.driver_id} freed from 'busy' → 'online'`);
                    } catch (e) { /* ignore */ }
                }
            }
        }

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
                    console.log(`[RideCleanup] Freed stuck busy driver: ${row.driver_id}`);
                }
            } catch (e) { /* ignore */ }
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
            console.log(`[RideCleanup] ${staleSearching} stale searching rides → CANCELLED`);
        }

    } catch (error) {
        console.error('[RideCleanup] Error:', error);
    }
}

rideCleanupWorker.on('failed', (job, err) => {
    console.error(`[RideCleanup] Job ${job.id} failed:`, err.message);
});

module.exports = rideCleanupWorker;
