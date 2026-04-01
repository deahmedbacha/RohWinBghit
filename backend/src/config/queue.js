const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');

// Shared Redis connection for BullMQ
const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
    retryStrategy(times) {
        const delay = Math.min(100 * Math.pow(2, times), 5000);
        console.warn(`[BullMQ Redis] Reconnecting in ${delay}ms (attempt #${times})`);
        return delay;
    },
});

connection.on('error', (err) => console.error('[BullMQ Redis] Error:', err.message));
connection.on('connect', () => console.log('[BullMQ Redis] Connected'));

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
