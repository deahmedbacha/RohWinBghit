/**
 * Driver Documents Routes
 * Mounted at `${apiPrefix}/driver/documents`.
 */
'use strict';

const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const requireUuidParams = require('../middlewares/uuid-params.middleware');

module.exports = (controller, { upload }) => {
    const router = Router();
    requireUuidParams(router, 'id');

    router.post('/', authenticate, upload.single('driver_document'), controller.uploadDocument);
    router.get('/', authenticate, controller.getMyDocuments);
    router.get('/:id/file', authenticate, controller.streamFile);

    return router;
};
