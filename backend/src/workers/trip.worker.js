const { Worker } = require('bullmq');
const { connection } = require('../config/queue');
const { db } = require('../config/database'); // pool shared with the HTTP server
const logger = require('../config/logger');
const { refundPrepaidBooking } = require('../utils/wallet-refund.util');
const { emit } = require('../services/matching.service');
const NotificationService = require('../services/notification.service');

const NEVER_STARTED = 'Trajet annulé automatiquement : le conducteur ne l\'a jamais démarré.';

const tripWorker = new Worker('TripQueue', async (job) => {
    switch (job.name) {
        case 'trip-status-update':
            await updateTripStatuses();
            break;
        default:
            logger.warn(`[TripWorker] Unknown job name: ${job.name}`);
    }
}, { connection });

/**
 * Safety net for trips nobody closed, 6h after departure. There is no auto-start:
 * the driver starts the trip explicitly after the check-in (POST /trips/:id/start).
 *   in_progress → the ride took place: completed
 *   active      → the driver never started it: cancelled, passengers refunded
 */
async function updateTripStatuses() {
    const overdue = await db('trips')
        .whereIn('status', ['active', 'in_progress'])
        .whereRaw("departure_time + interval '6 hours' <= NOW()")
        .select('id');

    for (const { id } of overdue) {
        try {
            await closeOverdueTrip(id); // one transaction per trip: a bad row blocks no other
        } catch (error) {
            logger.error('[TripWorker] could not close trip', { tripId: id, error: error.message, stack: error.stack });
        }
    }
}

async function closeOverdueTrip(tripId) {
    const cancelled = await db.transaction(async (trx) => {
        // Status re-read under lock: the driver may be acting at this very moment
        const trip = await trx('trips').where({ id: tripId }).forUpdate().first();
        const now = new Date();

        if (trip?.status === 'in_progress') {
            await trx('trips').where({ id: tripId }).update({ status: 'completed', completed_at: now, updated_at: now });
            // Same booking closure as POST /trips/:id/complete: riders who
            // boarded get 'completed' (unlocks mutual rating), no-shows close.
            const boarded = await trx('bookings').where({ trip_id: tripId, status: 'confirmed' }).whereNotNull('checked_in_at')
                .update({ status: 'completed', updated_at: now }).returning('passenger_id');
            await require('../utils/referral.util').rewardTripReferrals(trx, trip.driver_id, boarded);
            await trx('bookings').where({ trip_id: tripId, status: 'confirmed' }).whereNull('checked_in_at')
                .update({ status: 'cancelled', cancel_reason: 'Passager absent au départ (no-show)', updated_at: now });
            return [];
        }
        if (trip?.status !== 'active') return [];

        const bookings = await trx('bookings').where({ trip_id: tripId }).whereIn('status', ['pending', 'confirmed']).forUpdate();
        await trx('trips').where({ id: tripId })
            .update({ status: 'cancelled', cancellation_reason: NEVER_STARTED, updated_at: now });
        await trx('bookings').where({ trip_id: tripId }).whereIn('status', ['pending', 'confirmed'])
            .update({ status: 'cancelled', cancel_reason: NEVER_STARTED, updated_at: now });
        for (const booking of bookings) {
            await refundPrepaidBooking(trx, booking, 'Remboursement — trajet jamais démarré par le conducteur');
        }
        return bookings;
    });

    for (const booking of cancelled) {
        emit(booking.passenger_id, 'booking:cancelled', { bookingId: booking.id, tripId, by: 'system', reason: NEVER_STARTED });
        await NotificationService.dispatch(db, {
            userId: booking.passenger_id,
            type: 'trip_cancelled',
            title: 'Trajet annulé',
            message: NEVER_STARTED,
            data: { tripId, bookingId: booking.id },
            actionUrl: '/passenger/bookings',
        }).catch((e) => logger.warn('[TripWorker] notification failed', { error: e.message }));
    }
}

tripWorker.on('failed', (job, err) => {
    logger.error(`[TripWorker] Job ${job?.id} failed`, { error: err.message });
});

module.exports = { worker: tripWorker, updateTripStatuses };
