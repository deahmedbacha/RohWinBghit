const { Worker } = require('bullmq');
const { connection } = require('../config/queue');
const knex = require('knex');
const dbConfig = require('../config/database');
const db = knex(dbConfig);

const tripWorker = new Worker('TripQueue', async (job) => {
    switch (job.name) {
        case 'trip-status-update':
            await updateTripStatuses();
            break;
        default:
            console.warn(`[TripWorker] Unknown job name: ${job.name}`);
    }
}, { connection });

async function updateTripStatuses() {
    try {
        const now = new Date();

        const started = await db('trips')
            .where('status', 'active')
            .where('departure_time', '<=', now)
            .update({ status: 'in_progress', updated_at: now });
        if (started > 0) console.log(`[TripWorker] ${started} trips -> IN_PROGRESS`);

        const finished = await db('trips')
            .whereIn('status', ['active', 'in_progress'])
            .whereRaw("departure_time + interval '6 hours' <= ?", [now])
            .update({ status: 'completed', updated_at: now });
        if (finished > 0) console.log(`[TripWorker] ${finished} trips -> FINISHED`);
    } catch (error) {
        console.error('[TripWorker] Error updating trip statuses:', error);
    }
}

tripWorker.on('failed', (job, err) => {
    console.error(`[TripWorker] Job ${job.id} failed:`, err.message);
});

module.exports = tripWorker;
