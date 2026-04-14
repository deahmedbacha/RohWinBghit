/**
 * Driver Controller
 */
const ResponseUtil = require('../utils/response.util');

class DriverController {
    constructor({ db }) {
        this.db = db;
    }

    /**
     * PATCH /api/driver/status
     * Updates the driver's online status and GPS coordinates.
     * Body: { online: boolean, latitude?: number, longitude?: number }
     */
    updateStatus = async (req, res) => {
        try {
            const driverId = req.user.userId;
            const { online, latitude, longitude } = req.body;

            if (typeof online !== 'boolean') {
                return ResponseUtil.badRequest(res, 'Field "online" (boolean) is required');
            }

            const updates = {
                is_online: online,
                last_seen_at: new Date(),
                updated_at: new Date(),
            };

            if (online && latitude != null && longitude != null) {
                updates.current_latitude = latitude;
                updates.current_longitude = longitude;
            }

            if (!online) {
                updates.current_latitude = null;
                updates.current_longitude = null;
            }

            await this.db('users')
                .where({ id: driverId })
                .update(updates);

            ResponseUtil.success(res, {
                isOnline: online,
                lastSeenAt: updates.last_seen_at,
            }, online ? 'Driver is now online' : 'Driver is now offline');
        } catch (error) {
            console.error('Driver updateStatus error:', error);
            ResponseUtil.error(res, 'Failed to update driver status: ' + error.message);
        }
    };

    getStats = async (req, res) => {
        try {
            const driverId = req.user.userId;

            // Revenue from confirmed bookings
            const revenueResult = await this.db('bookings')
                .join('trips', 'bookings.trip_id', 'trips.id')
                .where('trips.driver_id', driverId)
                .where('bookings.status', 'confirmed')
                .select(this.db.raw('SUM(bookings.total_price) as total_revenue'))
                .first();

            // Trip counts
            const tripsCountResult = await this.db('trips')
                .where('driver_id', driverId)
                .count('* as total_trips')
                .first();

            const completedTripsResult = await this.db('trips')
                .where('driver_id', driverId)
                .where('status', 'completed')
                .count('* as completed_trips')
                .first();

            // Average rating
            const ratingResult = await this.db('reviews')
                .where('reviewee_id', driverId)
                .avg('rating as avg_rating')
                .first();

            // Upcoming trips with booking info — using a JOIN instead of N+1
            const upcomingTrips = await this.db('trips')
                .leftJoin('bookings', 'trips.id', 'bookings.trip_id')
                .where('trips.driver_id', driverId)
                .whereIn('trips.status', ['active', 'scheduled'])
                .groupBy('trips.id')
                .select(
                    'trips.*',
                    this.db.raw("COUNT(CASE WHEN bookings.status = 'pending' THEN 1 END)::int as \"pendingCount\""),
                    this.db.raw("COALESCE(SUM(CASE WHEN bookings.status = 'confirmed' THEN bookings.num_seats ELSE 0 END), 0)::int as \"passengersCount\"")
                )
                .orderBy('trips.departure_time', 'asc')
                .limit(5);

            const totalGross = parseFloat(revenueResult?.total_revenue || 0);
            const totalNet = totalGross * 0.95;

            ResponseUtil.success(res, {
                totalRevenue: totalGross,
                totalNetRevenue: totalNet,
                totalTrips: parseInt(tripsCountResult?.total_trips || 0),
                completedTrips: parseInt(completedTripsResult?.completed_trips || 0),
                avgRating: parseFloat(ratingResult?.avg_rating || 0).toFixed(1),
                upcomingTrips,
            }, 'Driver statistics retrieved');
        } catch (error) {
            console.error('Driver stats error:', error);
            ResponseUtil.error(res, 'Failed to get driver statistics: ' + error.message);
        }
    };

    getTransactions = async (req, res) => {
        try {
            const driverId = req.user.userId;

            const earnings = await this.db('bookings')
                .join('trips', 'bookings.trip_id', 'trips.id')
                .where('trips.driver_id', driverId)
                .where('bookings.status', 'confirmed')
                .select(
                    'bookings.id',
                    'bookings.created_at as date',
                    'trips.from_city',
                    'trips.to_city',
                    'bookings.total_price as amount',
                    this.db.raw("'income' as type"),
                    this.db.raw("'Covoiturage partagé' as category"),
                    this.db.raw("'Complété' as status")
                )
                .orderBy('bookings.created_at', 'desc');

            ResponseUtil.success(res, earnings, 'Driver transactions retrieved');
        } catch (error) {
            console.error('Driver transactions error:', error);
            ResponseUtil.error(res, 'Failed to get transactions: ' + error.message);
        }
    };
}

module.exports = DriverController;
