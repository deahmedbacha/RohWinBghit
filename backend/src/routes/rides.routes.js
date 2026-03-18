/**
 * Rides Routes
 * Mount: app.use(`${apiPrefix}/rides`, ridesRoutes(ridesController))
 *
 * Note: /history, /estimate, /active MUST be declared before /:id
 * so that Express doesn't treat them as an :id param.
 */

'use strict';

const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');

module.exports = (controller) => {
    const router = Router();

    // GET /api/rides/estimate  — fare estimate (Mapbox + surge), open to all roles
    // Moved before authenticate to allow preview without session
    router.get('/estimate', controller.getEstimate);

    // All other rides endpoints require auth
    router.use(authenticate);

    // GET /api/rides/history   — paginated terminal ride history (by role)
    router.get('/history', controller.getHistory);

    // GET /api/rides/active    — REST fallback for active ride on reconnect/cold start
    router.get('/active', checkRole(['passenger', 'driver']), controller.getActive);

    // GET /api/rides/:id       — single ride receipt (participant or admin only)
    router.get('/:id', controller.getById);

    return router;
};
