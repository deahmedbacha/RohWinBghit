/**
 * Admin Controller — Full-featured admin endpoints
 */
const { stripPhonePrefix } = require('../utils/phone.util');
const ResponseUtil = require('../utils/response.util');
const { getPagination, getLimitOffset } = require('../utils/pagination.util');
const logger = require('../config/logger');
const { clearAccountCache, revokeUserSessions } = require('../utils/session.util');
const { toCsvRow } = require('../utils/csv.util');
const { sendDocument, deleteDocuments } = require('../utils/protected-file.util');

class AdminController {
    constructor({ db, userModel, tripModel, vehicleModel }) {
        this.db = db;
        this.userModel = userModel;
        this.tripModel = tripModel;
        this.vehicleModel = vehicleModel;
    }

    /** Suspension kills live sessions; reactivation only drops the cached state. */
    _applyActivationChange = async (user) => {
        if (user.is_active) await clearAccountCache(user.id);
        else await revokeUserSessions(this.db, user.id);
    };

    /* DASHBOARD STATS */

    getStats = async (req, res) => {
        try {
            const userStats = await this.userModel.getStatistics();
            const tripStats = await this.tripModel.getStatistics();

            // Pending documents count
            let pendingDocuments = 0;
            try {
                const docResult = await this.db('vehicle_documents')
                    .where({ status: 'pending' })
                    .count('* as count')
                    .first();
                pendingDocuments = parseInt(docResult?.count || 0);
            } catch { /* table may not exist */ }

            // Pending vehicles count
            const pendingVehiclesResult = await this.db('vehicles')
                .where({ is_verified: false, is_active: true })
                .count('* as count')
                .first();
            const pendingVehicles = parseInt(pendingVehiclesResult?.count || 0);

            // Revenue today
            let revenueToday = 0;
            try {
                const todayRevResult = await this.db('trips')
                    .where('status', 'completed')
                    .whereRaw("DATE(updated_at) = CURRENT_DATE")
                    .sum('price_per_seat as total')
                    .first();
                revenueToday = parseFloat(todayRevResult?.total || 0);
            } catch { /* ignore */ }

            // Total bookings count
            let totalBookings = 0;
            try {
                const bookingsResult = await this.db('bookings')
                    .count('* as count')
                    .first();
                totalBookings = parseInt(bookingsResult?.count || 0);
            } catch { /* ignore */ }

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
                    totalBookings,
                    activeTrips: parseInt(tripStats?.scheduled || 0) + parseInt(tripStats?.in_progress || 0),
                    revenue: parseFloat(tripStats?.total_revenue || 0),
                    revenueToday,
                    pendingDocuments,
                    pendingVehicles,
                },
            }, 'Admin statistics retrieved');
        } catch (error) {
            logger.error('Admin: failed to get admin statistics', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get admin statistics');
        }
    };

    /* RECENT ACTIVITY FEED */

    getRecentActivity = async (req, res) => {
        try {
            const activities = [];

            // Recent users (new sign-ups)
            const recentUsers = await this.db('users')
                .select('id', 'first_name', 'last_name', 'role', 'created_at')
                .orderBy('created_at', 'desc')
                .limit(5);
            recentUsers.forEach(u => {
                activities.push({
                    type: 'new_user',
                    icon: 'person_add',
                    color: 'blue',
                    message: `${u.first_name} ${u.last_name} a rejoint en tant que ${u.role}`,
                    time: u.created_at,
                });
            });

            // Recent trips
            const recentTrips = await this.db('trips')
                .join('users', 'trips.driver_id', 'users.id')
                .join('wilayas as from_w', 'trips.from_wilaya_id', 'from_w.code')
                .join('wilayas as to_w', 'trips.to_wilaya_id', 'to_w.code')
                .select('trips.id', 'trips.status', 'from_w.name as from_city', 'to_w.name as to_city', 'trips.created_at',
                    'users.first_name as driver_name')
                .orderBy('trips.created_at', 'desc')
                .limit(5);
            recentTrips.forEach(t => {
                activities.push({
                    type: 'new_trip',
                    icon: 'route',
                    color: 'green',
                    message: `${t.driver_name} a publié ${t.from_city} → ${t.to_city}`,
                    time: t.created_at,
                });
            });

            // Recent bookings
            try {
                const recentBookings = await this.db('bookings')
                    .join('users', 'bookings.passenger_id', 'users.id')
                    .join('trips', 'bookings.trip_id', 'trips.id')
                    .join('wilayas as from_w', 'trips.from_wilaya_id', 'from_w.code')
                    .join('wilayas as to_w', 'trips.to_wilaya_id', 'to_w.code')
                    .select('bookings.id', 'bookings.status', 'bookings.created_at',
                        'users.first_name as passenger_name',
                        'from_w.name as from_city', 'to_w.name as to_city')
                    .orderBy('bookings.created_at', 'desc')
                    .limit(5);
                recentBookings.forEach(b => {
                    activities.push({
                        type: 'new_booking',
                        icon: 'confirmation_number',
                        color: 'purple',
                        message: `${b.passenger_name} a réservé ${b.from_city} → ${b.to_city}`,
                        time: b.created_at,
                    });
                });
            } catch { /* ignore if bookings table missing */ }

            // Sort by time descending, take top 15
            activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

            ResponseUtil.success(res, activities.slice(0, 15), 'Recent activity retrieved');
        } catch (error) {
            logger.error('Activity error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get recent activity');
        }
    };

    /* USERS */

    getUsers = async (req, res) => {
        try {
            const {
                role, status, search,
                sort = 'created_at_desc', query,
            } = req.query;

            const { page: pageNum, limit: limitNum, offset } = getPagination(req.query);

            const searchTerm = search || query;

            // --- build query ---
            let q = this.db('users')
                .whereNull('deleted_at')
                .select(
                    'id', 'first_name', 'last_name', 'email', 'phone', 'role',
                    'is_verified', 'is_active', 'created_at', 'avatar_url',
                    'verification_status', 'email_verified_at', 'last_login_at',
                    'status', 'rating_avg', 'rating_count', 'gender'
                );

            if (role && role !== 'all') q = q.where({ role });

            if (status === 'verified') q = q.where({ is_verified: true, is_active: true });
            else if (status === 'pending') q = q.where({ is_verified: false, is_active: true });
            else if (status === 'suspended') q = q.where({ is_active: false });

            if (searchTerm) {
                const phoneDigits = stripPhonePrefix(searchTerm);
                q = q.where((b) => {
                    b.whereILike('first_name', `%${searchTerm}%`)
                        .orWhereILike('last_name', `%${searchTerm}%`)
                        .orWhereILike('email', `%${searchTerm}%`)
                        .orWhereILike('phone', `%${searchTerm}%`);
                    if (phoneDigits) b.orWhereILike('phone', `%${phoneDigits}%`);
                });
            }

            // sort
            const sortMap = {
                created_at_desc: ['created_at', 'desc'],
                created_at_asc: ['created_at', 'asc'],
                name_asc: ['first_name', 'asc'],
                name_desc: ['first_name', 'desc'],
            };
            const [sortCol, sortDir] = sortMap[sort] || ['created_at', 'desc'];

            const [countRow] = await q.clone().clearSelect().count('* as total');
            const total = parseInt(countRow.total || 0);

            const rows = await q.orderBy(sortCol, sortDir).limit(limitNum).offset(offset);

            const users = rows.map(u => ({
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
                avatarUrl: u.avatar_url,
                verificationStatus: u.verification_status,
                emailVerifiedAt: u.email_verified_at,
                lastLoginAt: u.last_login_at,
                status: u.status,
                ratingAvg: u.rating_avg,
                ratingCount: u.rating_count,
                gender: u.gender,
            }));

            // --- stats (always from all users, ignoring current filter) ---
            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

            const [statsRow] = await this.db('users').whereNull('deleted_at').select(
                this.db.raw('COUNT(*) as total'),
                this.db.raw("COUNT(*) FILTER (WHERE is_active = true AND is_verified = true) as active"),
                this.db.raw("COUNT(*) FILTER (WHERE is_verified = false AND is_active = true) as pending"),
                this.db.raw("COUNT(*) FILTER (WHERE is_active = false) as suspended"),
                this.db.raw("COUNT(*) FILTER (WHERE created_at >= ?) as new_this_month", [startOfMonth]),
                this.db.raw("COUNT(*) FILTER (WHERE created_at >= ? AND created_at < ?) as new_last_month", [startOfLastMonth, startOfMonth]),
            );

            ResponseUtil.success(res, {
                users,
                total,
                page: pageNum,
                totalPages: Math.ceil(total / limitNum),
                stats: {
                    total: parseInt(statsRow.total || 0),
                    active: parseInt(statsRow.active || 0),
                    pending: parseInt(statsRow.pending || 0),
                    suspended: parseInt(statsRow.suspended || 0),
                    newThisMonth: parseInt(statsRow.new_this_month || 0),
                    newLastMonth: parseInt(statsRow.new_last_month || 0),
                },
            }, 'Users retrieved');
        } catch (error) {
            logger.error('Admin: failed to get users', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get users');
        }
    };

    getUserDetail = async (req, res) => {
        try {
            const { id } = req.params;
            const user = await this.db('users').where({ id }).whereNull('deleted_at')
                .select('id', 'first_name', 'last_name', 'email', 'phone', 'role', 'gender',
                    'is_verified', 'is_active', 'created_at', 'avatar_url', 'verification_status',
                    'email_verified_at', 'last_login_at', 'status', 'rating_avg', 'rating_count')
                .first();
            if (!user) return ResponseUtil.notFound(res, 'User not found');

            let walletBalance = 0;
            try {
                const wallet = await this.db('wallets').where({ user_id: id }).select('balance').first();
                if (wallet) walletBalance = wallet.balance;
            } catch { /* ignore */ }

            let tripCount = 0, bookingCount = 0;
            try {
                const [tc] = await this.db('trips').where({ driver_id: id }).count('* as c');
                tripCount = parseInt(tc.c || 0);
            } catch { /* ignore */ }
            try {
                const [bc] = await this.db('bookings').where({ passenger_id: id }).count('* as c');
                bookingCount = parseInt(bc.c || 0);
            } catch { /* ignore */ }

            let recentTrips = [];
            try {
                recentTrips = await this.db('trips')
                    .join('wilayas as fw', 'trips.from_wilaya_id', 'fw.code')
                    .join('wilayas as tw', 'trips.to_wilaya_id', 'tw.code')
                    .where({ driver_id: id })
                    .select('trips.id', 'trips.status', 'trips.departure_time', 'trips.price_per_seat', 'fw.name as from_city', 'tw.name as to_city')
                    .orderBy('trips.departure_time', 'desc').limit(5);
            } catch { /* ignore */ }

            ResponseUtil.success(res, {
                ...user,
                firstName: user.first_name, lastName: user.last_name,
                fullName: `${user.first_name} ${user.last_name}`,
                isVerified: user.is_verified, isActive: user.is_active,
                createdAt: user.created_at, avatarUrl: user.avatar_url,
                verificationStatus: user.verification_status,
                emailVerifiedAt: user.email_verified_at, lastLoginAt: user.last_login_at,
                ratingAvg: user.rating_avg, ratingCount: user.rating_count,
                walletBalance,
                tripCount, bookingCount, recentTrips,
            }, 'User detail retrieved');
        } catch (error) {
            logger.error('Admin: failed to get user detail', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get user detail');
        }
    };

    updateUser = async (req, res) => {
        try {
            const { firstName, lastName, email, phone, gender } = req.body;
            const [updated] = await this.db('users')
                .where({ id: req.params.id })
                .update({
                    ...(firstName && { first_name: firstName }),
                    ...(lastName && { last_name: lastName }),
                    ...(email && { email }),
                    ...(phone !== undefined && { phone }),
                    ...(gender && { gender }),
                    updated_at: new Date(),
                })
                .returning(['id', 'first_name', 'last_name', 'email', 'phone', 'role', 'is_verified', 'is_active', 'created_at']);
            if (!updated) return ResponseUtil.notFound(res, 'User not found');
            ResponseUtil.success(res, {
                ...updated,
                firstName: updated.first_name, lastName: updated.last_name,
                fullName: `${updated.first_name} ${updated.last_name}`,
            }, 'User updated');
        } catch (error) {
            logger.error('Admin: failed to update user', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to update user');
        }
    };

    softDeleteUser = async (req, res) => {
        try {
            const user = await this.db('users').where({ id: req.params.id }).first();
            if (!user) return ResponseUtil.notFound(res, 'User not found');
            if (user.role === 'admin') return ResponseUtil.badRequest(res, 'Cannot delete an admin');
            await this.db('users').where({ id: req.params.id })
                .update({ deleted_at: new Date(), is_active: false, updated_at: new Date() });
            await revokeUserSessions(this.db, req.params.id);
            ResponseUtil.success(res, null, 'Utilisateur supprimé');
        } catch (error) {
            logger.error('Admin: failed to delete user', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to delete user');
        }
    };

    exportUsers = async (req, res) => {
        try {
            const { role, status, search } = req.query;
            let q = this.db('users').whereNull('deleted_at')
                .select('id', 'first_name', 'last_name', 'email', 'phone', 'role', 'is_verified', 'is_active', 'created_at');
            if (role && role !== 'all') q = q.where({ role });
            if (status === 'verified') q = q.where({ is_verified: true, is_active: true });
            else if (status === 'pending') q = q.where({ is_verified: false, is_active: true });
            else if (status === 'suspended') q = q.where({ is_active: false });
            if (search) {
                const phoneDigits = stripPhonePrefix(search);
                q = q.where(b => {
                    b.whereILike('first_name', `%${search}%`)
                        .orWhereILike('last_name', `%${search}%`)
                        .orWhereILike('email', `%${search}%`)
                        .orWhereILike('phone', `%${search}%`);
                    if (phoneDigits) b.orWhereILike('phone', `%${phoneDigits}%`);
                });
            }
            const users = await q.orderBy('created_at', 'desc');
            const header = ['ID', 'Prénom', 'Nom', 'Email', 'Téléphone', 'Rôle', 'Vérifié', 'Actif', 'Inscrit le'];
            const rows = users.map(u => [
                u.id, u.first_name, u.last_name, u.email, u.phone, u.role,
                u.is_verified ? 'Oui' : 'Non', u.is_active ? 'Oui' : 'Non',
                new Date(u.created_at).toLocaleDateString('fr-FR'),
            ]);
            const csv = [header, ...rows].map(toCsvRow).join('\n');
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename="utilisateurs.csv"');
            res.send('\uFEFF' + csv);
        } catch (error) {
            logger.error('Admin: failed to export users', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to export users');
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
            if (!user) return ResponseUtil.notFound(res, 'User not found');
            await clearAccountCache(user.id); // the new role applies to live tokens at once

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
            logger.error('Verify user error', { error: error.message, stack: error.stack });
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
            logger.error('Reject user error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to reject user');
        }
    };

    toggleUserActive = async (req, res) => {
        try {
            const user = await this.db('users').where({ id: req.params.id }).first();
            if (!user) return ResponseUtil.notFound(res, 'User not found');

            const [updated] = await this.db('users')
                .where({ id: req.params.id })
                .update({ is_active: !user.is_active, updated_at: new Date() })
                .returning(['id', 'first_name', 'last_name', 'is_active']);
            await this._applyActivationChange(updated);

            ResponseUtil.success(res, updated,
                updated.is_active ? 'Compte réactivé' : 'Compte suspendu');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to toggle user status');
        }
    };

    /* DRIVERS (dedicated endpoints) */

    getDrivers = async (req, res) => {
        try {
            const { status, search } = req.query;
            const { limit, offset } = getLimitOffset(req.query, { limit: 100 });
            let query = this.db('users')
                .where({ role: 'driver' })
                .select('id', 'first_name', 'last_name', 'email', 'phone',
                    'avatar_url', 'is_verified', 'is_active', 'created_at', 'verification_status');
            if (status === 'verified') query = query.where({ is_verified: true });
            else if (status === 'pending') query = query.where({ is_verified: false, is_active: true });
            else if (status === 'suspended') query = query.where({ is_active: false });
            if (search) {
                const phoneDigits = stripPhonePrefix(search);
                query = query.where((b) => {
                    b.whereILike('first_name', `%${search}%`)
                        .orWhereILike('last_name', `%${search}%`)
                        .orWhereILike('email', `%${search}%`)
                        .orWhereILike('phone', `%${search}%`);
                    if (phoneDigits) b.orWhereILike('phone', `%${phoneDigits}%`);
                });
            }
            const drivers = await query.orderBy('created_at', 'desc').limit(limit).offset(offset);
            const enriched = await Promise.all(drivers.map(async (d) => {
                const tripRow = await this.db('trips').where({ driver_id: d.id, status: 'completed' }).count('* as count').first();
                let avgRating = null;
                try {
                    const rRow = await this.db('reviews').join('trips', 'reviews.trip_id', 'trips.id')
                        .where({ 'trips.driver_id': d.id }).avg('reviews.rating as avg').first();
                    avgRating = rRow?.avg ? parseFloat(parseFloat(rRow.avg).toFixed(1)) : null;
                } catch { /* ignore */ }
                return { ...d, tripCount: parseInt(tripRow?.count || 0), avgRating };
            }));
            const all = await this.db('users').where({ role: 'driver' });
            const counts = {
                total: all.length,
                verified: all.filter(d => d.is_verified).length,
                pending: all.filter(d => !d.is_verified && d.is_active).length,
                suspended: all.filter(d => !d.is_active).length,
            };
            ResponseUtil.success(res, { drivers: enriched, counts }, 'Drivers retrieved');
        } catch (error) {
            logger.error('Admin: failed to get drivers', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get drivers');
        }
    };

    getDriverDetail = async (req, res) => {
        try {
            const driver = await this.db('users')
                .where({ id: req.params.id, role: 'driver' })
                .select('id', 'first_name', 'last_name', 'email', 'phone', 'avatar_url', 'is_verified', 'is_active', 'created_at', 'verification_status')
                .first();
            if (!driver) return ResponseUtil.notFound(res, 'Driver not found');
            let vehicles = [];
            try { vehicles = await this.db('vehicles').where({ owner_id: driver.id, is_active: true }).select('id', 'make', 'model', 'year', 'color', 'vehicle_type', 'is_verified', 'image_url'); } catch { /* ignore */ }
            let recentTrips = [];
            try {
                recentTrips = await this.db('trips')
                    .join('wilayas as fw', 'trips.from_wilaya_id', 'fw.code')
                    .join('wilayas as tw', 'trips.to_wilaya_id', 'tw.code')
                    .where({ 'trips.driver_id': driver.id })
                    .select('trips.id', 'trips.status', 'trips.departure_time', 'trips.price_per_seat', 'fw.name as from_city', 'tw.name as to_city')
                    .orderBy('trips.departure_time', 'desc').limit(5);
            } catch { /* ignore */ }
            let avgRating = null, reviewCount = 0;
            try {
                const rRow = await this.db('reviews').join('trips', 'reviews.trip_id', 'trips.id')
                    .where({ 'trips.driver_id': driver.id })
                    .select(this.db.raw('AVG(reviews.rating) as avg, COUNT(*) as cnt')).first();
                avgRating = rRow?.avg ? parseFloat(parseFloat(rRow.avg).toFixed(1)) : null;
                reviewCount = parseInt(rRow?.cnt || 0);
            } catch { /* ignore */ }
            const tripStats = await this.db('trips').where({ driver_id: driver.id })
                .select(this.db.raw("COUNT(*) FILTER (WHERE status = 'completed') as completed"), this.db.raw('COUNT(*) as total')).first();
            ResponseUtil.success(res, { ...driver, vehicles, recentTrips, avgRating, reviewCount, completedTrips: parseInt(tripStats?.completed || 0), totalTrips: parseInt(tripStats?.total || 0) }, 'Driver detail retrieved');
        } catch (error) {
            logger.error('Admin: failed to get driver detail', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get driver detail');
        }
    };

    verifyDriver = async (req, res) => {
        try {
            const [user] = await this.db('users').where({ id: req.params.id })
                .update({ is_verified: true, verification_status: 'verified', updated_at: new Date() })
                .returning(['id', 'first_name', 'last_name', 'is_verified']);
            if (!user) return ResponseUtil.notFound(res, 'Driver not found');
            ResponseUtil.success(res, user, 'Conducteur vérifié');
        } catch (error) {
            logger.error('Admin: failed to verify driver', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to verify driver');
        }
    };

    suspendDriver = async (req, res) => {
        try {
            const user = await this.db('users').where({ id: req.params.id }).first();
            if (!user) return ResponseUtil.notFound(res, 'Driver not found');
            const [updated] = await this.db('users').where({ id: req.params.id })
                .update({ is_active: !user.is_active, updated_at: new Date() })
                .returning(['id', 'first_name', 'last_name', 'is_active']);
            await this._applyActivationChange(updated);
            ResponseUtil.success(res, updated, updated.is_active ? 'Conducteur réactivé' : 'Conducteur suspendu');
        } catch (error) {
            logger.error('Admin: failed to update driver status', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to update driver status');
        }
    };

    deleteDriver = async (req, res) => {
        try {
            const user = await this.db('users').where({ id: req.params.id, role: 'driver' }).first();
            if (!user) return ResponseUtil.notFound(res, 'Driver not found');
            await this.db('users').where({ id: req.params.id }).update({ is_active: false, updated_at: new Date() });
            await revokeUserSessions(this.db, req.params.id);
            ResponseUtil.success(res, null, 'Conducteur désactivé');
        } catch (error) {
            logger.error('Admin: failed to delete driver', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to delete driver');
        }
    };

    /* VEHICLES */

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
            } else if (status === 'verified') {
                query = query.where('vehicles.is_verified', true);
            }

            const vehicles = await query.orderBy('vehicles.created_at', 'desc');

            const formatted = await Promise.all(vehicles.map(async (v) => {
                const f = this.vehicleModel.format(v);

                // Get photos for this vehicle
                let photos = [];
                try {
                    photos = await this.db('vehicle_photos')
                        .where({ vehicle_id: v.id })
                        .orderBy('display_order', 'asc');
                } catch { /* ignore */ }

                // Get documents for this vehicle
                let documents = [];
                try {
                    documents = await this.db('vehicle_documents')
                        .where({ vehicle_id: v.id });
                } catch { /* ignore */ }

                return {
                    ...f,
                    ownerName: `${v.owner_first_name} ${v.owner_last_name}`,
                    photos,
                    vehicleDocuments: documents,
                };
            }));

            ResponseUtil.success(res, formatted, 'Vehicles retrieved');
        } catch (error) {
            logger.error('Admin: failed to get vehicles', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get vehicles');
        }
    };

    verifyVehicle = async (req, res) => {
        try {
            const [vehicle] = await this.db('vehicles')
                .where({ id: req.params.id })
                .update({ is_verified: true, verified_at: new Date(), updated_at: new Date() })
                .returning('*');

            if (!vehicle) return ResponseUtil.notFound(res, 'Vehicle not found');

            ResponseUtil.success(res, this.vehicleModel.format(vehicle), 'Vehicle verified successfully');
        } catch (error) {
            logger.error('Admin: failed to verify vehicle', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to verify vehicle');
        }
    };

    rejectVehicle = async (req, res) => {
        try {
            const [vehicle] = await this.db('vehicles')
                .where({ id: req.params.id })
                .update({ is_verified: false, is_active: false, updated_at: new Date() })
                .returning('*');

            if (!vehicle) return ResponseUtil.notFound(res, 'Vehicle not found');

            ResponseUtil.success(res, this.vehicleModel.format(vehicle), 'Vehicle rejected and deactivated');
        } catch (error) {
            logger.error('Admin: failed to reject vehicle', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to reject vehicle');
        }
    };

    /* TRIPS */

    getTrips = async (req, res) => {
        try {
            const { status } = req.query;
            let query = this.db('trips')
                .join('users', 'trips.driver_id', 'users.id')
                .join('wilayas as from_w', 'trips.from_wilaya_id', 'from_w.code')
                .join('wilayas as to_w', 'trips.to_wilaya_id', 'to_w.code')
                .select('trips.*',
                    'from_w.name as from_city',
                    'to_w.name as to_city',
                    'users.first_name as driver_first_name',
                    'users.last_name as driver_last_name',
                    'users.phone as driver_phone');

            if (status === 'active') {
                query = query.whereIn('trips.status', ['active', 'scheduled', 'in_progress']);
            } else if (status && status !== 'all') {
                query = query.where('trips.status', status);
            }

            const trips = await query.orderBy('trips.departure_time', 'desc').limit(100);

            const formatted = trips.map(t => ({
                ...t,
                driver_name: `${t.driver_first_name} ${t.driver_last_name}`,
            }));

            ResponseUtil.success(res, formatted, 'Trips retrieved');
        } catch (error) {
            logger.error('Admin: failed to get trips', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get trips');
        }
    };

    /* BOOKINGS */

    getBookings = async (req, res) => {
        try {
            const { status } = req.query;
            const { limit, offset } = getLimitOffset(req.query, { limit: 50 });

            let query = this.db('bookings')
                .join('users', 'bookings.passenger_id', 'users.id')
                .join('trips', 'bookings.trip_id', 'trips.id')
                .join('users as drivers', 'trips.driver_id', 'drivers.id')
                .join('wilayas as from_w', 'trips.from_wilaya_id', 'from_w.code')
                .join('wilayas as to_w', 'trips.to_wilaya_id', 'to_w.code')
                .select(
                    'bookings.*',
                    'users.first_name as passenger_first_name',
                    'users.last_name as passenger_last_name',
                    'users.phone as passenger_phone',
                    'from_w.name as from_city',
                    'to_w.name as to_city',
                    'trips.departure_time',
                    'trips.price_per_seat',
                    'drivers.first_name as driver_first_name',
                    'drivers.last_name as driver_last_name'
                );

            if (status && status !== 'all') {
                query = query.where('bookings.status', status);
            }

            const bookings = await query
                .orderBy('bookings.created_at', 'desc')
                .limit(limit)
                .offset(offset);

            // Get counts per status
            const counts = await this.db('bookings')
                .select('status')
                .count('* as count')
                .groupBy('status');
            const statusCounts = {};
            counts.forEach(c => { statusCounts[c.status] = parseInt(c.count); });

            ResponseUtil.success(res, {
                bookings,
                counts: statusCounts,
                total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
            }, 'Bookings retrieved');
        } catch (error) {
            logger.error('Admin: failed to get bookings', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get bookings');
        }
    };
    /* KYC SYSTEM (Manual Verification) */

    getPendingKYC = async (req, res) => {
        try {
            const db = this.db;
            const pendingUsers = await db('users as u')
                .where({ 'u.verification_status': 'pending' })
                .leftJoin('identity_verifications as iv', function () {
                    this.on('iv.user_id', '=', 'u.id')
                        .andOn('iv.id', '=', db.raw(
                            '(SELECT id FROM identity_verifications WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1)'
                        ));
                })
                .select(
                    'u.id', 'u.first_name', 'u.last_name', 'u.phone', 'u.email',
                    db.raw("CASE WHEN iv.status = 'pending_review' THEN iv.id_card_front_url ELSE u.identity_card_front_url END AS cin_recto_url"),
                    db.raw("CASE WHEN iv.status = 'pending_review' THEN iv.id_card_back_url ELSE u.identity_card_back_url END AS cin_verso_url"),
                    db.raw("CASE WHEN iv.status = 'pending_review' THEN iv.selfie_url ELSE u.portrait_photo_url END AS selfie_url"),
                    db.raw("CASE WHEN iv.status = 'pending_review' THEN iv.video_url END AS video_url"),
                    'u.verification_status', 'u.created_at',
                    'iv.face_match_score', 'iv.liveness_score',
                    'iv.antispoof_score', 'iv.ai_score',
                    'iv.document_type',
                    'iv.doc_screen_score', 'iv.doc_screen_warning',
                    'iv.id as verification_id',
                    db.raw('u.first_verified_at IS NOT NULL AS previously_verified')
                )
                .orderBy('u.updated_at', 'asc');

            ResponseUtil.success(res, pendingUsers, 'Pending KYC users retrieved');
        } catch (error) {
            logger.error('Admin: failed to get pending KYC users', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get pending KYC users');
        }
    };

    // Serve a KYC document to an authenticated admin, decrypting at-rest
    // encryption on the fly. Files live flat in uploads/verifications/.
    getKYCFile = async (req, res) => {
        try {
            // Only the basename is used: the file is always read from private storage
            if (!(await sendDocument(res, req.params.filename))) {
                return ResponseUtil.notFound(res, 'File not found');
            }
        } catch (error) {
            logger.error('getKYCFile error', { error: error.message, stack: error.stack });
            return ResponseUtil.error(res, 'Failed to read document');
        }
    };

    approveKYC = async (req, res) => {
        try {
            const { userId } = req.params;

            const result = await this.db.transaction(async trx => {
                const now = new Date();
                const [updated] = await trx('users')
                    .where({ id: userId })
                    .update({
                        verification_status: 'approved',
                        identity_status: 'verified',
                        is_verified: true,
                        verification_notes: null,
                        identity_rejection_reason: null,
                        verified_at: now,
                        identity_verified_at: now,
                        first_verified_at: trx.raw('COALESCE(first_verified_at, ?)', [now]),
                        updated_at: now
                    })
                    .returning(['id', 'first_name', 'last_name', 'verification_status']);

                if (!updated) throw new Error('User not found');

                // Also update the latest identity_verifications row
                const latestVerif = await trx('identity_verifications')
                    .where({ user_id: userId })
                    .whereIn('status', ['pending', 'pending_review', 'processing'])
                    .orderBy('created_at', 'desc')
                    .first();

                if (latestVerif) {
                    if (latestVerif.status === 'processing') throw new Error('Review in progress');
                    await require('../utils/boarding-face.util').decideFace(trx, userId, latestVerif.id, true);
                    await trx('identity_verifications')
                        .where({ id: latestVerif.id })
                        .update({
                            status: 'verified',
                            reviewed_by: req.user.userId,
                            reviewed_at: new Date(),
                            updated_at: new Date(),
                        });
                }

                return updated;
            });

            const NotificationService = require('../services/notification.service');
            try {
                 await NotificationService.dispatch(this.db, {
                      userId: userId,
                      type: 'system',
                      title: 'Profil Vérifié',
                      message: `Félicitations, vos documents ont été validés !`,
                      actionUrl: '/passenger/profile',
                  });
            } catch (notifyErr) {
                 logger.error('Failed to dispatch KYC approval', { error: notifyErr.message, stack: notifyErr.stack });
            }

            ResponseUtil.success(res, result, 'KYC Approved');
        } catch (error) {
            if (error.message === 'User not found') return ResponseUtil.notFound(res, error.message);
            if (error.message === 'Review in progress') return ResponseUtil.conflict(res, 'Vérification en cours.');
            logger.error('Admin: failed to approve KYC', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to approve KYC');
        }
    };

    rejectKYC = async (req, res) => {
        try {
            const { userId } = req.params;
            const { reason } = req.body;
            const rejectionReason = reason || 'Non conforme';

            let filesToDelete = [];
            const result = await this.db.transaction(async trx => {
                // Snapshot document paths BEFORE nulling references —
                // retention policy: rejected dossiers are wiped from disk
                const userRow = await trx('users').where({ id: userId }).forUpdate().first();
                if (!userRow) throw new Error('User not found');

                const latestVerif = await trx('identity_verifications')
                    .where({ user_id: userId })
                    .whereIn('status', ['pending', 'pending_review', 'processing'])
                    .orderBy('created_at', 'desc')
                    .first();

                filesToDelete = [
                    userRow.identity_card_front_url,
                    userRow.identity_card_back_url,
                    userRow.portrait_photo_url,
                    latestVerif?.id_card_front_url,
                    latestVerif?.id_card_back_url,
                    latestVerif?.selfie_url,
                    latestVerif?.video_url,
                ].filter(Boolean);

                const [updated] = await trx('users')
                    .where({ id: userId })
                    .update({
                        verification_status: 'rejected',
                        identity_status: 'rejected',
                        is_verified: false,
                        verification_notes: rejectionReason,
                        identity_rejection_reason: rejectionReason,
                        identity_card_front_url: null,
                        identity_card_back_url: null,
                        portrait_photo_url: null,
                        updated_at: new Date()
                    })
                    .returning(['id', 'first_name', 'last_name', 'verification_status', 'verification_notes as rejection_reason']);

                if (latestVerif) {
                    await trx('identity_verifications')
                        .where({ id: latestVerif.id })
                        .update({
                            status: 'rejected',
                            rejection_reason: rejectionReason,
                            id_card_front_url: null,
                            id_card_back_url: null,
                            selfie_url: null,
                            video_url: null,
                            reviewed_by: req.user.userId,
                            reviewed_at: new Date(),
                            updated_at: new Date(),
                        });
                }

                const approved = await trx('identity_verifications').where({ user_id: userId, status: 'verified' })
                    .select('id_card_front_url', 'id_card_back_url', 'selfie_url', 'video_url');
                const retained = new Set(approved.flatMap(row => Object.values(row)));
                filesToDelete = filesToDelete.filter(ref => !retained.has(ref));

                // A rejected replacement cannot erase the approved boarding face.
                await trx('face_embeddings').where({ user_id: userId }).whereNot('source', 'selfie').del();

                return updated;
            });

            // Wipe the documents from disk once the transaction is committed
            // (scores + fraud trail stay in DB)
            const deleted = await deleteDocuments(filesToDelete);
            logger.info(`[KYC] rejection: deleted ${deleted} document file(s) for user ${userId}`);

            // Notify user
            const NotificationService = require('../services/notification.service');
            try {
                 await NotificationService.dispatch(this.db, {
                      userId: userId,
                      type: 'system',
                      title: 'Vérification Rejetée',
                      message: `Vos documents ont été refusés. Motif : ${rejectionReason}`,
                      actionUrl: '/passenger/profile',
                  });
            } catch (notifyErr) {
                 logger.error('Failed to dispatch KYC rejection', { error: notifyErr.message, stack: notifyErr.stack });
            }

            ResponseUtil.success(res, result, 'KYC Rejected');
        } catch (error) {
            if (error.message === 'User not found') return ResponseUtil.notFound(res, error.message);
            logger.error('Admin: failed to reject KYC', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to reject KYC');
        }
    };

    getSettings = async (_req, res) => {
        try {
            const settings = await this.db('platform_settings').first() || {};
            return ResponseUtil.success(res, settings, 'Settings retrieved');
        } catch (error) {
            return ResponseUtil.error(res, 'Failed to retrieve settings', 500);
        }
    };

    updateSettings = async (req, res) => {
        try {
            const allowed = ['platformName', 'language', 'commission', 'minPrice', 'maxPrice',
                'mandatoryVerification', 'rateLimiting', 'admin2fa',
                'welcomeEmail', 'bookingNotifications'];
            const data = {};
            allowed.forEach(k => { if (req.body[k] !== undefined) data[k] = req.body[k]; });
            data.updated_at = new Date();

            const existing = await this.db('platform_settings').first();
            if (existing) {
                await this.db('platform_settings').where({ id: existing.id }).update(data);
            } else {
                await this.db('platform_settings').insert(data);
            }
            return ResponseUtil.success(res, data, 'Settings saved');
        } catch (error) {
            return ResponseUtil.error(res, 'Failed to save settings', 500);
        }
    };

    /**
     * POST /admin/recharge-codes { amount, count } — generate prepaid
     * wallet recharge codes (format RWB-XXXX-XXXX), redeemable once.
     */
    generateRechargeCodes = async (req, res) => {
        try {
            const amount = parseFloat(req.body?.amount);
            const count = Math.min(Math.max(parseInt(req.body?.count) || 1, 1), 100);
            if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
                return ResponseUtil.badRequest(res, 'Montant invalide (1 à 100 000 DZD)');
            }

            const crypto = require('crypto');
            const mkCode = () => {
                const chunk = () => crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
                return `RWB-${chunk()}-${chunk()}`;
            };

            const codes = [];
            for (let i = 0; i < count; i++) {
                // retry on the (unlikely) unique collision
                for (let attempt = 0; attempt < 3; attempt++) {
                    try {
                        const code = mkCode();
                        await this.db('recharge_codes').insert({
                            code,
                            amount,
                            created_by: req.user.userId,
                        });
                        codes.push(code);
                        break;
                    } catch (e) {
                        if (attempt === 2) throw e;
                    }
                }
            }

            ResponseUtil.created(res, { amount, codes }, `${codes.length} code(s) généré(s)`);
        } catch (error) {
            logger.error('generateRechargeCodes error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Échec de la génération des codes');
        }
    };
}

module.exports = AdminController;
