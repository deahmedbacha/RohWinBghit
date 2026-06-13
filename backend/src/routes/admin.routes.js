/**
 * Admin Routes
 */
const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');

module.exports = (controller, vehicleMediaController, driverDocumentsController) => {
    const router = Router();

    // All admin routes require admin role
    router.use(authenticate, checkRole(['admin']));

    // Dashboard
    router.get('/stats', controller.getStats);
    router.get('/activity', controller.getRecentActivity);

    // Users
    router.get('/users/export', controller.exportUsers);
    router.get('/users', controller.getUsers);
    router.get('/users/:id', controller.getUserDetail);
    router.patch('/users/:id', controller.updateUser);
    router.patch('/users/:id/role', controller.updateUserRole);
    router.patch('/users/:id/verify', controller.verifyUser);
    router.patch('/users/:id/reject', controller.rejectUser);
    router.patch('/users/:id/toggle-active', controller.toggleUserActive);
    router.delete('/users/:id', controller.softDeleteUser);

    // KYC System endpoints
    router.get('/kyc/pending', controller.getPendingKYC);
    router.get('/kyc/file/:filename', controller.getKYCFile);
    router.patch('/kyc/:userId/approve', controller.approveKYC);
    router.patch('/kyc/:userId/reject', controller.rejectKYC);

    // Drivers (dedicated)
    router.get('/drivers', controller.getDrivers);
    router.get('/drivers/:id', controller.getDriverDetail);
    router.patch('/drivers/:id/verify', controller.verifyDriver);
    router.patch('/drivers/:id/suspend', controller.suspendDriver);
    router.delete('/drivers/:id', controller.deleteDriver);

    // Vehicles
    router.get('/vehicles', controller.getVehicles);
    router.patch('/vehicles/:id/verify', controller.verifyVehicle);
    router.patch('/vehicles/:id/reject', controller.rejectVehicle);

    // Trips
    router.get('/trips', controller.getTrips);

    // Bookings
    router.get('/bookings', controller.getBookings);

    // Document review endpoints
    if (vehicleMediaController) {
        router.get('/documents', vehicleMediaController.getAllDocuments);
        router.patch('/documents/:id/review', vehicleMediaController.reviewDocument);
    }

    // Driver document review (permis, carte grise, assurance)
    if (driverDocumentsController) {
        router.get('/driver-documents', driverDocumentsController.getAllForAdmin);
        router.patch('/driver-documents/:id/review', driverDocumentsController.reviewDocument);
    }

    // Platform settings
    router.get('/settings', controller.getSettings);
    router.patch('/settings', controller.updateSettings);

    // Prepaid wallet recharge codes
    router.post('/recharge-codes', controller.generateRechargeCodes);

    return router;
};
