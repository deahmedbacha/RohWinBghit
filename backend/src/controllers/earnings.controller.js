/**
 * Earnings Controller
 *
 * Handles all driver earnings endpoints.
 * db is injected via deps (same pattern as all other controllers in this project).
 *
 * Money stored as INTEGER centimes (1 DA = 100 centimes).
 * All DA conversion happens at the response boundary — never in the DB.
 */

'use strict';

const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');

// Algeria is UTC+1 — always lock earnings queries to local date
const TZ = 'Africa/Algiers';

/** Convert centimes → DA (2 decimal places) */
const toDa = (centimes) => Math.round(parseInt(centimes, 10)) / 100;

class EarningsController {
    constructor({ db }) {
        this.db = db;

        // Bind so they can be passed as route handlers directly
        this.getToday = this.getToday.bind(this);
        this.getRides = this.getRides.bind(this);
        this.getSummary = this.getSummary.bind(this);
        this.getWeekly = this.getWeekly.bind(this);
    }

    /** Scoped query: driver's earnings (excludes soft-deleted records if applicable) */
    _base(driverId) {
        return this.db('earnings as e').where('e.driver_id', driverId);
    }

    // ── GET /api/earnings/today ──────────────────────────────────────────────
    /**
     * Returns:
     *   summary: { grossDa, netDa, platformFeeDa, rideCount, avgFareDa }
     *   hourly:  [{ hour: 0–23, netDa, rideCount }]  (only hours with rides)
     */
    async getToday(req, res) {
        try {
            const driverId = req.user.userId;

            const [summary] = await this._base(driverId)
                .whereRaw(
                    `DATE(e.earned_at AT TIME ZONE ?) = (NOW() AT TIME ZONE ?)::date`,
                    [TZ, TZ]
                )
                .select(
                    this.db.raw('COALESCE(SUM(e.gross_amount), 0)  AS gross_centimes'),
                    this.db.raw('COALESCE(SUM(e.net_amount), 0)    AS net_centimes'),
                    this.db.raw('COALESCE(SUM(e.platform_fee), 0)  AS fee_centimes'),
                    this.db.raw('COUNT(*)::int                       AS ride_count')
                );

            const rideCount = summary.ride_count;
            const grossCent = parseInt(summary.gross_centimes, 10);
            const netCent = parseInt(summary.net_centimes, 10);
            const feeCent = parseInt(summary.fee_centimes, 10);
            const avgCent = rideCount > 0 ? Math.round(grossCent / rideCount) : 0;

            const hourlyRaw = await this._base(driverId)
                .whereRaw(
                    `DATE(e.earned_at AT TIME ZONE ?) = (NOW() AT TIME ZONE ?)::date`,
                    [TZ, TZ]
                )
                .select(
                    this.db.raw(`EXTRACT(HOUR FROM e.earned_at AT TIME ZONE ?)::int AS hour`, [TZ]),
                    this.db.raw('COALESCE(SUM(e.net_amount), 0)::int AS net_centimes'),
                    this.db.raw('COUNT(*)::int                         AS ride_count')
                )
                .groupByRaw(`EXTRACT(HOUR FROM e.earned_at AT TIME ZONE ?)`, [TZ])
                .orderBy('hour', 'asc');

            const hourly = hourlyRaw.map(row => ({
                hour: row.hour,
                netDa: toDa(row.net_centimes),
                rideCount: row.ride_count,
            }));

            return ResponseUtil.success(res, {
                summary: {
                    grossDa: toDa(grossCent),
                    netDa: toDa(netCent),
                    platformFeeDa: toDa(feeCent),
                    rideCount,
                    avgFareDa: toDa(avgCent),
                },
                hourly,
            });
        } catch (err) {
            logger.error('[EarningsController.getToday]', { error: err.message, stack: err.stack });
            return ResponseUtil.error(res, 'Failed to fetch today\'s earnings');
        }
    }

