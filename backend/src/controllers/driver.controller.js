/**
 * Driver Controller
 */
const crypto = require('crypto');
const ResponseUtil = require('../utils/response.util');
const logger = require('../config/logger');
const LocationService = require('../services/location.service');
const { isValidCoordinate } = require('../utils/geo.util');

// Driver keeps 95% of each booking; the platform takes a 5% fee.
const PLATFORM_NET_RATE = 0.95;
// Cash-out rules
const MIN_WITHDRAWAL = 1000;       // DZD
const EXPRESS_FEE_RATE = 0.02;     // 2% for instant payouts
const EXPRESS_FEE_MIN = 50;        // DZD floor on the express fee
const PAYOUT_METHODS = ['baridimob', 'ccp', 'cash'];
// Payments collected by the platform. Cash goes straight to the driver.
const PLATFORM_PAYMENT_METHODS = ['wallet', 'cib', 'edahabia'];

/** Bookings the platform owes money for: ride done, and paid through the platform. */
const withdrawableBookings = (query, driverId) => query('bookings')
    .join('trips', 'bookings.trip_id', 'trips.id')
    .where({
        'trips.driver_id': driverId,
        'bookings.status': 'completed',
        'bookings.payment_status': 'paid',
    })
    .whereIn('bookings.payment_method', PLATFORM_PAYMENT_METHODS);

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

            await this.db('users')
                .where({ id: driverId })
                .update(updates);

            // Positions live in Redis only. Going online for matching is done over
            // the socket (driver:go_online), which checks the vehicle and identity.
            try {
                if (!online) await LocationService.setOffline(driverId);
                else if (isValidCoordinate(latitude, longitude)) await LocationService.updateLocation(driverId, latitude, longitude);
            } catch (redisErr) {
                logger.warn('Driver location update failed', { error: redisErr.message });
            }

            ResponseUtil.success(res, {
                isOnline: online,
                lastSeenAt: updates.last_seen_at,
            }, online ? 'Driver is now online' : 'Driver is now offline');
        } catch (error) {
            logger.error('Driver updateStatus error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to update driver status');
        }
    };

    getStats = async (req, res) => {
        try {
            const driverId = req.user.userId;

            // Revenue collected by the platform on completed rides
            const revenueResult = await withdrawableBookings(this.db, driverId)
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
            const totalNet = Math.round(totalGross * PLATFORM_NET_RATE * 100) / 100;

            // ── Money already pulled out (everything except rejected requests) ──
            const withdrawnResult = await this.db('withdrawal_requests')
                .where('driver_id', driverId)
                .whereIn('status', ['paid', 'processing', 'pending'])
                .select(
                    this.db.raw("COALESCE(SUM(amount), 0) as committed"),
                    this.db.raw("COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) as paid"),
                    this.db.raw("COALESCE(SUM(CASE WHEN status IN ('pending','processing') THEN amount ELSE 0 END), 0) as pending")
                )
                .first();

            const committedWithdrawals = parseFloat(withdrawnResult?.committed || 0);
            const totalWithdrawn = parseFloat(withdrawnResult?.paid || 0);
            const pendingWithdrawals = parseFloat(withdrawnResult?.pending || 0);
            const availableBalance = Math.max(0, Math.round((totalNet - committedWithdrawals) * 100) / 100);

            // ── This-week / this-month net (booked income) ──
            const periodRows = await withdrawableBookings(this.db, driverId)
                .select(
                    this.db.raw("COALESCE(SUM(CASE WHEN bookings.created_at >= date_trunc('week', NOW()) THEN bookings.total_price ELSE 0 END), 0) as week"),
                    this.db.raw("COALESCE(SUM(CASE WHEN bookings.created_at >= date_trunc('month', NOW()) THEN bookings.total_price ELSE 0 END), 0) as month")
                )
                .first();
            const thisWeekNet = Math.round(parseFloat(periodRows?.week || 0) * PLATFORM_NET_RATE * 100) / 100;
            const thisMonthNet = Math.round(parseFloat(periodRows?.month || 0) * PLATFORM_NET_RATE * 100) / 100;

            // ── Last 7 days, one net bucket per day (for the chart) ──
            // Bucket in JS (Algiers = UTC+1) to avoid GROUP BY on a parameterized
            // timezone expression, which Postgres won't match to the SELECT.
            const ALGIERS_OFFSET_MS = 60 * 60 * 1000;
            const localDateKey = (d) => new Date(new Date(d).getTime() + ALGIERS_OFFSET_MS).toISOString().slice(0, 10);

            const weeklyRows = await withdrawableBookings(this.db, driverId)
                .whereRaw("bookings.created_at >= (NOW() - INTERVAL '7 days')")
                .select('bookings.created_at', 'bookings.total_price');

            const byDay = new Map();
            for (const r of weeklyRows) {
                const key = localDateKey(r.created_at);
                byDay.set(key, (byDay.get(key) || 0) + parseFloat(r.total_price || 0));
            }
            const weekly = [];
            for (let i = 6; i >= 0; i--) {
                const d = new Date(Date.now() - i * 86400000);
                const key = localDateKey(d);
                const gross = byDay.get(key) || 0;
                weekly.push({ date: key, netDa: Math.round(gross * PLATFORM_NET_RATE * 100) / 100 });
            }

            ResponseUtil.success(res, {
                totalRevenue: totalGross,
                totalNetRevenue: totalNet,
                availableBalance,
                totalWithdrawn,
                pendingWithdrawals,
                thisWeekNet,
                thisMonthNet,
                weekly,
                totalTrips: parseInt(tripsCountResult?.total_trips || 0),
                completedTrips: parseInt(completedTripsResult?.completed_trips || 0),
                avgRating: parseFloat(ratingResult?.avg_rating || 0).toFixed(1),
                upcomingTrips,
            }, 'Driver statistics retrieved');
        } catch (error) {
            logger.error('Driver stats error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get driver statistics');
        }
    };

    getTransactions = async (req, res) => {
        try {
            const driverId = req.user.userId;

            const earnings = await withdrawableBookings(this.db, driverId)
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
            logger.error('Driver transactions error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get transactions');
        }
    };

    /** Recompute the driver's currently withdrawable balance from scratch. */
    async _computeAvailableBalance(driverId, trx) {
        const q = trx || this.db;
        const revenueResult = await withdrawableBookings(q, driverId)
            .select(q.raw('COALESCE(SUM(bookings.total_price), 0) as total_revenue'))
            .first();
        const totalNet = parseFloat(revenueResult?.total_revenue || 0) * PLATFORM_NET_RATE;

        const committedResult = await q('withdrawal_requests')
            .where('driver_id', driverId)
            .whereIn('status', ['paid', 'processing', 'pending'])
            .select(q.raw('COALESCE(SUM(amount), 0) as committed'))
            .first();
        const committed = parseFloat(committedResult?.committed || 0);

        return Math.round((totalNet - committed) * 100) / 100;
    }

    /**
     * GET /api/driver/withdrawals
     * The driver's cash-out request history (most recent first).
     */
    getWithdrawals = async (req, res) => {
        try {
            const driverId = req.user.userId;
            const rows = await this.db('withdrawal_requests')
                .where('driver_id', driverId)
                .orderBy('created_at', 'desc')
                .limit(50);

            const data = rows.map((r) => ({
                id: r.id,
                reference: r.reference,
                amount: parseFloat(r.amount),
                fee: parseFloat(r.fee),
                netAmount: parseFloat(r.net_amount),
                method: r.method,
                speed: r.speed,
                details: r.details || {},
                status: r.status,
                note: r.note,
                processedAt: r.processed_at,
                createdAt: r.created_at,
            }));

            ResponseUtil.success(res, data, 'Withdrawals retrieved');
        } catch (error) {
            logger.error('Driver getWithdrawals error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get withdrawals');
        }
    };

    /**
     * POST /api/driver/withdrawals
     * Body: { amount, method, speed?, accountName?, accountNumber?, phone? }
     * Creates a pending cash-out request after re-checking the available balance
     * inside a transaction (so two concurrent requests can't overdraw).
     */
    createWithdrawal = async (req, res) => {
        try {
            const driverId = req.user.userId;
            const { amount, method, speed = 'standard', accountName, accountNumber, phone } = req.body;

            const amt = Math.round(parseFloat(amount) * 100) / 100;
            if (!amt || isNaN(amt) || amt <= 0) {
                return ResponseUtil.badRequest(res, 'Montant invalide');
            }
            if (amt < MIN_WITHDRAWAL) {
                return ResponseUtil.badRequest(res, `Le retrait minimum est de ${MIN_WITHDRAWAL} DZD`);
            }
            if (!PAYOUT_METHODS.includes(method)) {
                return ResponseUtil.badRequest(res, 'Méthode de retrait invalide');
            }
            if ((method === 'baridimob' || method === 'ccp') && !accountNumber) {
                return ResponseUtil.badRequest(res, 'Numéro de compte requis');
            }

            const isExpress = speed === 'express';
            const fee = isExpress ? Math.max(EXPRESS_FEE_MIN, Math.round(amt * EXPRESS_FEE_RATE)) : 0;
            const netAmount = Math.round((amt - fee) * 100) / 100;

            const result = await this.db.transaction(async (trx) => {
                // One withdrawal at a time per driver: without this lock two
                // concurrent requests would both see the same balance
                await trx('users').where({ id: driverId }).forUpdate().first();

                const available = await this._computeAvailableBalance(driverId, trx);
                if (amt > available) {
                    return { error: `Solde insuffisant. Disponible: ${available.toLocaleString('fr-DZ')} DZD` };
                }

                const reference = `WD-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
                const [row] = await trx('withdrawal_requests')
                    .insert({
                        driver_id: driverId,
                        reference,
                        amount: amt,
                        fee,
                        net_amount: netAmount,
                        method,
                        speed: isExpress ? 'express' : 'standard',
                        details: JSON.stringify({ accountName: accountName || null, accountNumber: accountNumber || null, phone: phone || null }),
                        status: 'pending',
                    })
                    .returning('*');

                const newAvailable = Math.round((available - amt) * 100) / 100;
                return { row, newAvailable };
            });

            if (result.error) {
                return ResponseUtil.badRequest(res, result.error);
            }

            const r = result.row;
            ResponseUtil.success(res, {
                id: r.id,
                reference: r.reference,
                amount: parseFloat(r.amount),
                fee: parseFloat(r.fee),
                netAmount: parseFloat(r.net_amount),
                method: r.method,
                speed: r.speed,
                status: r.status,
                createdAt: r.created_at,
                availableBalance: result.newAvailable,
            }, 'Demande de retrait enregistrée');
        } catch (error) {
            logger.error('Driver createWithdrawal error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to create withdrawal');
        }
    };
}

module.exports = DriverController;
