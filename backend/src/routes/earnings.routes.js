/**
 * Earnings Routes
 * Mount: app.use(`${apiPrefix}/earnings`, earningsRoutes(earningsController))
 */

'use strict';

const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');

const requireDriver = [authenticate, checkRole(['driver', 'admin'])];

module.exports = (controller) => {
    const router = Router();

    // All routes require a valid driver JWT
    router.use(...requireDriver);

    // GET /api/earnings/today   — daily aggregate + 24h hourly chart data
    router.get('/today', controller.getToday);

    // GET /api/earnings/rides   — paginated per-ride breakdown (?page=1&limit=20)
    router.get('/rides', controller.getRides);

    // GET /api/earnings/summary — lightweight home-screen balance widget
    router.get('/summary', controller.getSummary);

    // GET /api/earnings/weekly  — last 7 days daily breakdown
    router.get('/weekly', controller.getWeekly);

    return router;
};
