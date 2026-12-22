/**
 * Auth Validators — Zod schemas for auth routes
 */
const { z } = require('zod');

const registerSchema = z.object({
    firstName: z.string().min(2, 'First name must be at least 2 characters').max(50),
    lastName: z.string().min(2, 'Last name must be at least 2 characters').max(50),
    email: z.string().email('Invalid email address'),
    phone: z.string().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: z.enum(['passenger', 'driver']).optional().default('passenger'),
});

const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
});

// Mobile sends the token in the body; web relies on the HttpOnly cookie.
const refreshSchema = z.preprocess((body) => body ?? {}, z.object({
    refreshToken: z.string().min(1, 'Refresh token is required').optional(),
}));

const forgotPasswordSchema = z.object({
    email: z.string().email('Invalid email address'),
});

const resetPasswordSchema = z.object({
    token: z.string().min(1, 'Reset token is required'),
    email: z.string().email('Invalid email address'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const phoneSchema = z.string().trim().min(8, 'Phone number must be at least 8 characters').max(20);

const sendOtpSchema = z.object({
    phone: phoneSchema,
    firstName: z.string().min(2, 'First name must be at least 2 characters').max(50).optional(),
    lastName: z.string().min(2, 'Last name must be at least 2 characters').max(50).optional(),
    role: z.enum(['passenger', 'driver']).optional(),
});

const verifyOtpSchema = z.object({
    phone: phoneSchema,
    code: z.string().trim().regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
});

const completeRegistrationSchema = z.object({
    registrationToken: z.string().min(1, 'Registration token is required'),
    firstName: z.string().trim().min(1, 'First name is required').max(50),
    lastName: z.string().trim().max(50).optional(),
    // Never 'admin': admin accounts are only created by another admin
    role: z.enum(['passenger', 'driver']).optional(),
    wilayaCode: z.union([z.string().max(5), z.number().int()]).nullish(),
    hasCar: z.boolean().nullish(),
    hasLicenseTwoYears: z.boolean().nullish(),
    gender: z.enum(['male', 'female']).nullish(),
    dateOfBirth: z.string().max(30).nullish(),
    referredByCode: z.string().trim().max(12).nullish(),
});

module.exports = {
    registerSchema,
    loginSchema,
    refreshSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    sendOtpSchema,
    verifyOtpSchema,
    completeRegistrationSchema,
};
