/**
 * Auth Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const rateLimit = require('express-rate-limit');
const { registerSchema, loginSchema, refreshSchema, forgotPasswordSchema, resetPasswordSchema, sendOtpSchema, verifyOtpSchema } = require('../validators/auth.validator');

// Prevent brute-forcing OTPs
// Dev: très permissif (tests locaux), Prod: strict
const otpLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: process.env.NODE_ENV === 'test' ? 3 : (process.env.NODE_ENV === 'production' ? 5 : 1000),
    message: { success: false, message: 'Trop de tentatives OTP. Veuillez réessayer plus tard.' },
    keyGenerator: (req) => req.body.phone || req.ip,
    skip: () => process.env.NODE_ENV === 'development', // ← désactive complètement en dev
});

module.exports = (controller) => {
    const router = Router();

    router.post('/register', validate(registerSchema), controller.register);
    router.post('/login', validate(loginSchema), controller.login);
    router.post('/refresh', validate(refreshSchema), controller.refresh);
    router.get('/me', authenticate, controller.me);
    router.post('/forgot-password', validate(forgotPasswordSchema), controller.forgotPassword);
    router.post('/reset-password', validate(resetPasswordSchema), controller.resetPassword);
    router.post('/logout', authenticate, controller.logout);
    router.post('/sessions/logout-all', authenticate, controller.logoutAllDevices);

    // OTP auth routes
    router.post('/send-otp', otpLimiter, validate(sendOtpSchema), controller.sendOtp);
    router.post('/verify-otp', otpLimiter, validate(verifyOtpSchema), controller.verifyOtp);
    router.post('/complete-registration', controller.completeRegistration);

    return router;
};
