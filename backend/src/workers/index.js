const { connection, tripQueue, rideCleanupQueue, surgeQueue } = require('../config/queue');
const logger = require('../config/logger');

// Load workers so they start processing jobs
const workers = [require('./trip.worker'), require('./ride-cleanup.worker'), require('./surge.worker')];

const SCHEDULES = [
    { queue: tripQueue, id: 'trip-status-update', every: 2 * 60 * 1000 },
    { queue: rideCleanupQueue, id: 'orphaned-rides-cleanup', every: 5 * 60 * 1000 },
    { queue: surgeQueue, id: 'surge-update', every: 60 * 1000 },
];

/** Register the repeating jobs. Safe to call on every boot: each id exists once. */
async function initWorkers() {
    for (const { queue, id, every } of SCHEDULES) {
        // Schedules written by BullMQ 5 have another key and would run alongside
        const existing = await queue.getJobSchedulers();
        await Promise.all(existing.filter(({ key }) => key !== id).map(({ key }) => queue.removeJobScheduler(key)));
        await queue.upsertJobScheduler(id, { every }, { name: id });
    }
    logger.info('[BullMQ] Repeating jobs scheduled');
}

/** Let running jobs finish, then release the Redis connections (graceful shutdown). */
async function closeWorkers() {
    await Promise.allSettled(workers.map(({ worker }) => worker.close()));
    await Promise.allSettled([tripQueue, rideCleanupQueue, surgeQueue].map((queue) => queue.close()));
    connection.disconnect();
}

module.exports = { initWorkers, closeWorkers };
