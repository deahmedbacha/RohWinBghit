/**
 * Payment Validators — Zod schemas for wallet routes
 */
const { z } = require('zod');

const rechargeSchema = z.object({
    amount: z.number().positive().max(1_000_000),
    paymentMethodId: z.string().uuid(),
});

const redeemGiftCardSchema = z.object({
    code: z.string().min(4).max(40),
});

module.exports = { rechargeSchema, redeemGiftCardSchema };
