/**
 * Ratings Controller
 *
 * Bidirectional post-trip rating system.
 * db injected via deps (same DI pattern as all other controllers).
 *
 * Rules:
 *   - Rating available only after ride.status = 'completed' AND payment_status = 'paid'
 *   - One rating per direction per ride (enforced at DB + app level)
 *   - rating_avg and rating_count on `users` updated atomically inside a transaction
 */

'use strict';

const ResponseUtil = require('../utils/response.util');
const logger = require('../config/logger');

const MIN_SCORE = 1;
const MAX_SCORE = 5;

class RatingsController {
    constructor({ db }) {
        this.db = db;
        this.submit = this.submit.bind(this);
        this.getRide = this.getRide.bind(this);
        this.getUser = this.getUser.bind(this);
    }

    // ── Private helpers ──────────────────────────────────────────────────────

    /** Recomputes rating_avg + rating_count for a user inside a transaction */
    async _refreshUserRating(trx, userId) {
        const [{ avg, count }] = await trx('ratings')
            .where('reviewee_id', userId)
            .select(
                trx.raw('ROUND(AVG(score)::numeric, 2) AS avg'),
                trx.raw('COUNT(*)::int                  AS count')
            );

        await trx('users').where('id', userId).update({
            rating_avg: parseFloat(avg) || 5.00,
            rating_count: parseInt(count, 10) || 0,
        });
    }

    /**
     * Validates the ride and returns revieweeId.
     * Throws { message, status } on any access violation.
     */
    async _resolveReviewee(rideId, reviewerId, role) {
        const ride = await this.db('rides').where('id', rideId).first();

        if (!ride)
            throw { status: 404, message: 'Ride not found.' };
        if (ride.status !== 'completed')
            throw { status: 403, message: 'The ride has not been completed yet.' };
        if (ride.payment_status !== 'paid')
            throw { status: 403, message: 'Rating is only available after payment confirmation.' };

        let revieweeId;
        if (role === 'passenger') {
            if (ride.passenger_id !== reviewerId)
                throw { status: 403, message: 'You were not a passenger on this ride.' };
            revieweeId = ride.driver_id;
        } else if (role === 'driver') {
            if (ride.driver_id !== reviewerId)
                throw { status: 403, message: 'You were not the driver on this ride.' };
            revieweeId = ride.passenger_id;
        } else {
            throw { status: 403, message: 'Admins cannot submit ride ratings.' };
        }

        if (!revieweeId)
            throw { status: 400, message: 'No reviewee found for this ride.' };

        return revieweeId;
    }

    // ── POST /api/ratings/ride ───────────────────────────────────────────────
    /**
     * Submit a rating (passenger→driver or driver→passenger).
     * Body: { rideId, score (1-5), comment? }
     */
    async submit(req, res) {
        try {
            const reviewerId = req.user.userId;
            const role = req.user.role;
            const { rideId, score, comment } = req.body;

            if (!rideId)
                return ResponseUtil.badRequest(res, 'rideId is required.');

            const parsedScore = parseInt(score, 10);
            if (isNaN(parsedScore) || parsedScore < MIN_SCORE || parsedScore > MAX_SCORE)
                return ResponseUtil.badRequest(res, `Score must be between ${MIN_SCORE} and ${MAX_SCORE}.`);

            if (comment && comment.length > 500)
                return ResponseUtil.badRequest(res, 'Comment must be 500 characters or less.');

            const revieweeId = await this._resolveReviewee(rideId, reviewerId, role);

            // Guard: no duplicate ratings
            const existing = await this.db('ratings')
                .where({ ride_id: rideId, reviewer_id: reviewerId })
                .first();

            if (existing)
                return ResponseUtil.error(res, 'You have already rated this ride.', 409);

            // Insert + refresh average in one transaction
            const result = await this.db.transaction(async (trx) => {
                const [rating] = await trx('ratings').insert({
                    ride_id: rideId,
                    reviewer_id: reviewerId,
                    reviewee_id: revieweeId,
                    score: parsedScore,
                    comment: comment?.trim() || null,
                }).returning(['id', 'reviewee_id', 'score']);

                await this._refreshUserRating(trx, revieweeId);

                const reviewee = await trx('users')
                    .where('id', revieweeId)
                    .select('rating_avg', 'rating_count')
                    .first();

                return { rating, reviewee };
            });

            return ResponseUtil.success(
                res,
                {
                    id: result.rating.id,
                    revieweeId: result.rating.reviewee_id,
                    score: result.rating.score,
                    newAvg: parseFloat(result.reviewee.rating_avg),
                    newCount: result.reviewee.rating_count,
                },
                'Rating submitted successfully.',
                201
            );
        } catch (err) {
            if (err.status) return ResponseUtil.error(res, err.message, err.status);
            logger.error('[RatingsController.submit]', { error: err.message, stack: err.stack });
            return ResponseUtil.error(res, 'Failed to submit rating.');
        }
    }

