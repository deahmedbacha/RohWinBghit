/**
 * Auth Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate, optionalAuth } = require('../middlewares/auth.middleware');
const { otpLimiter, credentialLimiter, ipLimiter } = require('../middlewares/rate-limit.middleware');
const { registerSchema, loginSchema, refreshSchema, forgotPasswordSchema, resetPasswordSchema, sendOtpSchema, verifyOtpSchema, completeRegistrationSchema } = require('../validators/auth.validator');

module.exports = (controller) => {
    const router = Router();

    router.post('/register', validate(registerSchema), ipLimiter('register', { max: 30 }), controller.register);
    router.post('/login', validate(loginSchema), credentialLimiter('login'), controller.login);
    router.post('/refresh', validate(refreshSchema), ipLimiter('refresh', { max: 300 }), controller.refresh);
    router.get('/me', authenticate, controller.me);
    router.post('/forgot-password', validate(forgotPasswordSchema), credentialLimiter('forgot-password'), controller.forgotPassword);
    router.post('/reset-password', validate(resetPasswordSchema), credentialLimiter('reset-password'), controller.resetPassword);
    // An expired access token must not prevent revoking the refresh token
    router.post('/logout', optionalAuth, controller.logout);
    router.post('/sessions/logout-all', authenticate, controller.logoutAllDevices);

    // OTP auth routes — validation first, so limiter keys are normalized
    router.post('/send-otp', validate(sendOtpSchema), otpLimiter('send'), controller.sendOtp);
    router.post('/verify-otp', validate(verifyOtpSchema), otpLimiter('verify'), controller.verifyOtp);
    router.post('/complete-registration', validate(completeRegistrationSchema), ipLimiter('complete-registration', { max: 30 }), controller.completeRegistration);

    return router;
};