    // ── GET /api/earnings/rides ──────────────────────────────────────────────
    /**
     * Paginated per-ride breakdown for the current day.
     * Query params: ?page=1&limit=20
     */
    async getRides(req, res) {
        try {
            const driverId = req.user.userId;
            const page = Math.max(1, parseInt(req.query.page || '1', 10));
            const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
            const offset = (page - 1) * limit;

            const todayFilter = (qb) => qb.whereRaw(
                `DATE(e.earned_at AT TIME ZONE ?) = (NOW() AT TIME ZONE ?)::date`,
                [TZ, TZ]
            );

            const [{ total }] = await todayFilter(this._base(driverId)).count('e.id as total');

            const rows = await todayFilter(this._base(driverId))
                .leftJoin('rides as r', 'e.ride_id', 'r.id')
                .leftJoin('bookings as b', 'e.booking_id', 'b.id')
                .select(
                    'e.id',
                    'e.ride_id',
                    'e.booking_id',
                    'e.gross_amount',
                    'e.net_amount',
                    'e.platform_fee',
                    'e.earned_at',
                    this.db.raw('COALESCE(r.surge_multiplier, 1.0)   AS surge_multiplier'),
                    this.db.raw(`COALESCE(r.pickup_address,  'Voyage планированный')  AS pickup_label`),
                    this.db.raw(`COALESCE(r.dropoff_address, 'N/A')                   AS dropoff_label`)
                )
                .orderBy('e.earned_at', 'desc')
                .limit(limit)
                .offset(offset);

            const data = rows.map(row => ({
                id: row.id,
                rideId: row.ride_id,
                bookingId: row.booking_id,
                grossDa: toDa(row.gross_amount),
                netDa: toDa(row.net_amount),
                platformFeeDa: toDa(row.platform_fee),
                earnedAt: row.earned_at,
                surgeMultiplier: parseFloat(row.surge_multiplier),
                pickupLabel: row.pickup_label,
                dropoffLabel: row.dropoff_label,
            }));

            return ResponseUtil.success(res, {
                data,
                pagination: {
                    page,
                    limit,
                    total: parseInt(total, 10),
                    totalPages: Math.ceil(parseInt(total, 10) / limit),
                },
            });
        } catch (err) {
            logger.error('[EarningsController.getRides]', { error: err.message, stack: err.stack });
            return ResponseUtil.error(res, 'Failed to fetch ride earnings');
        }
    }

    // ── GET /api/earnings/summary ────────────────────────────────────────────
    /** Lightweight card for the driver dashboard home screen balance widget */
    async getSummary(req, res) {
        try {
            const driverId = req.user.userId;

            const [row] = await this._base(driverId)
                .whereRaw(
                    `DATE(e.earned_at AT TIME ZONE ?) = (NOW() AT TIME ZONE ?)::date`,
                    [TZ, TZ]
                )
                .select(
                    this.db.raw('COALESCE(SUM(e.net_amount), 0)::int AS net_centimes'),
                    this.db.raw('COUNT(*)::int                         AS ride_count'),
                    this.db.raw('MAX(e.earned_at)                      AS last_updated')
                );

            return ResponseUtil.success(res, {
                netDa: toDa(row.net_centimes),
                rideCount: row.ride_count,
                lastUpdated: row.last_updated,
            });
        } catch (err) {
            logger.error('[EarningsController.getSummary]', { error: err.message, stack: err.stack });
            return ResponseUtil.error(res, 'Failed to fetch earnings summary');
        }
    }

    // ── GET /api/earnings/weekly ─────────────────────────────────────────────
    /**
     * Last 7 days breakdown — 7 daily buckets for the weekly chart.
     * Returns: [{ date: 'YYYY-MM-DD', netDa, rideCount }]
     */
    async getWeekly(req, res) {
        try {
            const driverId = req.user.userId;

            const rows = await this._base(driverId)
                .whereRaw(
                    `e.earned_at AT TIME ZONE ? >= (NOW() AT TIME ZONE ? - INTERVAL '6 days')::date`,
                    [TZ, TZ]
                )
                .select(
                    this.db.raw(`(e.earned_at AT TIME ZONE ?)::date AS day`, [TZ]),
                    this.db.raw('COALESCE(SUM(e.net_amount), 0)::int AS net_centimes'),
                    this.db.raw('COUNT(*)::int                         AS ride_count')
                )
                .groupByRaw(`(e.earned_at AT TIME ZONE ?)::date`, [TZ])
                .orderBy('day', 'asc');

            const data = rows.map(row => ({
                date: row.day,
                netDa: toDa(row.net_centimes),
                rideCount: row.ride_count,
            }));

            return ResponseUtil.success(res, { data });
        } catch (err) {
            logger.error('[EarningsController.getWeekly]', { error: err.message, stack: err.stack });
            return ResponseUtil.error(res, 'Failed to fetch weekly earnings');
        }
    }
}

module.exports = EarningsController;
