const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth.middleware');
const TripRequestsController = require('../controllers/trip-requests.controller');

module.exports = (db) => {
    const tripRequestsController = new TripRequestsController(db);

    router.use(authenticate);

    router.post('/', tripRequestsController.create.bind(tripRequestsController));
    router.get('/available', tripRequestsController.getAvailable.bind(tripRequestsController));
    router.get('/my-requests', tripRequestsController.getMyRequests.bind(tripRequestsController));
    router.post('/:id/confirm', tripRequestsController.confirm.bind(tripRequestsController));
    router.post('/:id/reject', tripRequestsController.reject.bind(tripRequestsController));
    router.delete('/:id', tripRequestsController.cancel.bind(tripRequestsController));

    return router;
};
