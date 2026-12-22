const { Router } = require('express');
const { authenticate, checkRole } = require('../middlewares/auth.middleware');
const { userActionLimiter } = require('../middlewares/rate-limit.middleware');
const validate = require('../middlewares/validate.middleware');
const requireUuidParams = require('../middlewares/uuid-params.middleware');
const { reasonSchema } = require('../validators/admin.validator');

module.exports = (controller, { upload }) => {
    const router = Router();
    requireUuidParams(router, 'id');

    // Start verification session
    router.post('/start', authenticate, controller.startVerification);

    // Manual KYC Uploads (New Flow)
    router.post('/upload-cin', authenticate, userActionLimiter('verification-upload-cin', { max: 12, ipMax: 100 }), upload.fields([
        { name: 'cin_recto', maxCount: 1 },
        { name: 'cin_verso', maxCount: 1 }
    ]), controller.uploadCin);

    router.post('/upload-face', authenticate, userActionLimiter('verification-upload-face', { max: 20, ipMax: 150 }), upload.single('selfie'), controller.uploadFace);

    // Legacy CIN + liveness video
    router.post('/submit-video', authenticate, userActionLimiter('verification-submit-video', { max: 10, ipMax: 80 }), upload.fields([
        { name: 'cin_recto', maxCount: 1 },
        { name: 'cin_verso', maxCount: 1 },
        { name: 'liveness_video', maxCount: 1 },
    ]), controller.submitVideo);

    // Real-time AI validation (pre-capture)
    router.post('/validate-card-frame', authenticate, userActionLimiter('verification-validate-card-frame', { max: 3000, ipMax: 15000 }), upload.single('image'), controller.validateCardFrame);
    router.post('/check-liveness', authenticate, userActionLimiter('verification-check-liveness', { max: 3000, ipMax: 15000 }), upload.single('image'), controller.checkLiveness);

    // Reset rejected verification
    router.post('/reset', authenticate, controller.resetVerification);

    // Poll verification status
    router.get('/status', authenticate, controller.getStatus);
    router.get('/status/:id', authenticate, controller.getStatus);

    // Admin endpoints
    const adminOnly = [authenticate, checkRole(['admin'])];
    router.get('/admin/queue', ...adminOnly, controller.adminGetQueue);
    router.post('/admin/:id/approve', ...adminOnly, controller.adminApprove);
    router.post('/admin/:id/reject', ...adminOnly, validate(reasonSchema), controller.adminReject);

    return router;
};
