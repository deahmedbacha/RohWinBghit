/**
 * Payments Routes
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { addCardSchema, rechargeSchema, redeemGiftCardSchema } = require('../validators/payment.validator');

module.exports = (controller) => {
    const router = Router();

    router.get('/methods', authenticate, controller.getMethods);
    router.post('/process', authenticate, controller.process);
    router.post('/intent', authenticate, controller.createIntent);
    router.post('/refund/:bookingId', authenticate, controller.refund);
    router.post('/redeem-giftcard', authenticate, validate(redeemGiftCardSchema), controller.redeemGiftCard);

    // Payment methods management
    router.get('/methods/cards', authenticate, controller.listPaymentMethods);
    router.post('/methods/cards', authenticate, validate(addCardSchema), controller.addPaymentMethod);
    router.delete('/methods/cards/:id', authenticate, controller.deletePaymentMethod);

    // Wallet
    router.get('/wallet', authenticate, controller.getWallet);
    router.get('/wallet/history', authenticate, controller.getWalletHistory);
    router.post('/wallet/recharge', authenticate, validate(rechargeSchema), controller.rechargeWallet);

    return router;
};
