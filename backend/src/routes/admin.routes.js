/**
 * Admin Routes
 */
const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');

module.exports = (controller) => {
    const router = Router();

    // All admin routes require admin role
    router.use(authenticate, checkRole(['admin']));

    router.get('/stats', controller.getStats);
    router.get('/users', controller.getUsers);
    router.patch('/users/:id/role', controller.updateUserRole);
    router.patch('/users/:id/verify', controller.verifyUser);
    router.patch('/users/:id/reject', controller.rejectUser);
    router.get('/vehicles', controller.getVehicles);
    router.patch('/vehicles/:id/verify', controller.verifyVehicle);
    router.patch('/vehicles/:id/reject', controller.rejectVehicle);
    router.get('/trips', controller.getTrips);

    return router;
};
