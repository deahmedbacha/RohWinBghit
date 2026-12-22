/**
 * Payments Routes
 */
const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { rechargeSchema, redeemGiftCardSchema, redeemCodeSchema, checkoutSchema, refundSchema } = require('../validators/payment.validator');

const requireUuidParams = require('../middlewares/uuid-params.middleware');
const { userActionLimiter } = require('../middlewares/rate-limit.middleware');

module.exports = (controller) => {
    const router = Router();
    requireUuidParams(router, 'id', 'bookingId');
    // Prepaid codes are bearer money: guessing them must stay impossible
    const codeLimiter = userActionLimiter('redeem-code');

    router.get('/methods', authenticate, controller.getMethods);
    router.post('/process', authenticate, controller.process);
    router.post('/intent', authenticate, controller.createIntent);
    router.post('/refund/:bookingId', authenticate, checkRole(['admin']), validate(refundSchema), controller.refund);
    router.post('/redeem-giftcard', authenticate, codeLimiter, validate(redeemGiftCardSchema), controller.redeemGiftCard);

    // Payment methods management
    router.get('/methods/cards', authenticate, controller.listPaymentMethods);
    router.post('/methods/cards', authenticate, controller.addPaymentMethod);
    router.delete('/methods/cards/:id', authenticate, controller.deletePaymentMethod);

    // Wallet
    router.get('/wallet', authenticate, controller.getWallet);
    router.get('/wallet/history', authenticate, controller.getWalletHistory);
    router.post('/wallet/recharge', authenticate, validate(rechargeSchema), controller.rechargeWallet);
    router.post('/wallet/redeem-code', authenticate, codeLimiter, validate(redeemCodeSchema), controller.redeemCode);

    // Chargily Pay V2 — CIB / Edahabia via hosted redirect
    router.post('/chargily/checkout', authenticate, validate(checkoutSchema), controller.createChargilyCheckout);
    router.get('/chargily/session/:id', authenticate, controller.getChargilySession);
    // Public webhook — raw body is supplied by the app-level express.raw mount in server.js
    // (must run BEFORE express.json so the HMAC-SHA256 signature can be verified)
    router.post('/chargily/webhook', controller.chargilyWebhook);

    return router;
};
