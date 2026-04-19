/**
 * Trips Controller
 */
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const { assertTransition, terminalStatuses } = require('../utils/trip-state-machine');
const { broadcastToDrivers } = require('../services/matching.service');

const TRIP_CREATE_FIELDS = [
    'fromWilayaId', 'fromCity', 'fromAddress', 'fromLatitude', 'fromLongitude',
    'toWilayaId', 'toCity', 'toAddress', 'toLatitude', 'toLongitude',
    'departureDate', 'departureTime', 'estimatedArrival', 'distanceKm', 'durationMinutes',
    'availableSeats', 'pricePerSeat', 'totalPrice', 'pricingStrategy', 'vehicleId',
    'luggageAllowed', 'maxLuggageSize', 'smokingAllowed', 'petsAllowed', 'instantBooking',
    'description', 'waypoints', 'tripRequestId'
];

const TRIP_UPDATE_FIELDS = [
    'availableSeats', 'totalSeats', 'pricePerSeat', 'description',
    'instantBooking', 'smokingAllowed', 'petsAllowed',
];

class TripsController {
    constructor({ db, tripModel }) {
        this.db = db;
        this.tripModel = tripModel;
    }

    search = async (req, res) => {
        try {
            const { fromWilayaId, toWilayaId, from_city, to_city, date, seats, page = 1, limit = 20 } = req.query;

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
                .where('trips.departure_time', '>', new Date());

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
                .limit(parseInt(limit))
                .offset((parseInt(page) - 1) * parseInt(limit))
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
                page: parseInt(page),
                limit: parseInt(limit),
                total: parseInt(totalResult?.count || 0),
            });
        } catch (error) {
            console.error('Trip search error:', error);
            ResponseUtil.error(res, 'Failed to search trips: ' + error.message);
        }
    };

    myTrips = async (req, res) => {
        try {
            const { status, page = 1, limit = 20 } = req.query;
            let query = this.db('trips').where('driver_id', req.user.userId);
            if (status) query = query.where({ status });

            const trips = await query
                .limit(parseInt(limit))
                .offset((parseInt(page) - 1) * parseInt(limit))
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
            console.error('Get my trips error:', error);
            ResponseUtil.error(res, 'Failed to get trips');
        }
    };

    getById = async (req, res) => {
        try {
            const trip = await this.tripModel.findByIdWithDriver(req.params.id);

            if (!trip) {
                return ResponseUtil.notFound(res, 'Trip not found');
            }
            ResponseUtil.success(res, trip, 'Trip retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get trip');
        }
    };

    create = async (req, res) => {
        try {
            const safeData = pickAllowedFields(req.body, TRIP_CREATE_FIELDS);
            const { waypoints, tripRequestId, ...tripBaseData } = safeData;

            const tripData = {
                ...tripBaseData,
                driverId: req.user.userId,
            };

            const result = await this.db.transaction(async (trx) => {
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
            console.error('Create trip error:', error);
            ResponseUtil.error(res, 'Failed to create trip: ' + error.message);
        }
    };

    update = async (req, res) => {
        try {
            // Don't allow updates to completed/cancelled trips
            const existing = await this.db('trips')
                .where({ id: req.params.id, driver_id: req.user.userId })
                .first();

            if (!existing) {
                return ResponseUtil.notFound(res, 'Trip not found or unauthorized');
            }

            if (terminalStatuses().includes(existing.status)) {
                return ResponseUtil.badRequest(res, `Cannot update a ${existing.status} trip`);
            }

            const safeData = pickAllowedFields(req.body, TRIP_UPDATE_FIELDS);

            // Validation: Cannot reduce totalSeats below reserved count
            if (safeData.totalSeats !== undefined) {
                const reservedSeats = existing.total_seats - existing.available_seats;
                if (safeData.totalSeats < reservedSeats) {
                    return ResponseUtil.badRequest(res, `Impossible de réduire la capacité en dessous du nombre de places déjà réservées (${reservedSeats})`);
                }

                // If increasing capacity, we might need to update available_seats and status
                const seatDiff = safeData.totalSeats - existing.total_seats;
                if (seatDiff > 0) {
                    safeData.availableSeats = existing.available_seats + seatDiff;
                    if (existing.status === 'completed') {
                        safeData.status = 'active';
                    }
                }
            }

            const [trip] = await this.db('trips')
                .where({ id: req.params.id, driver_id: req.user.userId })
                .update({ ...safeData, updated_at: new Date() })
                .returning('*');

            ResponseUtil.success(res, trip, 'Trip updated successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to update trip');
        }
    };

    delete = async (req, res) => {
        try {
            const trip = await this.db('trips')
                .where({ id: req.params.id, driver_id: req.user.userId })
                .first();

            if (!trip) {
                return ResponseUtil.notFound(res, 'Trip not found or unauthorized');
            }

            if (terminalStatuses().includes(trip.status)) {
                return ResponseUtil.badRequest(res, `Cannot delete a ${trip.status} trip`);
            }

            await this.db('trips').where({ id: req.params.id }).del();
            ResponseUtil.success(res, null, 'Trip deleted successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to delete trip');
        }
    };

    cancel = async (req, res) => {
        try {
            const tripId = req.params.id;
            const driverId = req.user.userId;

            const result = await this.db.transaction(async (trx) => {
                const trip = await trx('trips')
                    .where({ id: tripId, driver_id: driverId })
                    .forUpdate()
                    .first();

                if (!trip) {
                    throw new Error('TRIP_NOT_FOUND');
                }

                // Enforce state machine (ensure trip is not already cancelled/completed)
                assertTransition(trip.status, 'cancelled');

                // 1. Update trip status
                const [updatedTrip] = await trx('trips')
                    .where({ id: tripId })
                    .update({
                        status: 'cancelled',
                        cancel_reason: req.body.reason,
                        updated_at: new Date(),
                    })
                    .returning('*');

                // 2. Find and update all pending/confirmed bookings for this trip
                const affectedBookings = await trx('bookings')
                    .where({ trip_id: tripId })
                    .whereIn('status', ['pending', 'confirmed'])
                    .update({
                        status: 'cancelled',
                        cancel_reason: `Trajet annulé par le conducteur: ${req.body.reason || 'Pas de raison spécifiée'}`,
                        updated_at: new Date(),
                    })
                    .returning(['id', 'passenger_id']);

                return { updatedTrip, affectedBookings };
            });

            // 3. Notify passengers outside of transaction
            const { emit } = require('../services/matching.service');
            const NotificationService = require('../services/notification.service');
            
            if (result.affectedBookings && result.affectedBookings.length > 0) {
                result.affectedBookings.forEach(async (booking) => {
                    emit(booking.passenger_id, 'booking:cancelled', {
                        bookingId: booking.id,
                        tripId: tripId,
                        by: 'driver',
                        reason: req.body.reason
                    });
                    
                    try {
                        await NotificationService.dispatch(this.db, {
                            userId: booking.passenger_id,
                            type: 'trip_cancelled',
                            title: 'Trajet Annulé 🚘❌',
                            message: `Le chauffeur a annulé le trajet. Motif: ${req.body.reason || 'Pas de motif'}`,
                            data: { tripId: tripId },
                            actionUrl: `/passenger/bookings`,
                        });
                    } catch (e) {
                         console.error('Failed to dispatch cancellation notification:', e);
                    }
                });
            }

            ResponseUtil.success(res, result.updatedTrip, 'Trip cancelled successfully');
        } catch (error) {
            console.error('Cancel trip error:', error);
            if (error.message === 'TRIP_NOT_FOUND') {
                return ResponseUtil.notFound(res, 'Trip not found or unauthorized');
            }
            if (error.message.startsWith('Invalid trip transition')) {
                return ResponseUtil.badRequest(res, error.message);
            }
            ResponseUtil.error(res, 'Failed to cancel trip');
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
                .where('trip_requests.status', 'open')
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
            console.error('Get trip requests error:', error);
            ResponseUtil.error(res, 'Failed to get trip requests: ' + error.message);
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

            if (!fromWilayaCode || !toWilayaCode || !date) {
                return ResponseUtil.badRequest(res, 'fromWilayaCode, toWilayaCode and date are required');
            }

            // Prevent duplicate open requests for the same passenger + route + date
            const existing = await this.db('trip_requests')
                .where({
                    passenger_id: passengerId,
                    from_wilaya_code: fromWilayaCode,
                    to_wilaya_code: toWilayaCode,
                    date,
                    status: 'open',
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
                    seats: Math.min(Math.max(parseInt(seats) || 1, 1), 8),
                    status: 'open',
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
            console.error('Create trip request error:', error);
            ResponseUtil.error(res, 'Failed to create trip request: ' + error.message);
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
            console.error('Heatmap error:', error);
            ResponseUtil.error(res, 'Failed to fetch heatmap data: ' + error.message);
        }
    };
}

module.exports = TripsController;
