/**
 * Reviews Controller
 */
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
            const reviewData = {
                bookingId: safeData.booking_id,
                tripId: safeData.trip_id,
                reviewerId: req.user.userId,
                revieweeId: safeData.reviewee_id,
                reviewType: safeData.review_type,
                rating: safeData.rating,
                punctualityRating: safeData.punctuality_rating,
                cleanlinessRating: safeData.cleanliness_rating,
                communicationRating: safeData.communication_rating,
                drivingRating: safeData.driving_rating,
                comment: safeData.comment,
                isAnonymous: safeData.is_anonymous,
            };

            const review = await this.reviewModel.create(reviewData);
            ResponseUtil.created(res, review, 'Review created successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to create review: ' + error.message);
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
            console.error('Get reviews error:', error);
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
