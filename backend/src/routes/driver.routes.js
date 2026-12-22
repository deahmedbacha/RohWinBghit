/**
 * Driver Routes
 */
const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { updateStatusSchema, withdrawalSchema } = require('../validators/driver.validator');

module.exports = (controller) => {
    const router = Router();
    router.use(authenticate, checkRole(['driver']));

    router.get('/stats', controller.getStats);
    router.get('/transactions', controller.getTransactions);
    router.patch('/status', validate(updateStatusSchema), controller.updateStatus);

    // Cash-out / withdrawals
    router.get('/withdrawals', controller.getWithdrawals);
    router.post('/withdrawals', validate(withdrawalSchema), controller.createWithdrawal);

    return router;
};
