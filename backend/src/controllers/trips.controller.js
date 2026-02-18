/**
 * Trips Controller
 */
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const { assertTransition, terminalStatuses } = require('../utils/trip-state-machine');

const TRIP_CREATE_FIELDS = [
    'fromWilayaId', 'fromCity', 'fromAddress', 'fromLatitude', 'fromLongitude',
    'toWilayaId', 'toCity', 'toAddress', 'toLatitude', 'toLongitude',
    'departureDate', 'departureTime', 'estimatedArrival', 'distanceKm', 'durationMinutes',
    'availableSeats', 'pricePerSeat', 'totalPrice', 'pricingStrategy', 'vehicleId',
    'luggageAllowed', 'maxLuggageSize', 'smokingAllowed', 'petsAllowed', 'instantBooking',
    'description',
];

const TRIP_UPDATE_FIELDS = [
    'availableSeats', 'pricePerSeat', 'description',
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
                .select(
                    'trips.*',
                    this.db.raw("users.first_name || ' ' || users.last_name as driver_name"),
                    'users.avatar_url',
                    'users.is_verified as driver_verified',
                    'users.status as driver_status'
                )
                .where({
                    'trips.status': 'active',
                    'users.is_active': true,
                })
                .whereIn('users.status', ['active', 'verified'])
                .where('trips.departure_time', '>', new Date());

            if (fromWilayaId) query = query.where('trips.from_wilaya_id', fromWilayaId);
            if (toWilayaId) query = query.where('trips.to_wilaya_id', toWilayaId);
            if (from_city) query = query.where('trips.from_city', 'ILIKE', `%${from_city}%`);
            if (to_city) query = query.where('trips.to_city', 'ILIKE', `%${to_city}%`);
            if (date) query = query.whereRaw('DATE(trips.departure_time) = ?', [date]);

            const totalResult = await query.clone()
                .clearSelect()
                .clearOrder()
                .count('* as count')
                .first();

            const trips = await query
                .limit(parseInt(limit))
                .offset((parseInt(page) - 1) * parseInt(limit))
                .orderBy('trips.departure_time', 'asc');

            const enrichedTrips = trips.map((trip) => ({
                ...trip,
                displayStatus: trip.available_seats > 0 ? 'VISIBLE & BOOKABLE' : 'VISIBLE BUT FULL',
            }));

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

            ResponseUtil.success(res, trips, 'My trips retrieved');
        } catch (error) {
            console.error('Get my trips error:', error);
            ResponseUtil.error(res, 'Failed to get trips');
        }
    };

    getById = async (req, res) => {
        try {
            const trip = await this.db('trips')
                .select(
                    'trips.*',
                    this.db.raw("users.first_name || ' ' || users.last_name as driver_name"),
                    'users.avatar_url',
                    'users.phone as driver_phone',
                    'users.is_verified as driver_verified'
                )
                .join('users', 'trips.driver_id', 'users.id')
                .where({ 'trips.id': req.params.id })
                .first();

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
            const tripData = {
                ...pickAllowedFields(req.body, TRIP_CREATE_FIELDS),
                driverId: req.user.userId,
            };

            const trip = await this.tripModel.create(tripData);
            ResponseUtil.created(res, trip, 'Trip created successfully');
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
            const trip = await this.db('trips')
                .where({ id: req.params.id, driver_id: req.user.userId })
                .first();

            if (!trip) {
                return ResponseUtil.notFound(res, 'Trip not found or unauthorized');
            }

            // Enforce state machine
            assertTransition(trip.status, 'cancelled');

            const [updated] = await this.db('trips')
                .where({ id: req.params.id })
                .update({
                    status: 'cancelled',
                    cancel_reason: req.body.reason,
                    updated_at: new Date(),
                })
                .returning('*');

            ResponseUtil.success(res, updated, 'Trip cancelled successfully');
        } catch (error) {
            if (error.message.startsWith('Invalid trip transition')) {
                return ResponseUtil.badRequest(res, error.message);
            }
            ResponseUtil.error(res, 'Failed to cancel trip');
        }
    };
}

module.exports = TripsController;
