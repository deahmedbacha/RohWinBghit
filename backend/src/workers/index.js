const { connection, tripQueue, rideCleanupQueue, surgeQueue } = require('../config/queue');

// Load workers so they start processing jobs
const workers = [require('./trip.worker'), require('./ride-cleanup.worker'), require('./surge.worker')];

/**
 * Initializes all repeating jobs with BullMQ
 */
async function initWorkers() {
    console.log('--- 🚀 BullMQ Workers Initialized ---');

    // 1. Trip status scheduler (every 2 minutes)
    await tripQueue.add('trip-status-update', {}, {
        repeat: { every: 2 * 60 * 1000 },
        jobId: 'trip-status-update-job' // unique ID to prevent duplicates
    });

    // 2. Orphaned rides cleanup (every 5 minutes)
    await rideCleanupQueue.add('orphaned-rides-cleanup', {}, {
        repeat: { every: 5 * 60 * 1000 },
        jobId: 'orphaned-rides-cleanup-job'
    });

    // 3. Surge pricing computation (every 1 minute)
    await surgeQueue.add('surge-update', {}, {
        repeat: { every: 60 * 1000 },
        jobId: 'surge-update-job'
    });

    console.log('[BullMQ] Scheduled repeating jobs attached.');
}

/** Let running jobs finish, then release the Redis connections (graceful shutdown). */
async function closeWorkers() {
    await Promise.allSettled(workers.map(({ worker }) => worker.close()));
    await Promise.allSettled([tripQueue, rideCleanupQueue, surgeQueue].map((queue) => queue.close()));
    connection.disconnect();
}

module.exports = { initWorkers, closeWorkers };
