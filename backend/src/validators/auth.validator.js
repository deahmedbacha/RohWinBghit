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

const refreshSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});

const forgotPasswordSchema = z.object({
    email: z.string().email('Invalid email address'),
});

const resetPasswordSchema = z.object({
    token: z.string().min(1, 'Reset token is required'),
    email: z.string().email('Invalid email address'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const sendOtpSchema = z.object({
    phone: z.string().min(8, 'Phone number must be at least 8 characters'),
    firstName: z.string().min(2, 'First name must be at least 2 characters').max(50).optional(),
    lastName: z.string().min(2, 'Last name must be at least 2 characters').max(50).optional(),
    role: z.enum(['passenger', 'driver']).optional(),
});

const verifyOtpSchema = z.object({
    phone: z.string().min(8, 'Phone number must be at least 8 characters'),
    code: z.string().length(6, 'OTP must be exactly 6 characters'),
});

module.exports = {
    registerSchema,
    loginSchema,
    refreshSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    sendOtpSchema,
    verifyOtpSchema,
};
