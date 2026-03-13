const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');

module.exports = (controller, { upload }) => {
    const router = Router();

    // Endpoints for passenger/driver verification flow
    router.post('/start', authenticate, controller.startVerification);

    router.post('/upload-id', authenticate, upload.fields([
        { name: 'front', maxCount: 1 },
        { name: 'back', maxCount: 1 }
    ]), controller.uploadId);

    router.post('/detect-face', authenticate, upload.single('image'), controller.detectFace);

    router.post('/submit-selfie', authenticate, upload.single('selfie'), controller.submitSelfie);

    router.get('/status', authenticate, controller.getStatus);

    // Admin endpoints (simulated approval via webhook/postman)
    router.post('/admin/:id/approve', authenticate, controller.adminApprove);
    router.post('/admin/:id/reject', authenticate, controller.adminReject);

    return router;
};
