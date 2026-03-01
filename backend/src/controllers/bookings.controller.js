/**
 * Bookings Controller
 * Includes transaction-based booking creation with row locking to prevent race conditions
 */
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const { emit } = require('../services/matching.service');

const BOOKING_CREATE_FIELDS = ['trip_id', 'num_seats', 'payment_method'];

class BookingsController {
    constructor({ db, bookingModel }) {
        this.db = db;
        this.bookingModel = bookingModel;
    }

    /**
     * Create booking — wrapped in transaction with forUpdate() row lock
     */
    create = async (req, res) => {
        try {
            const safeData = pickAllowedFields(req.body, BOOKING_CREATE_FIELDS);
            const { trip_id, num_seats = 1 } = safeData;

            const result = await this.db.transaction(async (trx) => {
                // Lock the trip row to prevent concurrent overbooking
                const trip = await trx('trips').where({ id: trip_id }).forUpdate().first();

                if (!trip) {
                    throw new Error('TRIP_NOT_FOUND');
                }

                if (trip.status !== 'active') {
                    throw new Error('TRIP_NOT_ACTIVE');
                }

                if (trip.departure_time <= new Date()) {
                    throw new Error('TRIP_DEPARTED');
                }

                // Prevent driver from booking own trip
                if (trip.driver_id === req.user.userId) {
                    throw new Error('SELF_BOOKING');
                }

                if (trip.available_seats < num_seats) {
                    throw new Error('NOT_ENOUGH_SEATS');
                }

                // Atomic seat decrement
                await trx('trips')
                    .where({ id: trip_id })
                    .decrement('available_seats', num_seats);

                // Calculate total price
                const total_price = trip.price_per_seat * num_seats;

                // Insert booking with only safe fields
                const [booking] = await trx('bookings')
                    .insert({
                        trip_id,
                        passenger_id: req.user.userId,
                        num_seats,
                        total_price,
                        status: 'pending',
                        payment_status: 'unpaid',
                        payment_method: safeData.payment_method || null,
                        created_at: new Date(),
                        updated_at: new Date(),
                    })
                    .returning('*');

                return booking;
            });

            // Notify driver in real-time if online
            try {
                const passenger = await this.db('users').where({ id: req.user.userId }).first();
                const trip = await this.db('trips').where({ id: result.trip_id }).first();

                if (trip && passenger) {
                    emit(trip.driver_id, 'booking:new', {
                        bookingId: result.id,
                        tripId: trip.id,
                        passengerName: passenger.first_name,
                        numSeats: result.num_seats,
                        totalPriceDa: result.total_price,
                        fromCity: trip.from_city,
                        toCity: trip.to_city,
                        departureDate: trip.departure_date,
                        departureTime: trip.departure_time
                    });
                }
            } catch (notifyError) {
                console.error('Failed to emit booking notification:', notifyError);
            }

            ResponseUtil.created(res, result, 'Booking created successfully');
        } catch (error) {
            console.error('Create booking error:', error);

            if (error.message === 'TRIP_NOT_FOUND') return ResponseUtil.notFound(res, 'Trip not found');
            if (error.message === 'TRIP_NOT_ACTIVE') return ResponseUtil.badRequest(res, 'Trip is no longer active');
            if (error.message === 'TRIP_DEPARTED') return ResponseUtil.badRequest(res, 'Trip has already departed');
            if (error.message === 'SELF_BOOKING') return ResponseUtil.badRequest(res, 'You cannot book your own trip');
            if (error.message === 'NOT_ENOUGH_SEATS') return ResponseUtil.badRequest(res, 'Not enough seats available on this trip');

            ResponseUtil.error(res, 'Failed to create booking: ' + error.message);
        }
    };

    myBookings = async (req, res) => {
        try {
            const { status, page = 1, limit = 20 } = req.query;
            const bookings = await this.bookingModel.findByPassengerIdWithDetails(req.user.userId, {
                status,
                page: parseInt(page),
                limit: parseInt(limit),
            });
            ResponseUtil.success(res, bookings, 'My bookings retrieved');
        } catch (error) {
            console.error('Get my-bookings error:', error);
            ResponseUtil.error(res, 'Failed to get bookings');
        }
    };

    getByTrip = async (req, res) => {
        try {
            const trip = await this.db('trips').where({ id: req.params.tripId }).first();
            if (!trip) {
                return ResponseUtil.notFound(res, 'Trip not found');
            }

            if (trip.driver_id !== req.user.userId && req.user.role !== 'admin') {
                return ResponseUtil.unauthorized(res, 'Only the driver can see bookings for this trip');
            }

            const bookings = await this.bookingModel.findByTripId(req.params.tripId);
            ResponseUtil.success(res, bookings, 'Trip bookings retrieved');
        } catch (error) {
            console.error('Get trip bookings error:', error);
            ResponseUtil.error(res, 'Failed to get trip bookings');
        }
    };

