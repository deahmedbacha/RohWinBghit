const { z } = require('zod');

const createTripRequestSchema = z.object({
    fromWilayaCode: z.number().int().min(1).max(58),
    toWilayaCode: z.number().int().min(1).max(58),
    date: z.string().min(1, 'Date is required'),
    timePreference: z.enum(['Matin', 'Après-midi', 'Soir']).optional(),
    seats: z.number().int().min(1).max(8),
    note: z.string().max(500).optional(),
});

module.exports = { createTripRequestSchema };
