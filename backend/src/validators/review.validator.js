/**
 * Review Validators — Zod schemas for review routes
 */
const { z } = require('zod');

const createReviewSchema = z.object({
    booking_id: z.string().uuid('Invalid booking ID'),
    trip_id: z.string().uuid('Invalid trip ID'),
    reviewee_id: z.string().uuid('Invalid reviewee ID'),
    review_type: z.enum(['passenger_to_driver', 'driver_to_passenger']),
    rating: z.number().int().min(1).max(5),
    punctuality_rating: z.number().int().min(1).max(5).optional(),
    cleanliness_rating: z.number().int().min(1).max(5).optional(),
    communication_rating: z.number().int().min(1).max(5).optional(),
    driving_rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().max(1000).optional(),
    is_anonymous: z.boolean().optional().default(false),
});

module.exports = { createReviewSchema };
