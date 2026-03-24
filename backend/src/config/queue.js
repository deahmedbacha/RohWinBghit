const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');

// Shared Redis connection for BullMQ
const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
});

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
