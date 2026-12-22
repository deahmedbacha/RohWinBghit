/**
 * Driver Routes
 */
const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');

module.exports = (controller) => {
    const router = Router();
    router.use(authenticate, checkRole(['driver']));

    router.get('/stats', controller.getStats);
    router.get('/transactions', controller.getTransactions);
    router.patch('/status', controller.updateStatus);

    // Cash-out / withdrawals
    router.get('/withdrawals', controller.getWithdrawals);
    router.post('/withdrawals', controller.createWithdrawal);

    return router;
};
