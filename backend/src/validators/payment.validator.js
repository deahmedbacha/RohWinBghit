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

const redeemCodeSchema = z.object({ code: z.string().max(40).optional() });

const checkoutSchema = z.object({
    purpose: z.string().max(30).optional(),
    paymentMethod: z.string().max(20).optional(),
    bookingId: z.string().uuid().nullish(),
    amount: z.union([z.number(), z.string().max(20)]).nullish(),
});

const refundSchema = z.object({
    method: z.string().max(20).optional(),
    transactionId: z.string().max(255).optional(),
    amount: z.number().positive().max(1_000_000).optional(),
});

module.exports = { rechargeSchema, redeemGiftCardSchema, redeemCodeSchema, checkoutSchema, refundSchema };
