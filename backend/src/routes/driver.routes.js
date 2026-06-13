/**
 * Driver Routes
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');

module.exports = (controller) => {
    const router = Router();

    router.get('/stats', authenticate, controller.getStats);
    router.get('/transactions', authenticate, controller.getTransactions);
    router.patch('/status', authenticate, controller.updateStatus);

    // Cash-out / withdrawals
    router.get('/withdrawals', authenticate, controller.getWithdrawals);
    router.post('/withdrawals', authenticate, controller.createWithdrawal);

    return router;
};
