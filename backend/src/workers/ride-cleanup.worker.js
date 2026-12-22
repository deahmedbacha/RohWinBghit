const { Worker } = require('bullmq');
const { connection } = require('../config/queue');
const { db } = require('../config/database'); // pool shared with the HTTP server
const logger = require('../config/logger');
const LocationService = require('../services/location.service');
const { emit } = require('../services/matching.service');

const HEARTBEAT_STALE_MS = 30 * 60 * 1000;
const MAX_RIDE_MS = 4 * 60 * 60 * 1000;

const rideCleanupWorker = new Worker('RideCleanupQueue', async (job) => {
    if (job.name === 'orphaned-rides-cleanup') {
        await cleanupOrphanedRides();
    }
}, { connection });

/** Cancel one ride if it is still in the given state, free its driver, tell both sides. */
async function cancelRide(ride, reason) {
    const updated = await db('rides')
        .where({ id: ride.id, status: ride.status })
        .update({ status: 'cancelled', cancelled_by: 'system', cancel_reason: reason, updated_at: new Date() });
    if (!updated) return; // moved on in the meantime

    if (ride.driver_id) {
        await LocationService.releaseFromRide(ride.driver_id)
            .catch((e) => logger.warn('[RideCleanup] driver not released', { error: e.message }));
        emit(ride.driver_id, 'ride:cancelled', { rideId: ride.id, by: 'system', reason });
    }
    emit(ride.passenger_id, 'ride:cancelled', { rideId: ride.id, by: 'system', reason });
    logger.info('[RideCleanup] ride cancelled', { rideId: ride.id, from: ride.status });
}

/**
 * A ride under way is only abandoned when the driver's phone went silent. The
 * row itself is not updated while driving, so `updated_at` says nothing.
 */
async function isAbandoned(ride) {
    const startedAt = new Date(ride.started_at || ride.updated_at).getTime();
    if (Date.now() - startedAt > MAX_RIDE_MS) return true;
    const lastSeen = await LocationService.getLastSeen(ride.driver_id);
    return Date.now() - Math.max(lastSeen || 0, startedAt) > HEARTBEAT_STALE_MS;
}

async function cleanupOrphanedRides() {
    const columns = ['id', 'status', 'driver_id', 'passenger_id', 'started_at', 'updated_at'];
    const stale = (statuses, interval) => db('rides')
        .whereIn('status', statuses)
        .where('updated_at', '<', db.raw(`NOW() - INTERVAL '${interval}'`))
        .select(columns);

    const cancelAll = async (rides, reason, condition = async () => true) => {
        for (const ride of rides) {
            try {
                // If Redis is down the check throws and the ride is left alone
                if (await condition(ride)) await cancelRide(ride, reason);
            } catch (error) {
                logger.error('[RideCleanup] error', { rideId: ride.id, error: error.message });
            }
        }
    };

    await cancelAll(await stale(['in_progress'], '30 minutes'), 'Course annulée automatiquement — chauffeur injoignable.', isAbandoned);
    await cancelAll(await stale(['matched', 'driver_arriving'], '10 minutes'), 'Course annulée automatiquement — match expiré.');
    await cancelAll(await stale(['searching'], '3 minutes'), 'Aucun chauffeur disponible.');
}

rideCleanupWorker.on('failed', (job, err) => {
    logger.error(`[RideCleanup] Job ${job?.id} failed`, { error: err.message });
});

module.exports = { worker: rideCleanupWorker, cleanupOrphanedRides };
