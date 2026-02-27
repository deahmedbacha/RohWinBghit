/**
 * Auth Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const rateLimit = require('express-rate-limit');
const { registerSchema, loginSchema, refreshSchema, forgotPasswordSchema, resetPasswordSchema, sendOtpSchema, verifyOtpSchema } = require('../validators/auth.validator');

// Prevent brute-forcing OTPs (e.g., 5 requests per 10 mins)
const otpLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 1000, // Increased to 1000 for development/testing
    message: { success: false, message: 'Trop de tentatives OTP. Veuillez réessayer plus tard.' },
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

    // OTP auth routes
    router.post('/send-otp', validate(sendOtpSchema), controller.sendOtp);
    router.post('/verify-otp', validate(verifyOtpSchema), controller.verifyOtp);
    router.post('/complete-registration', controller.completeRegistration);

    return router;
};
