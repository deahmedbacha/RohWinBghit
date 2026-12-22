const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');
const logger = require('./logger');

// Shared Redis connection for BullMQ
const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
    retryStrategy(times) {
        const delay = Math.min(100 * Math.pow(2, times), 5000);
        logger.warn(`[BullMQ Redis] Reconnecting in ${delay}ms (attempt #${times})`);
        return delay;
    },
});

connection.on('error', (err) => logger.error('[BullMQ Redis] Error', { error: err.message }));
connection.on('connect', () => logger.info('[BullMQ Redis] Connected'));

// Define standard queues
const tripQueue = new Queue('TripQueue', { connection });
const rideCleanupQueue = new Queue('RideCleanupQueue', { connection });
const surgeQueue = new Queue('SurgeQueue', { connection });

module.exports = {
    connection,
    tripQueue,
    rideCleanupQueue,
    surgeQueue,
    Worker,
};
