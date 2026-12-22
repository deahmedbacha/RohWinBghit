/**
 * Notifications Routes
 * All routes require authentication (JWT Bearer token).
 *
 * GET    /api/notifications            — paginated list + unread count
 * GET    /api/notifications/unread     — badge count only (lightweight)
 * PATCH  /api/notifications/read-all  — mark all as read
 * PATCH  /api/notifications/:id/read  — mark one as read
 * POST   /api/notifications/token     — register / refresh FCM device token
 * DELETE /api/notifications/token     — forget the device token (app logout)
 */

const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const requireUuidParams = require('../middlewares/uuid-params.middleware');
const { pushTokenSchema } = require('../validators/notification.validator');

module.exports = (notificationsController) => {
    const router = express.Router();
    requireUuidParams(router, 'id');

    // All notifications routes require a valid JWT
    router.use(authenticate);

    // Static routes must be declared before parameterised routes
    // to avoid ":id" capturing "unread" or "read-all"
    router.get('/unread',      notificationsController.unreadCount);
    router.patch('/read-all',  notificationsController.markAllRead);
    router.post('/token',      validate(pushTokenSchema), notificationsController.registerToken);
    router.delete('/token',    notificationsController.unregisterToken);

    // Parameterised routes
    router.get('/',            notificationsController.list);
    router.patch('/:id/read',  notificationsController.markRead);

    return router;
};