    // ── GET /api/ratings/ride/:rideId ────────────────────────────────────────
    /**
     * Returns all ratings for a ride + whether the current user already rated.
     * Used by the modal to check duplicate before rendering.
     */
    async getRide(req, res) {
        try {
            const { rideId } = req.params;
            const reviewerId = req.user.userId;

            const ride = await this.db('rides').where({ id: rideId }).first('passenger_id', 'driver_id');
            if (!ride) return ResponseUtil.notFound(res, 'Ride not found.');
            if (![ride.passenger_id, ride.driver_id].includes(reviewerId) && req.user.role !== 'admin') {
                return ResponseUtil.forbidden(res, 'You did not take part in this ride.');
            }

            const rows = await this.db('ratings as r')
                .where('r.ride_id', rideId)
                .join('users as rvr', 'r.reviewer_id', 'rvr.id')
                .join('users as rve', 'r.reviewee_id', 'rve.id')
                .select(
                    'r.id', 'r.score', 'r.comment', 'r.created_at',
                    'r.reviewer_id', 'r.reviewee_id',
                    this.db.raw(`rvr.first_name || ' ' || rvr.last_name AS reviewer_name`),
                    this.db.raw(`rve.first_name || ' ' || rve.last_name AS reviewee_name`),
                    'rve.role AS reviewee_role'
                )
                .orderBy('r.created_at', 'asc');

            const myRating = rows.find(r => r.reviewer_id === reviewerId) || null;

            return ResponseUtil.success(res, {
                ratings: rows.map(r => ({
                    id: r.id,
                    score: r.score,
                    comment: r.comment,
                    createdAt: r.created_at,
                    reviewerName: r.reviewer_name,
                    revieweeName: r.reviewee_name,
                    revieweeRole: r.reviewee_role,
                })),
                myRating: myRating
                    ? { score: myRating.score, comment: myRating.comment }
                    : null,
            });
        } catch (err) {
            logger.error('[RatingsController.getRide]', { error: err.message, stack: err.stack });
            return ResponseUtil.error(res, 'Failed to fetch ride ratings.');
        }
    }

    // ── GET /api/ratings/user/:userId ────────────────────────────────────────
    /**
     * Paginated rating history for a user's profile page.
     * ?page=1&limit=10
     */
    async getUser(req, res) {
        try {
            const { userId } = req.params;
            const page = Math.max(1, parseInt(req.query.page || '1', 10));
            const limit = Math.min(50, parseInt(req.query.limit || '10', 10));
            const offset = (page - 1) * limit;

            const user = await this.db('users')
                .where('id', userId)
                .select('rating_avg', 'rating_count')
                .first();

            if (!user) return ResponseUtil.notFound(res, 'User not found.');

            const [{ total }] = await this.db('ratings')
                .where('reviewee_id', userId)
                .count('id as total');

            const rows = await this.db('ratings as r')
                .where('r.reviewee_id', userId)
                .join('users as rvr', 'r.reviewer_id', 'rvr.id')
                .select(
                    'r.id', 'r.score', 'r.comment', 'r.created_at',
                    'rvr.first_name AS reviewer_first',
                    'rvr.avatar_url',
                    'rvr.role AS reviewer_role'
                )
                .orderBy('r.created_at', 'desc')
                .limit(limit)
                .offset(offset);

            return ResponseUtil.success(res, {
                avg: parseFloat(user.rating_avg),
                count: user.rating_count,
                data: rows.map(r => ({
                    id: r.id,
                    score: r.score,
                    comment: r.comment,
                    createdAt: r.created_at,
                    reviewerFirst: r.reviewer_first,
                    reviewerAvatar: r.avatar_url,
                    reviewerRole: r.reviewer_role,
                })),
                pagination: {
                    page,
                    limit,
                    total: parseInt(total, 10),
                    totalPages: Math.ceil(parseInt(total, 10) / limit),
                },
            });
        } catch (err) {
            logger.error('[RatingsController.getUser]', { error: err.message, stack: err.stack });
            return ResponseUtil.error(res, 'Failed to fetch user ratings.');
        }
    }
}

module.exports = RatingsController;
