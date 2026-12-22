/**
 * Trips Controller
 */
const { isAccountActive } = require('../utils/session.util');
const ResponseUtil = require('../utils/response.util');
const { getPagination } = require('../utils/pagination.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const { assertTransition, terminalStatuses } = require('../utils/trip-state-machine');
const logger = require('../config/logger');
const { broadcastToDrivers } = require('../services/matching.service');
const crypto = require('crypto');

const TRIP_CREATE_FIELDS = [
    'fromWilayaId', 'fromCity', 'fromAddress', 'fromLatitude', 'fromLongitude',
    'toWilayaId', 'toCity', 'toAddress', 'toLatitude', 'toLongitude',
    'departureDate', 'departureTime', 'estimatedArrival', 'distanceKm', 'durationMinutes',
    'availableSeats', 'pricePerSeat', 'totalPrice', 'pricingStrategy', 'vehicleId',
    'luggageAllowed', 'maxLuggageSize', 'smokingAllowed', 'petsAllowed', 'instantBooking',
    'description', 'waypoints', 'tripRequestId'
];

const TRIP_UPDATE_FIELDS = [
    'availableSeats', 'pricePerSeat', 'description',
    'instantBooking', 'smokingAllowed', 'petsAllowed',
];

const MAX_SEATS = 8;

/** Business rule violation whose message is meant for the user. */
class TripRuleError extends Error {
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}

class TripsController {
    constructor({ db, redis, tripModel }) {
        this.db = db;
        this.redis = redis;
        this.tripModel = tripModel;
    }

    search = async (req, res) => {
        try {
            const { fromWilayaId, toWilayaId, from_city, to_city, date, seats } = req.query;
            const { page, limit, offset } = getPagination(req.query);

            let query = this.db('trips')
                .join('users', 'trips.driver_id', 'users.id')
                .leftJoin('vehicles', 'trips.vehicle_id', 'vehicles.id')
                .select(
                    'trips.*',
                    'users.first_name as driver_first_name',
                    'users.last_name as driver_last_name',
                    'users.avatar_url',
                    'users.is_verified as driver_verified',
                    'users.status as driver_status',
                    'vehicles.make as vehicle_make',
                    'vehicles.model as vehicle_model',
                    'vehicles.color as vehicle_color',
                    'vehicles.year as vehicle_year'
                )
                .where({
                    'trips.status': 'active',
                    'users.is_active': true,
                })
                .whereIn('users.status', ['active', 'verified'])
                .where('trips.departure_time', '>', new Date())
                // full trips stay 'active' but must not appear in search
                // (main available_seats is the car's overall minimum capacity)
                .where('trips.available_seats', '>', 0);

            // Waypoint Search Logic: Origin
            if (from_city || fromWilayaId) {
                const db = this.db;
                query = query.where(function (qb) {
                    const subquery = db('trip_waypoints')
                        .select('trip_id')
                        .where(function () {
                            if (from_city) this.where('city_name', 'ILIKE', `%${from_city}%`);
                            if (fromWilayaId) this.orWhere('wilaya_code', String(fromWilayaId).padStart(2, '0'));
                        })
                        .where('available_seats_from_here', '>=', parseInt(seats || 1));

                    if (from_city) qb.where('trips.from_city', 'ILIKE', `%${from_city}%`);
                    if (fromWilayaId) qb.orWhere('trips.from_wilaya_id', parseInt(fromWilayaId));
                    qb.andWhere('trips.available_seats', '>=', parseInt(seats || 1));

                    qb.orWhereIn('trips.id', subquery);
                });
            } else if (seats) {
                query = query.where('trips.available_seats', '>=', parseInt(seats));
            }

            // Waypoint Search Logic: Destination
            if (to_city || toWilayaId) {
                const db = this.db;
                query = query.where(function (qb) {
                    const subquery = db('trip_waypoints')
                        .select('trip_id')
                        .where(function () {
                            if (to_city) this.where('city_name', 'ILIKE', `%${to_city}%`);
                            if (toWilayaId) this.orWhere('wilaya_code', String(toWilayaId).padStart(2, '0'));
                        });

                    if (to_city) qb.where('trips.to_city', 'ILIKE', `%${to_city}%`);
                    if (toWilayaId) qb.orWhere('trips.to_wilaya_id', parseInt(toWilayaId));

                    qb.orWhereIn('trips.id', subquery);
                });
            }

            if (date) query = query.whereRaw('DATE(trips.departure_time) = ?', [date.includes('T') ? date.split('T')[0] : date]);

            const totalResult = await query.clone()
                .clearSelect()
                .clearOrder()
                .count('* as count')
                .first();

            const trips = await query
                .limit(limit)
                .offset(offset)
                .orderBy('trips.departure_time', 'asc');

            const tripIds = trips.map(t => t.id);
            let waypointsMap = {};

            if (tripIds.length > 0) {
                const waypoints = await this.db('trip_waypoints')
                    .whereIn('trip_id', tripIds)
                    .orderBy('stop_order', 'asc');

                waypoints.forEach(wp => {
                    if (!waypointsMap[wp.trip_id]) waypointsMap[wp.trip_id] = [];
                    waypointsMap[wp.trip_id].push({
                        id: wp.id,
                        cityName: wp.city_name,
                        wilayaCode: wp.wilaya_code,
                        stopOrder: wp.stop_order,
                        estimatedArrival: wp.estimated_arrival,
                        stopDurationMinutes: wp.stop_duration_minutes,
                        availableSeatsFromHere: wp.available_seats_from_here,
                        priceFromHere: wp.price_from_here
                    });
                });
            }

            const enrichedTrips = trips.map((trip) => {
                const formatted = this.tripModel.format(trip);
                if (waypointsMap[trip.id]) {
                    formatted.waypoints = waypointsMap[trip.id];
                }

                formatted.displayStatus = trip.available_seats > 0 ? 'VISIBLE & BOOKABLE' : 'VISIBLE BUT FULL';
                formatted.driver = {
                    id: trip.driver_id,
                    firstName: trip.driver_first_name,
                    lastName: trip.driver_last_name,
                    fullName: `${trip.driver_first_name} ${trip.driver_last_name}`,
                    avatarUrl: trip.avatar_url,
                    isVerified: trip.driver_verified,
                    status: trip.driver_status
                };
                if (trip.vehicle_make || trip.vehicle_model) {
                    formatted.vehicle = {
                        id: trip.vehicle_id,
                        make: trip.vehicle_make,
                        model: trip.vehicle_model,
                        color: trip.vehicle_color,
                        year: trip.vehicle_year
                    };
                }
                return formatted;
            });

            ResponseUtil.paginated(res, enrichedTrips, {
                page,
                limit,
                total: parseInt(totalResult?.count || 0),
            });
        } catch (error) {
            logger.error('Trip search error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to search trips');
        }
    };

    myTrips = async (req, res) => {
        try {
            const { status } = req.query;
            const { limit, offset } = getPagination(req.query);
            let query = this.db('trips').where('driver_id', req.user.userId);
            if (status === 'active') {
                // "Actifs" tab covers the whole pre-completion lifecycle:
                // waiting (scheduled/active) and currently driving (in_progress)
                query = query.whereIn('status', ['scheduled', 'active', 'in_progress']);
            } else if (status) {
                query = query.where({ status });
            }

            const trips = await query
                .limit(limit)
                .offset(offset)
                .orderBy('created_at', 'desc');

            const tripIds = trips.map(t => t.id);
            let waypointsMap = {};

            if (tripIds.length > 0) {
                const waypoints = await this.db('trip_waypoints')
                    .whereIn('trip_id', tripIds)
                    .orderBy('stop_order', 'asc');

                waypoints.forEach(wp => {
                    if (!waypointsMap[wp.trip_id]) waypointsMap[wp.trip_id] = [];
                    waypointsMap[wp.trip_id].push({
                        id: wp.id,
                        cityName: wp.city_name,
                        wilayaCode: wp.wilaya_code,
                        stopOrder: wp.stop_order,
                        estimatedArrival: wp.estimated_arrival,
                        stopDurationMinutes: wp.stop_duration_minutes,
                        availableSeatsFromHere: wp.available_seats_from_here,
                        priceFromHere: wp.price_from_here
                    });
                });
            }

            const formattedTrips = trips.map(t => {
                const formatted = this.tripModel.format(t);
                if (waypointsMap[t.id]) {
                    formatted.waypoints = waypointsMap[t.id];
                }
                return formatted;
            });

            ResponseUtil.success(res, formattedTrips, 'My trips retrieved');
        } catch (error) {
            logger.error('Get my trips error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get trips');
        }
    };

    _canSeeDriverPhone = async (trip, user) => {
        if (!user) return false;
        if (user.role === 'admin' || user.userId === trip.driverId) return true;
        const booking = await this.db('bookings')
            .where({ trip_id: trip.id, passenger_id: user.userId })
            .whereIn('status', ['confirmed', 'completed'])
            .first('id');
        return !!booking;
    };

    getById = async (req, res) => {
        try {
            const trip = await this.tripModel.findByIdWithDriver(req.params.id);

            if (!trip) {
                return ResponseUtil.notFound(res, 'Trip not found');
            }
            // The driver's number is for people who actually travel together
            if (!(await this._canSeeDriverPhone(trip, req.user))) trip.driver.phone = null;
            ResponseUtil.success(res, trip, 'Trip retrieved');
        } catch (error) {
            logger.error('Get trip error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get trip');
        }
    };

    create = async (req, res) => {
        try {
            // Eligibility: a driver may only publish with a verified
            // identity AND at least one admin-verified vehicle
            const driver = await this.db('users').where({ id: req.user.userId }).first();
            if (driver?.identity_status !== 'verified') {
                return ResponseUtil.error(res, 'Votre identité doit être vérifiée avant de publier un trajet.', 403,
                    { code: 'IDENTITY_NOT_VERIFIED' });
            }
            const verifiedVehicle = await this.db('vehicles')
                .where({ owner_id: req.user.userId, is_verified: true, is_active: true })
                // the vehicle announced to passengers must itself be a verified one
                .modify((query) => { if (req.body.vehicleId) query.where({ id: req.body.vehicleId }); })
                .whereNull('deleted_at')
                .first();
            if (!verifiedVehicle) {
                return ResponseUtil.error(res, 'Vous devez avoir un véhicule vérifié par un administrateur avant de publier un trajet.', 403,
                    { code: 'NO_VERIFIED_VEHICLE' });
            }

            const safeData = pickAllowedFields(req.body, TRIP_CREATE_FIELDS);
            const { waypoints, tripRequestId, ...tripBaseData } = safeData;

            const tripData = {
                ...tripBaseData,
                driverId: req.user.userId,
            };

            const result = await this.db.transaction(async (trx) => {
                // 0. Answering a passenger request: it must still be open, and
                // this trip must really cover it
                if (tripRequestId) {
                    const request = await trx('trip_requests').where({ id: tripRequestId }).forUpdate().first();
                    if (!request || request.status !== 'pending' || new Date(request.expires_at) <= new Date()) {
                        throw new TripRuleError('REQUEST_UNAVAILABLE', 'Cette demande de trajet n\'est plus disponible.');
                    }
                    if (request.passenger_id === req.user.userId) {
                        throw new TripRuleError('OWN_REQUEST', 'Vous ne pouvez pas répondre à votre propre demande.');
                    }
                    if (request.from_wilaya_code !== tripData.fromWilayaId || request.to_wilaya_code !== tripData.toWilayaId) {
                        throw new TripRuleError('ROUTE_MISMATCH', 'Le trajet ne correspond pas à l\'itinéraire demandé.');
                    }
                    if (tripData.availableSeats < request.seats) {
                        throw new TripRuleError('NOT_ENOUGH_SEATS', 'Le trajet n\'offre pas assez de places pour cette demande.');
                    }
                }

                // 1. Create the main trip
                const trip = await this.tripModel.createWithinTransaction(tripData, trx);

                // 2. Insert waypoints if any exist
                if (waypoints && Array.isArray(waypoints) && waypoints.length > 0) {
                    const wpInserts = waypoints.map(wp => ({
                        trip_id: trip.id,
                        city_name: wp.cityName,
                        wilaya_code: wp.wilayaCode,
                        stop_order: wp.stopOrder,
                        estimated_arrival: wp.estimatedArrival || null,
                        stop_duration_minutes: wp.stopDurationMinutes || 15,
                        available_seats_from_here: trip.seats.total, // Init with total seats
                        price_from_here: wp.priceFromHere,
                        created_at: new Date(),
                        updated_at: new Date()
                    }));

                    await trx('trip_waypoints').insert(wpInserts);

                    trip.waypoints = wpInserts; // attach for response
                }

                if (tripRequestId) {
                    await trx('trip_requests')
                        .where({ id: tripRequestId })
                        .update({ 
                            status: 'trip_proposed', 
                            proposed_trip_id: trip.id, 
                            proposed_by_driver_id: req.user.userId,
                            updated_at: new Date()
                        });
                }

                return trip;
            });

            if (tripRequestId) {
                const request = await this.db('trip_requests').where({ id: tripRequestId }).first();
                if (request) {
                    const NotificationService = require('../services/notification.service');
                    await NotificationService.dispatch(this.db, {
                        userId: request.passenger_id,
                        type: 'trip_request_proposed',
                        title: 'Trajet proposé pour votre demande !',
                        message: `Un conducteur a proposé un trajet pour votre demande vers ${tripBaseData.toCity}.`,
                        data: { tripId: result.id, requestId: tripRequestId }
                    });
                    
                    const { emit } = require('../services/matching.service');
                    if (typeof emit === 'function') {
                        emit(request.passenger_id, 'trip_request:updated', { requestId: tripRequestId, status: 'trip_proposed', tripId: result.id });
                    }
                }
            }

            ResponseUtil.created(res, result, 'Trip created successfully');
        } catch (error) {
            if (error instanceof TripRuleError) {
                return ResponseUtil.error(res, error.message, 400, { code: error.code });
            }
            logger.error('Create trip error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to create trip');
        }
    };

    update = async (req, res) => {
        try {
            const { id } = req.params;
            const safeData = pickAllowedFields(req.body, TRIP_UPDATE_FIELDS);

            const trip = await this.db.transaction(async (trx) => {
                const existing = await trx('trips').where({ id, driver_id: req.user.userId }).forUpdate().first();
                if (!existing) throw new TripRuleError('NOT_FOUND', 'Trip not found or unauthorized');
                // Don't allow updates to completed/cancelled trips
                if (terminalStatuses().includes(existing.status)) {
                    throw new TripRuleError('TERMINAL', `Cannot update a ${existing.status} trip`);
                }

                // `availableSeats` = seats still for sale. Seats already booked stay
                // booked, so the capacity follows and nothing can be sold twice.
                if (safeData.availableSeats !== undefined) {
                    const booked = existing.total_seats - existing.available_seats;
                    const totalSeats = booked + safeData.availableSeats;
                    if (totalSeats < 1 || totalSeats > MAX_SEATS) {
                        throw new TripRuleError('INVALID_SEATS', `Capacité invalide : ${booked} place(s) déjà réservée(s), ${MAX_SEATS} au maximum.`);
                    }
                    safeData.totalSeats = totalSeats;
                    const diff = safeData.availableSeats - existing.available_seats;
                    await trx('trip_waypoints').where({ trip_id: id }).update({
                        available_seats_from_here: trx.raw('GREATEST(0, LEAST(available_seats_from_here + ?, ?))', [diff, totalSeats]),
                        updated_at: new Date(),
                    });
                }
                return this.tripModel.update(id, safeData, trx);
            });

            ResponseUtil.success(res, trip, 'Trip updated successfully');
        } catch (error) {
            if (error instanceof TripRuleError) {
                return error.code === 'NOT_FOUND'
                    ? ResponseUtil.notFound(res, error.message)
                    : ResponseUtil.badRequest(res, error.message);
            }
            logger.error('Update trip error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to update trip');
        }
    };

    delete = async (req, res) => {
        try {
            const { id } = req.params;
            await this.db.transaction(async (trx) => {
                // Same lock as a booking in progress, so none can slip in
                const trip = await trx('trips').where({ id, driver_id: req.user.userId }).forUpdate().first();
                if (!trip) throw new TripRuleError('NOT_FOUND', 'Trip not found or unauthorized');
                if (terminalStatuses().includes(trip.status)) {
                    throw new TripRuleError('TERMINAL', `Cannot delete a ${trip.status} trip`);
                }
                // Deleting would erase paid bookings without refunding them
                if (await trx('bookings').where({ trip_id: id }).first('id')) {
                    throw new TripRuleError('HAS_BOOKINGS', 'Ce trajet a des réservations : annulez-le (POST /api/trips/:id/cancel) pour que les passagers soient remboursés.');
                }
                await trx('trips').where({ id }).del();
            });
            ResponseUtil.success(res, null, 'Trip deleted successfully');
        } catch (error) {
            if (error instanceof TripRuleError) {
                if (error.code === 'NOT_FOUND') return ResponseUtil.notFound(res, error.message);
                if (error.code === 'HAS_BOOKINGS') return ResponseUtil.error(res, error.message, 409, { code: error.code });
                return ResponseUtil.badRequest(res, error.message);
            }
            logger.error('Delete trip error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to delete trip');
        }
    };

    cancel = async (req, res) => {
        try {
            const tripId = req.params.id;
            const driverId = req.user.userId;

            const result = await this.db.transaction(async (trx) => {
                // Fetch the trip without driver_id filter first to distinguish errors
                const trip = await trx('trips')
                    .where({ id: tripId })
                    .forUpdate()
                    .first();

                if (!trip) {
                    throw new Error('TRIP_NOT_FOUND');
                }

                if (trip.driver_id !== driverId) {
                    throw new Error('UNAUTHORIZED_ACTION');
                }

                // Enforce state machine (ensure trip is not already cancelled/completed)
                assertTransition(trip.status, 'cancelled');

                // 1. Update trip status
                const [updatedTrip] = await trx('trips')
                    .where({ id: tripId })
                    .update({
                        status: 'cancelled',
                        cancellation_reason: req.body.reason,
                        updated_at: new Date(),
                    })
                    .returning('*');

                // 2. Find and update all pending/confirmed bookings for this trip
                const toCancel = await trx('bookings')
                    .where({ trip_id: tripId })
                    .whereIn('status', ['pending', 'confirmed'])
                    .forUpdate()
                    .select('*');

                const affectedBookings = await trx('bookings')
                    .where({ trip_id: tripId })
                    .whereIn('status', ['pending', 'confirmed'])
                    .update({
                        status: 'cancelled',
                        cancel_reason: `Trajet annulé par le conducteur: ${req.body.reason || 'Pas de raison spécifiée'}`,
                        updated_at: new Date(),
                    })
                    .returning(['id', 'passenger_id']);

                // Prepaid bookings get their money back
                const { refundPrepaidBooking } = require('../utils/wallet-refund.util');
                for (const b of toCancel) {
                    await refundPrepaidBooking(trx, b, 'Remboursement — trajet annulé par le conducteur');
                }

                return { updatedTrip, affectedBookings };
            });

            // 3. Notify passengers outside of transaction
            const { emit } = require('../services/matching.service');
            const NotificationService = require('../services/notification.service');
            
            if (result.affectedBookings && result.affectedBookings.length > 0) {
                // We use Promise.all to ensure we don't accidentally leak unhandled promises
                // but we catch errors inside so it doesn't break the response
                Promise.all(result.affectedBookings.map(async (booking) => {
                    try {
                        if (typeof emit === 'function') {
                            emit(booking.passenger_id, 'booking:cancelled', {
                                bookingId: booking.id,
                                tripId: tripId,
                                by: 'driver',
                                reason: req.body.reason
                            });
                        }
                    } catch (emitErr) {
                        logger.error('Failed to emit cancellation via WebSocket', { error: emitErr.message, stack: emitErr.stack });
                    }
                    
                    try {
                        await NotificationService.dispatch(this.db, {
                            userId: booking.passenger_id,
                            type: 'trip_cancelled',
                            title: 'Trajet Annulé',
                            message: `Le chauffeur a annulé le trajet. Motif: ${req.body.reason || 'Pas de motif'}`,
                            data: { tripId: tripId },
                            actionUrl: `/passenger/bookings`,
                        });
                    } catch (e) {
                         logger.error('Failed to dispatch cancellation notification', { error: e.message, stack: e.stack });
                    }
                })).catch(err => logger.error('Error in background notification task', { error: err.message, stack: err.stack }));
            }

            ResponseUtil.success(res, result.updatedTrip, 'Trip cancelled successfully');
        } catch (error) {
            logger.error('Cancel trip error', { error: error.message, stack: error.stack });
            if (error.message === 'TRIP_NOT_FOUND') {
                return ResponseUtil.notFound(res, 'Trip not found');
            }
            if (error.message === 'UNAUTHORIZED_ACTION') {
                return ResponseUtil.forbidden(res, 'Unauthorized to cancel this trip');
            }
            if (error.message.startsWith('Invalid trip transition')) {
                return ResponseUtil.badRequest(res, error.message);
            }
            ResponseUtil.error(res, 'Failed to cancel trip', 500);
        }
    };

    /**
     * POST /api/trips/:id/start — driver starts the trip (active → in_progress).
     * Requires at least one passenger checked in via the mutual face
     * verification; confirmed-but-not-checked-in bookings are reported as
     * no-shows (their checked_in_at stays NULL — no status change).
     */
    start = async (req, res) => {
        try {
            const tripId = req.params.id;
            const driverId = req.user.userId;

            const result = await this.db.transaction(async (trx) => {
                const trip = await trx('trips').where({ id: tripId }).forUpdate().first();
                if (!trip) throw new Error('TRIP_NOT_FOUND');
                if (trip.driver_id !== driverId) throw new Error('UNAUTHORIZED_ACTION');

                const driver = await trx('users').where({ id: driverId }).forShare().first();
                if (!isAccountActive(driver) || driver.identity_status !== 'verified') throw new Error('DRIVER_NOT_VERIFIED');

                // A fully-booked trip is stored as 'completed' (full ≠ finished —
                // bookings controller reuses the status to hide it from search).
                // Before departure + 2h that can only mean FULL, so it may start.
                const fullNotDeparted = trip.status === 'completed'
                    && new Date(trip.departure_time).getTime() + 2 * 60 * 60 * 1000 > Date.now();
                assertTransition(fullNotDeparted ? 'active' : trip.status, 'in_progress');

                const confirmed = await trx('bookings')
                    .join('users', 'bookings.passenger_id', 'users.id')
                    .where({ 'bookings.trip_id': tripId, 'bookings.status': 'confirmed' })
                    .select('bookings.id', 'bookings.passenger_id', 'bookings.checked_in_at', 'users.first_name', 'users.last_name');

                const checkedIn = confirmed.filter((b) => b.checked_in_at);
                if (checkedIn.length === 0) throw new Error('NO_CHECKED_IN_PASSENGERS');

                const [updatedTrip] = await trx('trips')
                    .where({ id: tripId })
                    .update({
                        status: 'in_progress',
                        // public share-link token, minted once per trip
                        tracking_token: trip.tracking_token || crypto.randomBytes(24).toString('base64url'),
                        updated_at: new Date(),
                    })
                    .returning('*');

                return { updatedTrip, confirmed, checkedIn };
            });

            // Live-tracking plumbing: cache trip coords for the 2s GPS tick
            // (matching.service) and the passenger list for relaying positions
            try {
                const t = result.updatedTrip;
                const dLat = (Number(t.to_latitude) - Number(t.from_latitude)) * 111000;
                const dLng = (Number(t.to_longitude) - Number(t.from_longitude)) * 111000 * Math.cos((Number(t.from_latitude) || 0) * Math.PI / 180);
                const totalDistM = Math.max(Math.sqrt(dLat * dLat + dLng * dLng), 1);
                await this.redis.set(`rwb:driver:${driverId}:active_trip`, JSON.stringify({
                    tripId,
                    fromLat: Number(t.from_latitude), fromLng: Number(t.from_longitude),
                    toLat: Number(t.to_latitude), toLng: Number(t.to_longitude),
                    totalDistM,
                }), 'EX', 43200);
                const passengerIds = result.confirmed.map((b) => b.passenger_id);
                if (passengerIds.length > 0) {
                    await this.redis.sadd(`rwb:trip:${tripId}:passengers`, ...passengerIds);
                    await this.redis.expire(`rwb:trip:${tripId}:passengers`, 43200);
                }
            } catch (redisErr) {
                logger.error('[Trips] tracking redis setup failed (non-blocking)', { error: redisErr.message });
            }

            const notCheckedIn = result.confirmed
                .filter((b) => !b.checked_in_at)
                .map((b) => ({ bookingId: b.id, passengerName: `${b.first_name} ${b.last_name}` }));

            // Notify all confirmed passengers (fire-and-forget)
            const { emit } = require('../services/matching.service');
            const NotificationService = require('../services/notification.service');
            Promise.all(result.confirmed.map(async (b) => {
                try {
                    emit(b.passenger_id, 'trip:started', { tripId, bookingId: b.id });
                    await NotificationService.dispatch(this.db, {
                        userId: b.passenger_id,
                        type: 'system',
                        title: 'Trajet démarré',
                        message: 'Le conducteur a démarré le trajet.',
                        data: { tripId, bookingId: b.id, kind: 'trip_started' },
                    });
                } catch (e) {
                    logger.error('Trip start notify error', { error: e.message });
                }
            })).catch(() => {});

            ResponseUtil.success(res, {
                trip: result.updatedTrip,
                status: 'in_progress',
                notCheckedIn,
            }, 'Trajet démarré');
        } catch (error) {
            logger.error('Start trip error', { error: error.message, stack: error.stack });
            if (error.message === 'TRIP_NOT_FOUND') {
                return ResponseUtil.notFound(res, 'Trip not found');
            }
            if (error.message === 'UNAUTHORIZED_ACTION') {
                return ResponseUtil.forbidden(res, 'Unauthorized to start this trip');
            }
            if (error.message === 'DRIVER_NOT_VERIFIED') {
                return ResponseUtil.forbidden(res, 'Votre identité doit être vérifiée pour démarrer le trajet.');
            }
            if (error.message === 'NO_CHECKED_IN_PASSENGERS') {
                return ResponseUtil.error(res, 'Aucun passager embarqué — scannez au moins un billet avant de démarrer.', 400, { code: 'NO_CHECKED_IN_PASSENGERS' });
            }
            if (error.message.startsWith('Invalid trip transition')) {
                return ResponseUtil.badRequest(res, error.message);
            }
            ResponseUtil.error(res, 'Failed to start trip', 500);
        }
    };

    /**
     * POST /api/trips/:id/complete — driver ends the trip (in_progress → completed).
     * Checked-in bookings become 'completed' (which unlocks mutual rating via
     * reviews.canReview); confirmed-but-never-boarded bookings are closed as
     * no-shows. Passengers are invited to rate the driver.
     */
    complete = async (req, res) => {
        try {
            const tripId = req.params.id;
            const driverId = req.user.userId;

            const result = await this.db.transaction(async (trx) => {
                const trip = await trx('trips').where({ id: tripId }).forUpdate().first();
                if (!trip) throw new Error('TRIP_NOT_FOUND');
                if (trip.driver_id !== driverId) throw new Error('UNAUTHORIZED_ACTION');

                assertTransition(trip.status, 'completed');

                const [updatedTrip] = await trx('trips')
                    .where({ id: tripId })
                    .update({ status: 'completed', completed_at: new Date(), updated_at: new Date() })
                    .returning('*');

                const completedBookings = await trx('bookings')
                    .where({ trip_id: tripId, status: 'confirmed' })
                    .whereNotNull('checked_in_at')
                    .update({ status: 'completed', updated_at: new Date() })
                    .returning(['id', 'passenger_id']);

                await trx('bookings')
                    .where({ trip_id: tripId, status: 'confirmed' })
                    .whereNull('checked_in_at')
                    .update({
                        status: 'cancelled',
                        cancel_reason: 'Passager absent au départ (no-show)',
                        updated_at: new Date(),
                    });

                await require('../utils/referral.util').rewardTripReferrals(trx, driverId, completedBookings);
                return { updatedTrip, completedBookings };
            });

            // Tear down live-tracking keys (token stays in DB so shared links
            // show the "Bien arrivé" state instead of 404)
            try {
                await this.redis.del(
                    `rwb:driver:${driverId}:active_trip`,
                    `rwb:trip:${tripId}:loc`,
                    `rwb:trip:${tripId}:passengers`,
                );
            } catch (redisErr) {
                logger.error('[Trips] tracking redis cleanup failed', { error: redisErr.message });
            }

            const { emit } = require('../services/matching.service');
            const NotificationService = require('../services/notification.service');
            Promise.all(result.completedBookings.map(async (b) => {
                try {
                    emit(b.passenger_id, 'trip:completed', { tripId, bookingId: b.id });
                    await NotificationService.dispatch(this.db, {
                        userId: b.passenger_id,
                        type: 'system',
                        title: 'Trajet terminé',
                        message: 'Comment s\'est passé votre trajet ? Notez votre conducteur.',
                        data: { tripId, bookingId: b.id, kind: 'trip_completed' },
                    });
                } catch (e) {
                    logger.error('Trip complete notify error', { error: e.message });
                }
            })).catch(() => {});

            ResponseUtil.success(res, {
                trip: result.updatedTrip,
                status: 'completed',
                ratableBookings: result.completedBookings.map((b) => b.id),
            }, 'Trajet terminé');
        } catch (error) {
            logger.error('Complete trip error', { error: error.message, stack: error.stack });
            if (error.message === 'TRIP_NOT_FOUND') return ResponseUtil.notFound(res, 'Trip not found');
            if (error.message === 'UNAUTHORIZED_ACTION') return ResponseUtil.forbidden(res, 'Unauthorized to complete this trip');
            if (error.message.startsWith('Invalid trip transition')) return ResponseUtil.badRequest(res, error.message);
            ResponseUtil.error(res, 'Failed to complete trip', 500);
        }
    };

    /**
     * GET /api/trips/:id/share-link — public live-tracking link.
     * Allowed for the driver or any passenger with a confirmed/completed
     * booking, once the trip is in progress.
     */
    getShareLink = async (req, res) => {
        try {
            const trip = await this.db('trips').where({ id: req.params.id }).first();
            if (!trip) return ResponseUtil.notFound(res, 'Trip not found');

            const uid = req.user.userId;
            let allowed = trip.driver_id === uid;
            if (!allowed) {
                const booking = await this.db('bookings')
                    .where({ trip_id: trip.id, passenger_id: uid })
                    .whereIn('status', ['confirmed', 'completed'])
                    .first();
                allowed = !!booking;
            }
            if (!allowed) return ResponseUtil.forbidden(res, 'Vous ne participez pas à ce trajet.');

            if (!trip.tracking_token || !['in_progress', 'completed'].includes(trip.status)) {
                return ResponseUtil.error(res, 'Le suivi sera disponible une fois le trajet démarré.', 400, { code: 'TRIP_NOT_STARTED' });
            }

            const base = process.env.FRONTEND_URL || process.env.APP_PUBLIC_URL || 'http://localhost:3000';
            ResponseUtil.success(res, {
                url: `${base.replace(/\/$/, '')}/track/${trip.tracking_token}`,
                token: trip.tracking_token,
            }, 'Lien de suivi');
        } catch (error) {
            logger.error('Share link error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get share link');
        }
    };

    /**
     * GET /api/trips/requests?fromWilayaCode=&toWilayaCode=&date=
     * Driver fetches open passenger requests matching their route.
     */
    getRequests = async (req, res) => {
        try {
            const { fromWilayaCode, toWilayaCode, date } = req.query;

            let query = this.db('trip_requests')
                .join('users', 'trip_requests.passenger_id', 'users.id')
                .select(
                    'trip_requests.*',
                    'users.first_name',
                    'users.last_name',
                    'users.avatar_url',
                    'users.rating_avg',
                )
                .where('trip_requests.status', 'pending')
                .where('trip_requests.expires_at', '>', new Date());

            if (fromWilayaCode) query = query.where('trip_requests.from_wilaya_code', fromWilayaCode);
            if (toWilayaCode) query = query.where('trip_requests.to_wilaya_code', toWilayaCode);
            if (date) query = query.where('trip_requests.date', date);

            const requests = await query.orderBy('trip_requests.created_at', 'desc').limit(50);

            const formatted = requests.map(r => ({
                id: r.id,
                fromWilayaCode: r.from_wilaya_code,
                toWilayaCode: r.to_wilaya_code,
                date: r.date,
                seats: r.seats,
                status: r.status,
                createdAt: r.created_at,
                passenger: {
                    id: r.passenger_id,
                    firstName: r.first_name,
                    lastName: r.last_name,
                    avatarUrl: r.avatar_url,
                    rating: parseFloat(r.rating_avg ?? 5),
                },
            }));

            ResponseUtil.success(res, formatted, 'Trip requests retrieved');
        } catch (error) {
            logger.error('Get trip requests error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get trip requests');
        }
    };

    /**
     * POST /api/trips/request
     * Passenger posts a trip request when no driver offers this route.
     * Body: { fromWilayaCode, toWilayaCode, date, seats }
     */
    createRequest = async (req, res) => {
        try {
            const { fromWilayaCode, toWilayaCode, date, seats = 1 } = req.body;
            const passengerId = req.user.userId;

            // Prevent duplicate open requests for the same passenger + route + date
            const existing = await this.db('trip_requests')
                .where({
                    passenger_id: passengerId,
                    from_wilaya_code: fromWilayaCode,
                    to_wilaya_code: toWilayaCode,
                    date,
                    status: 'pending',
                })
                .first();

            if (existing) {
                return ResponseUtil.success(res, existing, 'Demande déjà publiée pour ce trajet');
            }

            const [request] = await this.db('trip_requests')
                .insert({
                    passenger_id: passengerId,
                    from_wilaya_code: fromWilayaCode,
                    to_wilaya_code: toWilayaCode,
                    date,
                    seats,
                    status: 'pending',
                    expires_at: this.db.raw("NOW() + INTERVAL '7 days'"),
                })
                .returning('*');

            // Notify all online drivers of the new request
            const passenger = await this.db('users').where({ id: passengerId }).first();
            broadcastToDrivers('trip_request:new', {
                id: request.id,
                passengerName: passenger?.first_name || 'Passager',
                fromWilayaCode: fromWilayaCode,
                toWilayaCode: toWilayaCode,
                date,
                seats,
            });

            ResponseUtil.created(res, request, 'Demande publiée avec succès');
        } catch (error) {
            logger.error('Create trip request error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to create trip request');
        }
    };
    /**
     * GET /api/trips/heatmap
     * Returns aggregated trip-departure hotspots for the driver heatmap overlay.
     * Uses the `trips` table (which has from_latitude / from_longitude) with a
     * wilaya fallback for rows missing GPS coordinates.
     */
    getHeatmap = async (req, res) => {
        try {
            const rows = await this.db('trips as t')
                .leftJoin('wilayas as w', 't.from_wilaya_id', 'w.code')
                .where('t.status', 'active')
                .where('t.departure_time', '>', this.db.fn.now())
                .where('t.departure_time', '<', this.db.raw("NOW() + INTERVAL '24 hours'"))
                .groupByRaw(`
                    COALESCE(ROUND(CAST(t.from_latitude AS numeric), 2), ROUND(CAST(w.latitude AS numeric), 2)),
                    COALESCE(ROUND(CAST(t.from_longitude AS numeric), 2), ROUND(CAST(w.longitude AS numeric), 2))
                `)
                .select(
                    this.db.raw(`COALESCE(ROUND(CAST(t.from_latitude AS numeric), 2), ROUND(CAST(w.latitude AS numeric), 2)) as latitude`),
                    this.db.raw(`COALESCE(ROUND(CAST(t.from_longitude AS numeric), 2), ROUND(CAST(w.longitude AS numeric), 2)) as longitude`),
                    this.db.raw('COUNT(*)::int as intensity')
                )
                .havingRaw(`
                    COALESCE(ROUND(CAST(t.from_latitude AS numeric), 2), ROUND(CAST(w.latitude AS numeric), 2)) IS NOT NULL
                `);

            const heatmap = rows.map(r => ({
                latitude: parseFloat(r.latitude),
                longitude: parseFloat(r.longitude),
                intensity: r.intensity,
            }));

            ResponseUtil.success(res, heatmap, 'Heatmap data retrieved');
        } catch (error) {
            logger.error('Heatmap error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to fetch heatmap data');
        }
    };
}

module.exports = TripsController;