    getById = async (req, res) => {
        try {
            const booking = await this.bookingModel.findByIdWithDetails(req.params.id);
            if (!booking) {
                return ResponseUtil.notFound(res, 'Booking not found');
            }
            ResponseUtil.success(res, booking, 'Booking retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get booking');
        }
    };

    cancel = async (req, res) => {
        try {
            const result = await this.db.transaction(async (trx) => {
                const booking = await trx('bookings')
                    .where({ id: req.params.id, passenger_id: req.user.userId })
                    .forUpdate()
                    .first();

                if (!booking) {
                    throw new Error('BOOKING_NOT_FOUND');
                }

                // Restore seats if booking was confirmed or pending
                if (['pending', 'confirmed'].includes(booking.status)) {
                    await trx('trips')
                        .where({ id: booking.trip_id })
                        .increment('available_seats', booking.num_seats);
                }

                const [updated] = await trx('bookings')
                    .where({ id: req.params.id })
                    .update({
                        status: 'cancelled',
                        cancel_reason: req.body.reason,
                        updated_at: new Date(),
                    })
                    .returning('*');

                return updated;
            });

            ResponseUtil.success(res, result, 'Booking cancelled successfully');
        } catch (error) {
            if (error.message === 'BOOKING_NOT_FOUND') {
                return ResponseUtil.notFound(res, 'Booking not found or unauthorized');
            }
            ResponseUtil.error(res, 'Failed to cancel booking');
        }
    };

    confirmPayment = async (req, res) => {
        try {
            const [booking] = await this.db('bookings')
                .where({ id: req.params.id, passenger_id: req.user.userId })
                .update({ status: 'confirmed', payment_status: 'paid', updated_at: new Date() })
                .returning('*');

            if (!booking) {
                return ResponseUtil.notFound(res, 'Booking not found or unauthorized');
            }
            ResponseUtil.success(res, booking, 'Payment confirmed');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to confirm payment');
        }
    };

    updateStatus = async (req, res) => {
        try {
            const { status } = req.body;
            const bookingId = req.params.id;

            const result = await this.db.transaction(async (trx) => {
                const booking = await trx('bookings')
                    .join('trips', 'bookings.trip_id', 'trips.id')
                    .where('bookings.id', bookingId)
                    .select(
                        'bookings.*',
                        'trips.driver_id',
                        'trips.available_seats',
                        'trips.total_seats'
                    )
                    .forUpdate()
                    .first();

                if (!booking) throw new Error('BOOKING_NOT_FOUND');
                if (booking.driver_id !== req.user.userId) throw new Error('UNAUTHORIZED');

                const currentStatus = booking.status;
                if (currentStatus === status) return booking;

                const isCurrentReserving = ['pending', 'confirmed'].includes(currentStatus);
                const isNewReserving = ['pending', 'confirmed'].includes(status);

                if (!isCurrentReserving && isNewReserving) {
                    if (booking.available_seats < booking.num_seats) {
                        throw new Error('OVERBOOKING');
                    }
                    await trx('trips')
                        .where({ id: booking.trip_id })
                        .decrement('available_seats', booking.num_seats);
                } else if (isCurrentReserving && !isNewReserving) {
                    const newAvailable = Math.min(booking.available_seats + booking.num_seats, booking.total_seats);
                    await trx('trips')
                        .where({ id: booking.trip_id })
                        .update({ available_seats: newAvailable });
                }

                const [updated] = await trx('bookings')
                    .where({ id: bookingId })
                    .update({ status, updated_at: new Date() })
                    .returning('*');

                return updated;
            });

            ResponseUtil.success(res, result, `Réservation ${status} avec succès`);
        } catch (error) {
            console.error('Update booking status error:', error);

            if (error.message === 'BOOKING_NOT_FOUND') return ResponseUtil.notFound(res, 'Réservation non trouvée');
            if (error.message === 'UNAUTHORIZED') return ResponseUtil.unauthorized(res, 'Seul le conducteur peut modifier ce statut');
            if (error.message === 'OVERBOOKING') return ResponseUtil.badRequest(res, 'Plus assez de places disponibles pour ce trajet');

            ResponseUtil.error(res, 'Échec de la mise à jour : ' + error.message);
        }
    };
}

module.exports = BookingsController;
