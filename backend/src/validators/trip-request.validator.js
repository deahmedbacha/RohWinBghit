const { z } = require('zod');

// YYYY-MM-DD (an ISO timestamp is accepted, its time part is dropped), today or later
const requestDate = z.string()
    .regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date must be YYYY-MM-DD')
    .transform((value) => value.slice(0, 10))
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date')
    // one day of tolerance: Algeria is ahead of the server's UTC clock
    .refine((value) => Date.parse(value) >= Date.now() - 48 * 3600 * 1000, 'Date is in the past');

const createTripRequestSchema = z.object({
    fromWilayaCode: z.number().int().min(1).max(69),
    toWilayaCode: z.number().int().min(1).max(69),
    date: requestDate,
    timePreference: z.enum(['Matin', 'Après-midi', 'Soir']).optional(),
    seats: z.number().int().min(1).max(8),
    note: z.string().max(500).optional(),
});

// Quick request (POST /trips/request): clients send the wilaya codes as strings or numbers
const publishTripRequestSchema = z.object({
    fromWilayaCode: z.coerce.number().int().min(1).max(69),
    toWilayaCode: z.coerce.number().int().min(1).max(69),
    date: requestDate,
    seats: z.coerce.number().int().min(1).max(8).optional().default(1),
});

const tripRequestIdSchema = z.string().uuid();

module.exports = { createTripRequestSchema, publishTripRequestSchema, tripRequestIdSchema };
