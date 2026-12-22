/**
 * Bookings Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const createRequireVerified = require('../middlewares/verification.middleware');
const { createBookingSchema, updateBookingStatusSchema, cancelBookingSchema } = require('../validators/booking.validator');
const requireUuidParams = require('../middlewares/uuid-params.middleware');

module.exports = (controller, db) => {
    const requireVerified = createRequireVerified(db);
    const router = Router();
    requireUuidParams(router, 'id', 'tripId');

    router.post('/', authenticate, requireVerified, validate(createBookingSchema), controller.create);
    router.get('/my-bookings', authenticate, controller.myBookings);
    router.get('/trip/:tripId', authenticate, controller.getByTrip);
    router.get('/:id', authenticate, controller.getById);
    router.post('/:id/cancel', authenticate, validate(cancelBookingSchema), controller.cancel);
    router.patch('/:id/status', authenticate, validate(updateBookingStatusSchema), controller.updateStatus);

    return router;
};
