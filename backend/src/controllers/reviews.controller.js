/**
 * Reviews Controller
 */
const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');

const REVIEW_CREATE_FIELDS = [
    'booking_id', 'trip_id', 'reviewee_id', 'review_type',
    'rating', 'punctuality_rating', 'cleanliness_rating',
    'communication_rating', 'driving_rating', 'comment', 'is_anonymous',
];

class ReviewsController {
    constructor({ db, reviewModel }) {
        this.db = db;
        this.reviewModel = reviewModel;
    }

    create = async (req, res) => {
        try {
            const safeData = pickAllowedFields(req.body, REVIEW_CREATE_FIELDS);
            const reviewerId = req.user.userId;

            // Server-side truth: the booking decides who reviews whom.
            // The client-sent reviewee_id / review_type / trip_id are ignored.
            const booking = await this.db('bookings').where({ id: safeData.booking_id }).first();
            if (!booking) return ResponseUtil.notFound(res, 'Réservation non trouvée');
            if (booking.status !== 'completed') {
                return ResponseUtil.error(res, 'Vous pourrez noter une fois le trajet terminé.', 400, { code: 'TRIP_NOT_COMPLETED' });
            }
            const trip = await this.db('trips').where({ id: booking.trip_id }).first();
            if (!trip) return ResponseUtil.notFound(res, 'Trajet non trouvé');

            let revieweeId, reviewType;
            if (reviewerId === booking.passenger_id) {
                revieweeId = trip.driver_id;
                reviewType = 'passenger_to_driver';
            } else if (reviewerId === trip.driver_id) {
                revieweeId = booking.passenger_id;
                reviewType = 'driver_to_passenger';
            } else {
                return ResponseUtil.forbidden(res, 'Vous ne participez pas à cette réservation.');
            }

            const existing = await this.db('reviews')
                .where({ booking_id: booking.id, reviewer_id: reviewerId, is_active: true })
                .first();
            if (existing) {
                return ResponseUtil.error(res, 'Vous avez déjà noté ce trajet.', 400, { code: 'ALREADY_REVIEWED' });
            }

            const review = await this.reviewModel.create({
                bookingId: booking.id,
                tripId: trip.id,
                reviewerId,
                revieweeId,
                reviewType,
                rating: safeData.rating,
                punctualityRating: safeData.punctuality_rating,
                cleanlinessRating: safeData.cleanliness_rating,
                communicationRating: safeData.communication_rating,
                drivingRating: safeData.driving_rating,
                comment: safeData.comment,
                isAnonymous: safeData.is_anonymous,
            });

            // Keep the denormalized aggregate fresh (search/trip cards read it)
            await this._refreshUserRating(revieweeId);

            ResponseUtil.created(res, review, 'Review created successfully');
        } catch (error) {
            logger.error('Create review error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to create review');
        }
    };

    _refreshUserRating = async (userId) => {
        try {
            const agg = await this.db('reviews')
                .where({ reviewee_id: userId, is_active: true })
                .select(this.db.raw('COALESCE(AVG(rating), 5) as avg'), this.db.raw('COUNT(*) as count'))
                .first();
            await this.db('users').where({ id: userId }).update({
                rating_avg: parseFloat(parseFloat(agg.avg).toFixed(2)),
                rating_count: parseInt(agg.count),
                updated_at: new Date(),
            });
        } catch (e) {
            console.error('[Reviews] rating aggregate refresh failed:', e.message);
        }
    };

    getByUser = async (req, res) => {
        try {
            const { page = 1, limit = 20 } = req.query;
            const reviews = await this.reviewModel.findByRevieweeId(req.params.userId, {
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit),
            });
            ResponseUtil.success(res, reviews, 'Reviews retrieved');
        } catch (error) {
            logger.error('Get reviews error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get reviews');
        }
    };

    canReview = async (req, res) => {
        try {
            const eligible = await this.reviewModel.canReview(req.params.bookingId, req.user.userId);
            ResponseUtil.success(res, { canReview: eligible }, 'Review eligibility checked');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to check review eligibility');
        }
    };
}

module.exports = ReviewsController;
