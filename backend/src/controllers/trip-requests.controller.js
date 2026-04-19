const { createTripRequestSchema } = require('../validators/trip-request.validator');
const ResponseUtil = require('../utils/response.util');
const NotificationService = require('../services/notification.service');
const { broadcastToDrivers, emit, emitToRoom } = require('../services/matching.service');

class TripRequestsController {
    constructor(db) {
        this.db = db;
    }

    async create(req, res) {
        try {
            const validation = createTripRequestSchema.safeParse(req.body);
            if (!validation.success) {
                return ResponseUtil.validationError(res, validation.error.format());
            }

            const passengerId = req.user.userId;
            if (req.user.role !== 'passenger') {
                return ResponseUtil.forbidden(res, 'Only passengers can create trip requests');
            }

            const data = validation.data;

            const [request] = await this.db('trip_requests').insert({
                passenger_id: passengerId,
                from_wilaya_code: data.fromWilayaCode,
                to_wilaya_code: data.toWilayaCode,
                date: data.date,
                seats: data.seats,
                time_preference: data.timePreference || 'Matin',
                note: data.note || null,
                status: 'pending'
            }).returning('*');

            // Notify drivers in the departure wilaya via Socket.IO
            if (typeof emitToRoom === 'function') {
                emitToRoom(`requests:${data.fromWilayaCode}`, 'trip_request:new', {
                    requestId: request.id,
                    fromWilayaCode: data.fromWilayaCode,
                    toWilayaCode: data.toWilayaCode,
                    date: data.date
                });
            }

            return ResponseUtil.created(res, request, 'Trip request created successfully');
        } catch (error) {
            console.error('[TripRequestsController.create]', error);
            return ResponseUtil.error(res, 'Failed to create trip request');
        }
    }

    async getAvailable(req, res) {
        try {
            if (req.user.role !== 'driver') {
                return ResponseUtil.forbidden(res, 'Only drivers can view available requests');
            }

            const { from_wilaya_code, to_wilaya_code, date } = req.query;

            let query = this.db('trip_requests')
                .join('users', 'trip_requests.passenger_id', 'users.id')
                .select(
                    'trip_requests.*',
                    'users.first_name as passenger_first_name',
                    'users.last_name as passenger_last_name',
                    'users.avatar_url as passenger_avatar_url',
                    'users.rating_avg as passenger_rating'
                )
                .where('trip_requests.status', 'pending');

            if (from_wilaya_code) query = query.where('trip_requests.from_wilaya_code', parseInt(from_wilaya_code));
            if (to_wilaya_code) query = query.where('trip_requests.to_wilaya_code', parseInt(to_wilaya_code));
            if (date) query = query.where('trip_requests.date', date);

            query = query.orderBy('trip_requests.created_at', 'desc').limit(50);
            const requests = await query;

            return ResponseUtil.success(res, requests);
        } catch (error) {
            console.error('[TripRequestsController.getAvailable]', error);
            return ResponseUtil.error(res, 'Failed to fetch available requests');
        }
    }

    async getMyRequests(req, res) {
        try {
            const passengerId = req.user.userId;

            const requests = await this.db('trip_requests')
                .leftJoin('trips', 'trip_requests.proposed_trip_id', 'trips.id')
                .leftJoin('users', 'trip_requests.proposed_by_driver_id', 'users.id')
                .select(
                    'trip_requests.*',
                    'trips.price_per_seat',
                    'trips.departure_time',
                    'trips.vehicle_id',
                    'users.first_name as driver_first_name',
                    'users.last_name as driver_last_name',
                    'users.avatar_url as driver_avatar_url',
                    'users.rating_avg as driver_rating'
                )
                .where('trip_requests.passenger_id', passengerId)
                .orderBy('trip_requests.created_at', 'desc');

            return ResponseUtil.success(res, requests);
        } catch (error) {
            console.error('[TripRequestsController.getMyRequests]', error);
            return ResponseUtil.error(res, 'Failed to fetch requests');
        }
    }

