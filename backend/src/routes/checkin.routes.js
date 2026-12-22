/**
 * Check-in Routes — QR ticket + mutual face verification at trip start
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const requireUuidParams = require('../middlewares/uuid-params.middleware');
const { scanSchema } = require('../validators/checkin.validator');

module.exports = (controller, { upload }) => {
    const router = Router();
    requireUuidParams(router, 'bookingId');

    router.get('/ticket-token/:bookingId', authenticate, controller.getTicketToken);
    router.post('/scan', authenticate, validate(scanSchema), controller.scan);
    router.post('/:bookingId/verify-face', authenticate, upload.single('image'), controller.verifyFace);

    return router;
};
