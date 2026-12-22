/**
 * Transport Validators — bus & train tickets
 */
const { z } = require('zod');

const bookScheduleSchema = z.object({
    schedule_id: z.string().uuid('schedule_id invalide'),
    seats: z.coerce.number().int().min(1).max(10).optional().default(1),
    // A confirmed ticket is issued immediately, so it must be paid immediately
    payment_method: z.literal('wallet', { message: 'Seul le paiement par portefeuille est accepté pour les billets' }),
});

module.exports = { bookScheduleSchema };
