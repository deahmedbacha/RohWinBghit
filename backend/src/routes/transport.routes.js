/**
 * Transport Routes
 * Bus & Train schedule search and booking endpoints.
 */
const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');

const validate = require('../middlewares/validate.middleware');
const { bookScheduleSchema } = require('../validators/transport.validator');
const requireUuidParams = require('../middlewares/uuid-params.middleware');

module.exports = (controller) => {
    const router = Router();
    requireUuidParams(router, 'id');

    // Public routes — no auth required
    router.get('/search', controller.searchSchedules);
    router.get('/schedule/:id', controller.getScheduleById);

    // Authenticated routes
    router.post('/book', authenticate, validate(bookScheduleSchema), controller.bookSchedule);
    router.get('/my-bookings', authenticate, controller.getMyTransportBookings);
    router.post('/bookings/:id/cancel', authenticate, controller.cancelBooking);

    // Admin routes
    router.get('/admin/stats', authenticate, checkRole(['admin']), controller.adminGetStats);
    router.get('/admin/schedules', authenticate, checkRole(['admin']), controller.adminGetSchedules);
    router.get('/admin/bookings', authenticate, checkRole(['admin']), controller.adminGetBookings);
    router.patch('/admin/schedules/:id/toggle', authenticate, checkRole(['admin']), controller.adminToggleSchedule);
    router.post('/admin/scrape', authenticate, checkRole(['admin']), controller.adminTriggerScrape);

    return router;
};