    async confirm(req, res) {
        try {
            const { id } = req.params;
            const passengerId = req.user.userId;

            const request = await this.db('trip_requests').where({ id, passenger_id: passengerId }).first();

            if (!request) {
                return ResponseUtil.notFound(res, 'Trip request not found');
            }

            if (request.status !== 'trip_proposed' || !request.proposed_trip_id) {
                return ResponseUtil.badRequest(res, 'This request does not have a trip proposal to confirm');
            }

            const trip = await this.db('trips').where({ id: request.proposed_trip_id }).first();
            if (!trip || trip.available_seats < request.seats) {
                return ResponseUtil.badRequest(res, 'Trip is no longer available or does not have enough seats');
            }

            // Transaction: create booking, update trip seats, update request status
            await this.db.transaction(async (trx) => {
                const totalPrice = trip.price_per_seat * request.seats;

                await trx('bookings').insert({
                    trip_id: trip.id,
                    passenger_id: passengerId,
                    num_seats: request.seats,
                    total_price: totalPrice,
                    status: 'pending',
                    payment_status: 'unpaid'
                });

                await trx('trips')
                    .where({ id: trip.id })
                    .decrement('available_seats', request.seats);

                await trx('trip_requests')
                    .where({ id })
                    .update({ status: 'confirmed', updated_at: new Date() });
            });

            // Notify Driver
            await NotificationService.dispatch(this.db, {
                userId: request.proposed_by_driver_id,
                type: 'trip_request_confirmed',
                title: 'Demande confirmée !',
                message: `Le passager a confirmé votre proposition.`,
                data: { tripId: trip.id }
            });

            // Realtime update
            if (typeof emit === 'function') {
                emit(request.proposed_by_driver_id, 'trip_request:confirmed', { requestId: id, tripId: trip.id });
                emit(passengerId, 'trip_request:updated', { requestId: id, status: 'confirmed' });
            }

            return ResponseUtil.success(res, null, 'Trip request confirmed successfully');
        } catch (error) {
            console.error('[TripRequestsController.confirm]', error);
            return ResponseUtil.error(res, 'Failed to confirm request');
        }
    }

    async reject(req, res) {
        try {
            const { id } = req.params;
            const passengerId = req.user.userId;

            const request = await this.db('trip_requests').where({ id, passenger_id: passengerId }).first();

            if (!request) {
                return ResponseUtil.notFound(res, 'Trip request not found');
            }

            if (request.status !== 'trip_proposed') {
                return ResponseUtil.badRequest(res, 'Request is not in proposed state');
            }

            const driverId = request.proposed_by_driver_id;

            await this.db('trip_requests').where({ id }).update({
                status: 'pending',
                proposed_trip_id: null,
                proposed_by_driver_id: null,
                updated_at: new Date()
            });

            // Notify Driver
            await NotificationService.dispatch(this.db, {
                userId: driverId,
                type: 'trip_request_rejected',
                title: 'Proposition refusée',
                message: "Le passager a refusé votre proposition de trajet. La demande est redevenue publique.",
                data: { requestId: id }
            });

            // Emit realtime updates
            if (typeof emit === 'function') {
                emit(passengerId, 'trip_request:updated', { requestId: id, status: 'pending' });
                emit(driverId, 'trip_request:rejected', { requestId: id });
            }

            return ResponseUtil.success(res, null, 'Trip request rejected and reverted to pending');
        } catch (error) {
            console.error('[TripRequestsController.reject]', error);
            return ResponseUtil.error(res, 'Failed to reject request');
        }
    }

    async cancel(req, res) {
        try {
            const { id } = req.params;
            const passengerId = req.user.userId;

            const request = await this.db('trip_requests').where({ id, passenger_id: passengerId }).first();

            if (!request) {
                return ResponseUtil.notFound(res, 'Trip request not found');
            }

            if (request.status === 'confirmed') {
                return ResponseUtil.badRequest(res, 'Cannot cancel a confirmed request from here. Cancel the booking instead.');
            }

            await this.db('trip_requests').where({ id }).update({
                status: 'cancelled',
                updated_at: new Date()
            });
            
            if (typeof emit === 'function') {
                emit(passengerId, 'trip_request:updated', { requestId: id, status: 'cancelled' });
            }

            return ResponseUtil.success(res, null, 'Trip request cancelled');
        } catch (error) {
            console.error('[TripRequestsController.cancel]', error);
            return ResponseUtil.error(res, 'Failed to cancel request');
        }
    }
}

module.exports = TripRequestsController;
