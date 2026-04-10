/**
 * User Validators — Zod schemas for user/profile routes
 */
const { z } = require('zod');

const ALGERIAN_PHONE_REGEX = /^[567]\d{8}$/;

const updateProfileSchema = z.object({
    firstName: z.string().min(2).max(50).optional(),
    lastName: z.string().min(2).max(50).optional(),
    phone: z.string().max(20).optional(),
    dateOfBirth: z.string().optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    role: z.enum(['passenger', 'driver', 'admin']).optional(),
    wilayaCode: z.union([z.string(), z.number()]).optional(),
    city: z.string().max(100).optional(),
    bio: z.string().max(500).optional(),
    hasCar: z.boolean().optional(),
    hasLicenseTwoYears: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
});

const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

const verificationSubmitSchema = z.object({
    identityCardFrontUrl: z.string().url().optional(),
    identityCardBackUrl: z.string().url().optional(),
    licenseFrontUrl: z.string().url().optional(),
    licenseBackUrl: z.string().url().optional(),
});

const updatePreferencesSchema = z.object({
    notificationsEnabled: z.boolean().optional(),
    language: z.enum(['fr', 'ar', 'en']).optional(),
    theme: z.enum(['light', 'dark', 'system']).optional(),
}).refine((data) => Object.keys(data).length > 0, {
    message: 'At least one preference must be provided',
});

const changePhoneRequestSchema = z.object({
    newPhone: z.string().regex(ALGERIAN_PHONE_REGEX, 'Invalid Algerian phone number'),
});

const changePhoneConfirmSchema = z.object({
    newPhone: z.string().regex(ALGERIAN_PHONE_REGEX, 'Invalid Algerian phone number'),
    otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

module.exports = {
    updateProfileSchema,
    changePasswordSchema,
    verificationSubmitSchema,
    updatePreferencesSchema,
    changePhoneRequestSchema,
    changePhoneConfirmSchema,
};
