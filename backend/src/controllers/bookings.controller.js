/**
 * Bookings Controller
 * Includes transaction-based booking creation with row locking to prevent race conditions
 */
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const { emit } = require('../services/matching.service');
const NotificationService = require('../services/notification.service');
const { refundWalletBooking } = require('../utils/wallet-refund.util');

const BOOKING_CREATE_FIELDS = ['trip_id', 'num_seats', 'payment_method', 'boarding_waypoint_id'];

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
            const { trip_id, num_seats = 1, boarding_waypoint_id = null } = safeData;

            const result = await this.db.transaction(async (trx) => {
                // LOCK: Lock the trip row to prevent concurrent overbooking
                const trip = await trx('trips').where({ id: trip_id }).forUpdate().first();

                if (!trip) {
                    throw new Error('TRIP_NOT_FOUND');
                }

                // 1. Check Status
                if (trip.status !== 'active') {
                    throw new Error('TRIP_NOT_AVAILABLE'); // Trajet complet ou annulé
                }

                // 2. Check Date
                if (new Date(trip.departure_time) <= new Date()) {
                    throw new Error('TRIP_EXPIRED');
                }

                // 3. Check requested seats validity
                if (num_seats <= 0) {
                    throw new Error('INVALID_SEAT_COUNT');
                }
                if (num_seats > trip.total_seats) {
                    throw new Error('EXCEEDS_TOTAL_CAPACITY');
                }

                // 4. Duplicate Check: One active reservation per passenger
                const existingBooking = await trx('bookings')
                    .where({ trip_id, passenger_id: req.user.userId })
                    .whereIn('status', ['pending', 'confirmed'])
                    .first();

                if (existingBooking) {
                    throw new Error('ALREADY_RESERVED');
                }

                // 5. Prevent driver from booking own trip
                if (String(trip.driver_id) === String(req.user.userId)) {
                    throw new Error('SELF_BOOKING');
                }

                let waypoint = null;
                let bookingPrice = trip.price_per_seat * num_seats;

                // Handle Waypoint logic
                if (boarding_waypoint_id) {
                    // Lock the specific waypoint to prevent race conditions
                    waypoint = await trx('trip_waypoints')
                        .where({ id: boarding_waypoint_id, trip_id })
                        .forUpdate()
                        .first();

                    if (!waypoint) {
                        throw new Error('WAYPOINT_NOT_FOUND');
                    }

                    if (waypoint.available_seats_from_here < num_seats) {
                        throw new Error('NOT_ENOUGH_SEATS_AT_WAYPOINT');
                    }

                    bookingPrice = waypoint.price_from_here * num_seats;

                    // Decrement seats for this waypoint AND all subsequent waypoints
                    await trx('trip_waypoints')
                        .where({ trip_id })
                        .where('stop_order', '>=', waypoint.stop_order)
                        .decrement('available_seats_from_here', num_seats);
                } else {
                    // Check Seat Availability from Origin
                    if (trip.available_seats < num_seats) {
                        throw new Error('NOT_ENOUGH_SEATS');
                    }

                    // Decrement origin seats AND all waypoints since they board at origin
                    await trx('trip_waypoints')
                        .where({ trip_id })
                        .decrement('available_seats_from_here', num_seats);
                }

                // 7. Atomic update: decrement seats on main trip (overall capacity)
                // If they board at origin, it reduces available_seats for sure.
                // If they board at a waypoint, the overall available_seats of the car might technically still be free
                // from origin to waypoint, but for simplicity we decrement the main trip capacity too to handle full booked car.
                // A full trip stays 'active' — search hides it via available_seats > 0.
                // ('completed' is reserved for finished trips; flipping it here put
                // full upcoming trips in the driver's "Terminés" list and broke check-in.)
                const newAvailable = trip.available_seats - num_seats;

                await trx('trips')
                    .where({ id: trip_id })
                    .update({
                        available_seats: Math.max(0, newAvailable),
                        updated_at: new Date()
                    });

                // Calculate total price
                const total_price = trip.price_per_seat * num_seats;

                // Determine booking/payment status based on payment method
                let bookingStatus = 'pending';
                let paymentStatus = 'unpaid';

                // If paying with wallet, deduct balance atomically via the wallets table
                if (safeData.payment_method === 'wallet') {
                    let wallet = await trx('wallets')
                        .where({ user_id: req.user.userId })
                        .forUpdate()
                        .first();

                    if (!wallet) {
                        [wallet] = await trx('wallets')
                            .insert({ user_id: req.user.userId })
                            .returning('*');
                    }

                    const currentBalance = parseFloat(wallet.balance || 0);
                    if (currentBalance < total_price) {
                        throw new Error('INSUFFICIENT_BALANCE');
                    }

                    const newBalance = currentBalance - total_price;
                    await trx('wallets')
                        .where({ id: wallet.id })
                        .update({ balance: newBalance, updated_at: new Date() });

                    // Wallet payments are instant — mark as confirmed and paid
                    bookingStatus = 'confirmed';
                    paymentStatus = 'paid';

                    // Defer the transaction log until after we know the booking id
                    safeData.__walletDebit = { walletId: wallet.id, amount: total_price, newBalance };
                }

                // Insert booking — or REACTIVATE a previous row for this
                // (passenger, trip). The unique constraint (passenger_id, trip_id)
                // spans all statuses, so a passenger who cancelled/was rejected
                // earlier already has a row; we update it instead of inserting a
                // duplicate (which would throw a raw constraint error). The
                // pending/confirmed duplicate is already blocked above
                // (ALREADY_RESERVED), so any prior row here is terminal.
                const priorBooking = await trx('bookings')
                    .where({ trip_id, passenger_id: req.user.userId })
                    .first();

                const bookingFields = {
                    num_seats,
                    total_price,
                    boarding_waypoint_id: safeData.boarding_waypoint_id || null,
                    status: bookingStatus,
                    payment_status: paymentStatus,
                    payment_method: safeData.payment_method || 'cash',
                    checkin_token: null,
                    checked_in_at: null,
                    updated_at: new Date(),
                };

                let booking;
                if (priorBooking) {
                    [booking] = await trx('bookings')
                        .where({ id: priorBooking.id })
                        .update(bookingFields)
                        .returning('*');
                } else {
                    [booking] = await trx('bookings')
                        .insert({
                            trip_id,
                            passenger_id: req.user.userId,
                            ...bookingFields,
                            created_at: new Date(),
                        })
                        .returning('*');
                }

                // Record the wallet transaction now that we have a booking id
                if (safeData.__walletDebit) {
                    await trx('wallet_transactions').insert({
                        wallet_id: safeData.__walletDebit.walletId,
                        type: 'booking_debit',
                        amount: -safeData.__walletDebit.amount,
                        balance_after: safeData.__walletDebit.newBalance,
                        description: `Réservation ${trip.from_city} → ${trip.to_city}`,
                        reference_id: booking.id,
                        reference_type: 'booking',
                    });
                }

                return booking;
            });

            // Notify driver in real-time if online + persist notification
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

                    // Persist notification for the driver
                    await NotificationService.dispatch(this.db, {
                        userId: trip.driver_id,
                        type: 'booking_new',
                        title: 'Nouvelle réservation',
                        message: `${passenger.first_name} a réservé ${result.num_seats} place(s) pour ${trip.from_city} → ${trip.to_city}`,
                        data: { bookingId: result.id, tripId: trip.id },
                        actionUrl: `/driver/trips/${trip.id}`,
                    });

                    // Persist notification for the passenger (confirmation)
                    await NotificationService.dispatch(this.db, {
                        userId: req.user.userId,
                        type: 'booking_confirmed',
                        title: 'Réservation confirmée',
                        message: `Votre réservation de ${result.num_seats} place(s) pour ${trip.from_city} → ${trip.to_city} a été enregistrée.`,
                        data: { bookingId: result.id, tripId: trip.id },
                        actionUrl: `/passenger/bookings`,
                    });
                }
            } catch (notifyError) {
                console.error('Failed to emit booking notification:', notifyError);
            }

            ResponseUtil.created(res, result, 'Booking created successfully');
        } catch (error) {
            console.error('Create booking error:', error);

            if (error.message === 'WAYPOINT_NOT_FOUND') return ResponseUtil.badRequest(res, 'Arrêt introuvable');
            if (error.message === 'NOT_ENOUGH_SEATS_AT_WAYPOINT') return ResponseUtil.badRequest(res, 'Pas assez de places disponibles depuis cet arrêt');
            if (error.message === 'TRIP_NOT_FOUND') return ResponseUtil.notFound(res, 'Trajet introuvable');
            if (error.message === 'TRIP_NOT_AVAILABLE') return ResponseUtil.badRequest(res, 'Ce trajet est déjà complet ou n\'est plus disponible');
            if (error.message === 'TRIP_NOT_ACTIVE') return ResponseUtil.badRequest(res, 'Trip is no longer active');
            if (error.message === 'TRIP_DEPARTED') return ResponseUtil.badRequest(res, 'Trip has already departed');
            if (error.message === 'TRIP_EXPIRED') return ResponseUtil.badRequest(res, 'Ce trajet a déjà démarré ou est expiré');
            if (error.message === 'INVALID_SEAT_COUNT') return ResponseUtil.badRequest(res, 'Nombre de places invalide');
            if (error.message === 'EXCEEDS_TOTAL_CAPACITY') return ResponseUtil.badRequest(res, 'La demande dépasse la capacité totale du véhicule');
            if (error.message === 'ALREADY_RESERVED') return ResponseUtil.badRequest(res, 'Vous avez déjà une réservation active pour ce trajet');
            if (error.message === 'NOT_ENOUGH_SEATS') return ResponseUtil.badRequest(res, 'Pas assez de places disponibles pour votre demande');
            if (error.message === 'SELF_BOOKING') return ResponseUtil.badRequest(res, 'Vous ne pouvez pas réserver votre propre trajet');
            if (error.message === 'INSUFFICIENT_BALANCE') return ResponseUtil.badRequest(res, 'Solde insuffisant pour effectuer cette réservation');

            ResponseUtil.error(res, 'Une erreur est survenue lors de la réservation : ' + error.message);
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

                if (booking.status === 'cancelled') {
                    return booking; // Already cancelled
                }

                // Status Check: Can only cancel pending or confirmed
                const wasActive = ['pending', 'confirmed'].includes(booking.status);

                // 1. Mark Booking as Cancelled
                const [updated] = await trx('bookings')
                    .where({ id: req.params.id })
                    .update({
                        status: 'cancelled',
                        cancel_reason: req.body.reason || 'Annulation passager',
                        updated_at: new Date(),
                    })
                    .returning('*');

                // 2. Restore Seats on Trip and Waypoints
                if (wasActive) {
                    const trip = await trx('trips').where({ id: booking.trip_id }).forUpdate().first();
                    if (trip) {
                        const newAvailable = Math.min(trip.available_seats + booking.num_seats, trip.total_seats);
                        // If it was completed, it becomes active again since seats are restored
                        const newStatus = trip.status === 'completed' ? 'active' : trip.status;

                        await trx('trips')
                            .where({ id: booking.trip_id })
                            .update({
                                available_seats: newAvailable,
                                status: newStatus,
                                updated_at: new Date()
                            });

                        // Restore seats on waypoints
                        if (booking.boarding_waypoint_id) {
                            const waypoint = await trx('trip_waypoints').where({ id: booking.boarding_waypoint_id }).first();
                            if (waypoint) {
                                await trx('trip_waypoints')
                                    .where({ trip_id: booking.trip_id })
                                    .where('stop_order', '>=', waypoint.stop_order)
                                    .increment('available_seats_from_here', booking.num_seats);
                            }
                        } else {
                            await trx('trip_waypoints')
                                .where({ trip_id: booking.trip_id })
                                .increment('available_seats_from_here', booking.num_seats);
                        }
                    }
                }

                // Wallet-paid booking → money back to the wallet
                await refundWalletBooking(trx, booking, 'Remboursement — annulation de la réservation');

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
                        'bookings.id',
                        'bookings.passenger_id',
                        'bookings.status',
                        'bookings.num_seats',
                        'bookings.trip_id',
                        'bookings.payment_method',
                        'bookings.payment_status',
                        'bookings.total_price',
                        'trips.driver_id',
                        'trips.available_seats',
                        'trips.total_seats'
                    )
                    .forUpdate()
                    .first();

                if (!booking) throw new Error('BOOKING_NOT_FOUND');

                // Use loose equality or String() to avoid issues if one is Int and other is UUID string
                if (String(booking.driver_id) !== String(req.user.userId)) {
                    throw new Error('UNAUTHORIZED');
                }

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
                    .update({
                        status,
                        updated_at: new Date()
                    })
                    .returning('*');

                // Driver rejected/cancelled a wallet-paid booking → refund
                if (['cancelled', 'rejected'].includes(status)) {
                    await refundWalletBooking(trx, booking, 'Remboursement — réservation refusée par le conducteur');
                }

                return updated;
            });

            ResponseUtil.success(res, result, `Réservation ${status} avec succès`);

            // Notify passenger in real-time + persist notification
            try {
                const { emit } = require('../services/matching.service');
                const pId = result.passenger_id;

                if (pId) {
                    const eventName = status === 'confirmed' ? 'booking:confirmed' :
                        status === 'cancelled' ? 'booking:cancelled' : 'booking:updated';

                    emit(pId, eventName, {
                        bookingId: result.id,
                        tripId: result.trip_id,
                        status: result.status
                    });

                    // Persist notification for passenger
                    const trip = await this.db('trips').where({ id: result.trip_id }).first();
                    const notifType = status === 'confirmed' ? 'booking_confirmed' :
                        status === 'cancelled' ? 'booking_cancelled' : 'system';
                    const notifTitle = status === 'confirmed' ? 'Réservation confirmée ✓' :
                        status === 'cancelled' ? 'Réservation annulée' : 'Mise à jour réservation';
                    const notifMessage = status === 'confirmed'
                        ? `Votre réservation pour ${trip?.from_city || ''} → ${trip?.to_city || ''} a été confirmée par le conducteur.`
                        : status === 'cancelled'
                            ? `Votre réservation pour ${trip?.from_city || ''} → ${trip?.to_city || ''} a été annulée.`
                            : `Votre réservation a été mise à jour (${status}).`;

                    await NotificationService.dispatch(this.db, {
                        userId: pId,
                        type: notifType,
                        title: notifTitle,
                        message: notifMessage,
                        data: { bookingId: result.id, tripId: result.trip_id },
                        actionUrl: `/passenger/bookings`,
                    });
                }
            } catch (notifyError) {
                console.error('Failed to notify passenger of status update:', notifyError);
            }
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
