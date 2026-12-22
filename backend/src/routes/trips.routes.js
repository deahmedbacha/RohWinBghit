/**
 * Trips Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate, optionalAuth, checkRole } = require('../middlewares/auth.middleware');
const createRequireVerified = require('../middlewares/verification.middleware');
const { createTripSchema, updateTripSchema, cancelTripSchema } = require('../validators/trip.validator');

const { publishTripRequestSchema } = require('../validators/trip-request.validator');
const requireUuidParams = require('../middlewares/uuid-params.middleware');

module.exports = (controller, db) => {
    const requireVerified = createRequireVerified(db);
    const router = Router();
    requireUuidParams(router, 'id');

    router.get('/search', optionalAuth, controller.search);
    router.get('/my-trips', authenticate, controller.myTrips);
    router.get('/requests', authenticate, checkRole(['driver', 'admin']), controller.getRequests);      // driver: see passenger requests on their route
    router.get('/heatmap', authenticate, controller.getHeatmap);       // driver: demand heatmap overlay
    router.post('/request', authenticate, requireVerified, validate(publishTripRequestSchema), controller.createRequest);    // passenger: publish a trip request
    router.get('/:id', optionalAuth, controller.getById);
    router.post('/', authenticate, checkRole(['driver', 'admin']), requireVerified, validate(createTripSchema), controller.create);
    router.put('/:id', authenticate, validate(updateTripSchema), controller.update);
    router.delete('/:id', authenticate, controller.delete);
    router.post('/:id/cancel', authenticate, validate(cancelTripSchema), controller.cancel);
    router.post('/:id/start', authenticate, controller.start);
    router.post('/:id/complete', authenticate, controller.complete);
    router.get('/:id/share-link', authenticate, controller.getShareLink);

    return router;
};
