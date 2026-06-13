/**
 * Check-in Routes — QR ticket + mutual face verification at trip start
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');

module.exports = (controller, { upload }) => {
    const router = Router();

    router.get('/ticket-token/:bookingId', authenticate, controller.getTicketToken);
    router.post('/scan', authenticate, controller.scan);
    router.post('/:bookingId/verify-face', authenticate, upload.single('image'), controller.verifyFace);

    return router;
};
