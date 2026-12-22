/**
 * Driver Validators — availability and withdrawals
 */
const { z } = require('zod');

const updateStatusSchema = z.object({
    online: z.unknown(), // the controller answers 400 unless it is a boolean
    latitude: z.number().min(-90).max(90).nullish(),
    longitude: z.number().min(-180).max(180).nullish(),
});

const withdrawalSchema = z.object({
    amount: z.union([z.number(), z.string().max(20)]).optional(),
    method: z.string().max(20).optional(),
    speed: z.enum(['standard', 'express']).optional(),
    accountName: z.string().trim().max(100).nullish(),
    accountNumber: z.string().trim().max(40).nullish(),
    phone: z.string().trim().max(20).nullish(),
});

module.exports = { updateStatusSchema, withdrawalSchema };
