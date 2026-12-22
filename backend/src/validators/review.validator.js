/**
 * Review Validators — Zod schemas for review routes
 */
const { z } = require('zod');

const createReviewSchema = z.object({
    booking_id: z.string().uuid('Invalid booking ID'),
    // trip_id / reviewee_id / review_type are derived server-side from the
    // booking (reviews.controller.create) — accepted but ignored if sent
    trip_id: z.string().uuid('Invalid trip ID').optional(),
    reviewee_id: z.string().uuid('Invalid reviewee ID').optional(),
    review_type: z.enum(['passenger_to_driver', 'driver_to_passenger']).optional(),
    rating: z.number().int().min(1).max(5),
    punctuality_rating: z.number().int().min(1).max(5).optional(),
    cleanliness_rating: z.number().int().min(1).max(5).optional(),
    communication_rating: z.number().int().min(1).max(5).optional(),
    driving_rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().max(1000).optional(),
    is_anonymous: z.boolean().optional().default(false),
});

// Rides (POST /ratings/ride) — range and length answers come from the controller
const rateRideSchema = z.object({
    rideId: z.string().uuid().optional(),
    score: z.union([z.number(), z.string().max(4)]).optional(),
    comment: z.string().nullish(),
});

module.exports = { createReviewSchema, rateRideSchema };
