/**
 * Reviews Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { createReviewSchema } = require('../validators/review.validator');
const requireUuidParams = require('../middlewares/uuid-params.middleware');

module.exports = (controller) => {
    const router = Router();
    requireUuidParams(router, 'userId', 'bookingId');

    router.post('/', authenticate, validate(createReviewSchema), controller.create);
    router.get('/user/:userId', controller.getByUser);
    router.get('/can-review/:bookingId', authenticate, controller.canReview);

    return router;
};
