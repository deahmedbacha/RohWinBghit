/**
 * Admin Controller
 */
const ResponseUtil = require('../utils/response.util');

class AdminController {
    constructor({ db, userModel, tripModel, vehicleModel }) {
        this.db = db;
        this.userModel = userModel;
        this.tripModel = tripModel;
        this.vehicleModel = vehicleModel;
    }

    getStats = async (req, res) => {
        try {
            const userStats = await this.userModel.getStatistics();
            const tripStats = await this.tripModel.getStatistics();

            ResponseUtil.success(res, {
                users: {
                    total: parseInt(userStats?.total_users || 0),
                    passengers: parseInt(userStats?.passengers || 0),
                    drivers: parseInt(userStats?.drivers || 0),
                    admins: parseInt(userStats?.admins || 0),
                    verified: parseInt(userStats?.verified_users || 0),
                    new30d: parseInt(userStats?.new_users_30d || 0),
                },
                trips: {
                    total: parseInt(tripStats?.total_trips || 0),
                    scheduled: parseInt(tripStats?.scheduled || 0),
                    inProgress: parseInt(tripStats?.in_progress || 0),
                    completed: parseInt(tripStats?.completed || 0),
                    cancelled: parseInt(tripStats?.cancelled || 0),
                    today: parseInt(tripStats?.today_trips || 0),
                    revenue: parseFloat(tripStats?.total_revenue || 0),
                },
                summary: {
                    totalUsers: parseInt(userStats?.total_users || 0),
                    totalTrips: parseInt(tripStats?.total_trips || 0),
                    activeTrips: parseInt(tripStats?.scheduled || 0) + parseInt(tripStats?.in_progress || 0),
                    revenue: parseFloat(tripStats?.total_revenue || 0),
                },
            }, 'Admin statistics retrieved');
        } catch (error) {
            console.error('Stats error:', error);
            ResponseUtil.error(res, 'Failed to get admin statistics: ' + error.message);
        }
    };

    getUsers = async (req, res) => {
        try {
            const { query, role, limit = 50, offset = 0 } = req.query;
            let users;

            if (query) {
                users = await this.userModel.search(query, { limit, offset });
            } else if (role) {
                users = await this.userModel.findByRole(role, { limit, offset });
            } else {
                users = await this.db('users')
                    .select('id', 'first_name', 'last_name', 'email', 'phone', 'role', 'is_verified', 'is_active', 'created_at')
                    .where({ is_active: true })
                    .orderBy('created_at', 'desc')
                    .limit(limit)
                    .offset(offset);

                users = users.map((u) => ({
                    id: u.id,
                    firstName: u.first_name,
                    lastName: u.last_name,
                    fullName: `${u.first_name} ${u.last_name}`,
                    email: u.email,
                    phone: u.phone,
                    role: u.role,
                    isVerified: u.is_verified,
                    isActive: u.is_active,
                    createdAt: u.created_at,
                }));
            }

            ResponseUtil.success(res, users, 'Users retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get users: ' + error.message);
        }
    };

    updateUserRole = async (req, res) => {
        try {
            const { role } = req.body;
            if (!['passenger', 'driver', 'admin'].includes(role)) {
                return ResponseUtil.badRequest(res, 'Invalid role');
            }

            const [user] = await this.db('users')
                .where({ id: req.params.id })
                .update({ role, updated_at: new Date() })
                .returning(['id', 'first_name', 'last_name', 'email', 'role']);

            ResponseUtil.success(res, user, 'User role updated');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to update user role');
        }
    };

    verifyUser = async (req, res) => {
        try {
            const [user] = await this.db('users')
                .where({ id: req.params.id })
                .update({
                    is_verified: true,
                    verification_status: 'approved',
                    email_verified_at: new Date(),
                    verified_at: new Date(),
                    updated_at: new Date()
                })
                .returning(['id', 'first_name', 'last_name', 'email', 'is_verified', 'verification_status']);

            ResponseUtil.success(res, user, 'User verified');
        } catch (error) {
            console.error('Verify user error:', error);
            ResponseUtil.error(res, 'Failed to verify user');
        }
    };

    rejectUser = async (req, res) => {
        try {
            const { reason } = req.body;
            const [user] = await this.db('users')
                .where({ id: req.params.id })
                .update({
                    is_verified: false,
                    verification_status: 'rejected',
                    verification_notes: reason,
                    updated_at: new Date()
                })
                .returning(['id', 'first_name', 'last_name', 'email', 'is_verified', 'verification_status']);

            ResponseUtil.success(res, user, 'User verification rejected');
        } catch (error) {
            console.error('Reject user error:', error);
            ResponseUtil.error(res, 'Failed to reject user');
        }
    };

    getVehicles = async (req, res) => {
        try {
            const { status } = req.query;
            let query = this.db('vehicles')
                .join('users', 'vehicles.owner_id', 'users.id')
                .where('vehicles.is_active', true)
                .select(
                    'vehicles.*',
                    'users.first_name as owner_first_name',
                    'users.last_name as owner_last_name'
                );

            if (status === 'pending') {
                query = query.where('vehicles.is_verified', false);
            }

            const vehicles = await query.orderBy('vehicles.created_at', 'desc');

            const formatted = vehicles.map((v) => {
                const f = this.vehicleModel.format(v);
                return { ...f, ownerName: `${v.owner_first_name} ${v.owner_last_name}` };
            });

            ResponseUtil.success(res, formatted, 'Vehicles retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get vehicles: ' + error.message);
        }
    };

    verifyVehicle = async (req, res) => {
        try {
            const [vehicle] = await this.db('vehicles')
                .where({ id: req.params.id })
                .update({ is_verified: true, verified_at: new Date(), updated_at: new Date() })
                .returning('*');

            if (!vehicle) {
                return ResponseUtil.notFound(res, 'Vehicle not found');
            }

            ResponseUtil.success(res, this.vehicleModel.format(vehicle), 'Vehicle verified successfully');
        } catch (error) {
            console.error('Vehicle verify error:', error);
            ResponseUtil.error(res, 'Failed to verify vehicle: ' + error.message);
        }
    };

    rejectVehicle = async (req, res) => {
        try {
            const [vehicle] = await this.db('vehicles')
                .where({ id: req.params.id })
                .update({ is_verified: false, is_active: false, updated_at: new Date() })
                .returning('*');

            if (!vehicle) {
                return ResponseUtil.notFound(res, 'Vehicle not found');
            }

            ResponseUtil.success(res, this.vehicleModel.format(vehicle), 'Vehicle rejected and deactivated');
        } catch (error) {
            console.error('Vehicle reject error:', error);
            ResponseUtil.error(res, 'Failed to reject vehicle: ' + error.message);
        }
    };

    getTrips = async (req, res) => {
        try {
            const { status } = req.query;
            let query = this.db('trips')
                .join('users', 'trips.driver_id', 'users.id')
                .select('trips.*', 'users.first_name as driver_name');

            if (status === 'active') {
                query = query.whereIn('trips.status', ['active', 'scheduled', 'in_progress']);
            }

            const trips = await query.orderBy('trips.departure_time', 'asc');
            ResponseUtil.success(res, trips, 'Trips retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get trips: ' + error.message);
        }
    };
}

module.exports = AdminController;
