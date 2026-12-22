const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');
const createRequireVerified = require('../middlewares/verification.middleware');
const validate = require('../middlewares/validate.middleware');
const { createTripRequestSchema, tripRequestIdSchema } = require('../validators/trip-request.validator');
const ResponseUtil = require('../utils/response.util');
const TripRequestsController = require('../controllers/trip-requests.controller');

module.exports = (db) => {
    const router = Router();
    const requireVerified = createRequireVerified(db);
    const controller = new TripRequestsController(db);

    router.use(authenticate);
    router.param('id', (_req, res, next, id) => (
        tripRequestIdSchema.safeParse(id).success ? next() : ResponseUtil.notFound(res, 'Trip request not found')
    ));

    router.post('/', checkRole(['passenger']), requireVerified, validate(createTripRequestSchema), controller.create.bind(controller));
    router.get('/available', checkRole(['driver']), controller.getAvailable.bind(controller));
    router.get('/my-requests', controller.getMyRequests.bind(controller));
    router.post('/:id/confirm', requireVerified, controller.confirm.bind(controller));
    router.post('/:id/reject', controller.reject.bind(controller));
    router.delete('/:id', controller.cancel.bind(controller));

    return router;
};
