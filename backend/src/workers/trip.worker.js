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

        // No auto-start: the driver starts the trip explicitly after the QR
        // check-in + mutual face verification (POST /trips/:id/start).
        // The 6h auto-complete below remains as a safety net for trips the
        // driver never started or never closed.
        const finishedTrips = await db('trips')
            .whereIn('status', ['active', 'in_progress'])
            .whereRaw("departure_time + interval '6 hours' <= ?", [now])
            .update({ status: 'completed', completed_at: now, updated_at: now })
            .returning('id');
        if (finishedTrips.length > 0) {
            console.log(`[TripWorker] ${finishedTrips.length} trips -> FINISHED`);
            const tripIds = finishedTrips.map((t) => t.id || t);
            // Same booking closure as POST /trips/:id/complete: riders who
            // boarded get 'completed' (unlocks mutual rating), no-shows close.
            await db('bookings')
                .whereIn('trip_id', tripIds)
                .where({ status: 'confirmed' })
                .whereNotNull('checked_in_at')
                .update({ status: 'completed', updated_at: now });
            await db('bookings')
                .whereIn('trip_id', tripIds)
                .where({ status: 'confirmed' })
                .whereNull('checked_in_at')
                .update({ status: 'cancelled', cancel_reason: 'Passager absent au départ (no-show)', updated_at: now });
        }
    } catch (error) {
        console.error('[TripWorker] Error updating trip statuses:', error);
    }
}

tripWorker.on('failed', (job, err) => {
    console.error(`[TripWorker] Job ${job.id} failed:`, err.message);
});

module.exports = tripWorker;
