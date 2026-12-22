/**
 * Booking Validators — Zod schemas for booking routes
 */
const { z } = require('zod');

const createBookingSchema = z.object({
    trip_id: z.string().uuid('Invalid trip ID'),
    num_seats: z.number().int().min(1).max(8).optional().default(1),
    payment_method: z.string().max(50).optional(),
    boarding_waypoint_id: z.string().uuid('Invalid boarding stop').optional(),
});

const updateBookingStatusSchema = z.object({
    status: z.enum(['confirmed', 'rejected', 'cancelled'], {
        errorMap: () => ({ message: 'Status must be one of: confirmed, rejected, cancelled' }),
    }),
});

const cancelBookingSchema = z.object({
    reason: z.string().max(500).optional(),
});

module.exports = { createBookingSchema, updateBookingStatusSchema, cancelBookingSchema };
