/**
 * Ratings Routes
 * Mount: app.use(`${apiPrefix}/ratings`, ratingsRoutes(ratingsController))
 */

'use strict';

const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');

const requireAuth = [authenticate];
const requireActive = [authenticate, checkRole(['driver', 'passenger', 'admin'])];

module.exports = (controller) => {
    const router = Router();

    // POST /api/ratings/ride
    // Submit rating — driver or passenger only
    router.post('/ride', authenticate, checkRole(['driver', 'passenger']), controller.submit);

    // GET /api/ratings/ride/:rideId
    // Check if user already rated + get all ratings for this ride
    router.get('/ride/:rideId', ...requireAuth, controller.getRide);

    // GET /api/ratings/user/:userId
    // Paginated rating history for a user's profile
    router.get('/user/:userId', ...requireAuth, controller.getUser);

    return router;
};
