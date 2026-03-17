/**
 * Payments Routes
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');

module.exports = (controller) => {
    const router = Router();

    router.get('/methods', authenticate, controller.getMethods);
    router.post('/process', authenticate, controller.process);
    router.post('/intent', authenticate, controller.createIntent);
    router.post('/refund/:bookingId', authenticate, controller.refund);
    router.post('/redeem-giftcard', authenticate, controller.redeemGiftCard);

    return router;
};
