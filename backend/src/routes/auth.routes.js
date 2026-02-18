/**
 * Auth Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { registerSchema, loginSchema, refreshSchema, forgotPasswordSchema, resetPasswordSchema } = require('../validators/auth.validator');

module.exports = (controller) => {
    const router = Router();

    router.post('/register', validate(registerSchema), controller.register);
    router.post('/login', validate(loginSchema), controller.login);
    router.post('/refresh', validate(refreshSchema), controller.refresh);
    router.get('/me', authenticate, controller.me);
    router.post('/forgot-password', validate(forgotPasswordSchema), controller.forgotPassword);
    router.post('/reset-password', validate(resetPasswordSchema), controller.resetPassword);
    router.post('/logout', authenticate, controller.logout);

    return router;
};
