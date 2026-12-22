/**
 * Trip Validators — Zod schemas for trip routes
 */
const { z } = require('zod');

const createTripSchema = z.object({
    fromWilayaId: z.number().int().min(1).max(69),
    fromCity: z.string().min(1).max(100),
    fromAddress: z.string().max(255).optional(),
    fromLatitude: z.number().optional(),
    fromLongitude: z.number().optional(),
    toWilayaId: z.number().int().min(1).max(69),
    toCity: z.string().min(1).max(100),
    toAddress: z.string().max(255).optional(),
    toLatitude: z.number().optional(),
    toLongitude: z.number().optional(),
    departureDate: z.string().min(1, 'Departure date is required'),
    departureTime: z.string().min(1, 'Departure time is required'),
    estimatedArrival: z.string().optional(),
    distanceKm: z.number().positive().optional(),
    durationMinutes: z.number().int().positive().optional(),
    availableSeats: z.number().int().min(1).max(8),
    pricePerSeat: z.number().positive('Price must be positive'),
    totalPrice: z.number().positive().optional(),
    pricingStrategy: z.enum(['standard', 'dynamic']).optional(),
    vehicleId: z.string().uuid().optional(),
    luggageAllowed: z.boolean().optional(),
    maxLuggageSize: z.enum(['small', 'medium', 'large']).optional(),
    smokingAllowed: z.boolean().optional(),
    petsAllowed: z.boolean().optional(),
    instantBooking: z.boolean().optional(),
    description: z.string().max(500).optional(),
    waypoints: z.array(z.object({
        cityName: z.string(),
        wilayaCode: z.string(),
        stopOrder: z.number().int().positive(),
        priceFromHere: z.number().nonnegative(),
        estimatedArrival: z.string().optional(),
        stopDurationMinutes: z.number().int().nonnegative().optional()
    })).optional(),
    tripRequestId: z.string().uuid().optional(),
});

const updateTripSchema = z.object({
    availableSeats: z.number().int().min(0).max(8).optional(),
    pricePerSeat: z.number().positive().optional(),
    description: z.string().max(500).optional(),
    instantBooking: z.boolean().optional(),
    smokingAllowed: z.boolean().optional(),
    petsAllowed: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
});

const cancelTripSchema = z.object({
    reason: z.string().max(500).optional(),
});

module.exports = { createTripSchema, updateTripSchema, cancelTripSchema };
