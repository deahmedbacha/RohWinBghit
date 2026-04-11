/**
 * Payment Validators — Zod schemas for card / wallet routes
 */
const { z } = require('zod');

const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;

const addCardSchema = z.object({
    type: z.enum(['cib', 'edahabia']),
    cardNumber: z.string().regex(/^\d{16,20}$/, 'Invalid card number'),
    cardholderName: z.string().min(2).max(100),
    expiryMonth: z.number().int().min(1).max(12),
    expiryYear: z.number().int().min(CURRENT_YEAR).max(CURRENT_YEAR + 20),
})
    .refine((data) => (data.type === 'cib' ? data.cardNumber.length === 16 : data.cardNumber.length === 20), {
        message: 'CIB cards have 16 digits, Edahabia cards have 20 digits',
        path: ['cardNumber'],
    })
    .refine((data) => !(data.expiryYear === CURRENT_YEAR && data.expiryMonth < CURRENT_MONTH), {
        message: 'Card is expired',
        path: ['expiryMonth'],
    });

const rechargeSchema = z.object({
    amount: z.number().positive().max(1_000_000),
    paymentMethodId: z.string().uuid(),
});

const redeemGiftCardSchema = z.object({
    code: z.string().min(4).max(40),
});

module.exports = { addCardSchema, rechargeSchema, redeemGiftCardSchema };
