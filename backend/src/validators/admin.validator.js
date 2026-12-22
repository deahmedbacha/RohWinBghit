/**
 * Admin Validators — Zod schemas for the back-office routes
 */
const { z } = require('zod');

const MAX_REASON_LENGTH = 1000;
const reason = z.string().trim().max(MAX_REASON_LENGTH).nullish();
// An empty field in the edit form means "leave unchanged"
const unlessEmpty = (schema) => z.literal('').or(schema).nullish();

const updateUserSchema = z.object({
    firstName: unlessEmpty(z.string().trim().min(2).max(50)),
    lastName: unlessEmpty(z.string().trim().min(2).max(50)),
    email: unlessEmpty(z.string().trim().email().max(255)),
    phone: z.string().trim().min(8).max(20).optional(),
    gender: unlessEmpty(z.enum(['male', 'female'])), // users_gender_check
});

const updateUserRoleSchema = z.object({ role: z.string().max(20).optional() });

const reasonSchema = z.object({ reason });

const reviewDocumentSchema = z.object({
    status: z.string().max(20).optional(),
    rejectionReason: reason,
});

const updateSettingsSchema = z.object({
    platformName: z.string().trim().min(1).max(100).optional(),
    language: z.enum(['fr', 'ar', 'en']).optional(),
    commission: z.coerce.number().int().min(0).max(100).optional(),
    minPrice: z.coerce.number().int().min(0).max(1_000_000).optional(),
    maxPrice: z.coerce.number().int().min(0).max(1_000_000).optional(),
    mandatoryVerification: z.boolean().optional(),
    rateLimiting: z.boolean().optional(),
    admin2fa: z.boolean().optional(),
    welcomeEmail: z.boolean().optional(),
    bookingNotifications: z.boolean().optional(),
});

const rechargeCodesSchema = z.object({
    amount: z.coerce.number().positive().max(100_000),
    count: z.coerce.number().int().min(1).max(100).optional(),
});

module.exports = {
    updateUserSchema,
    updateUserRoleSchema,
    reasonSchema,
    reviewDocumentSchema,
    updateSettingsSchema,
    rechargeCodesSchema,
};
