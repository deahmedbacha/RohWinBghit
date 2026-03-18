const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');

module.exports = (controller, { upload }) => {
    const router = Router();

    // ── Start verification session ──────────────────────────────
    router.post('/start', authenticate, controller.startVerification);

    // ── Upload CIN recto + verso (images) ──────────────────────
    router.post('/upload-id', authenticate, upload.fields([
        { name: 'front', maxCount: 1 },
        { name: 'back', maxCount: 1 }
    ]), controller.uploadId);

    // ── NEW: Full pipeline — CIN + liveness video ───────────────
    // Client uploads all files; response is immediate (async AI)
    router.post('/submit-video', authenticate, upload.fields([
        { name: 'cin_recto', maxCount: 1 },
        { name: 'cin_verso', maxCount: 1 },
        { name: 'liveness_video', maxCount: 1 },
    ]), controller.submitVideo);

    // ── Live camera face detection ──────────────────────────────
    router.post('/detect-face', authenticate, upload.single('image'), controller.detectFace);

    // ── Legacy selfie endpoint (kept for backward compat) ───────
    router.post('/submit-selfie', authenticate, upload.single('selfie'), controller.submitSelfie);

    // ── Poll verification status ────────────────────────────────
    router.get('/status', authenticate, controller.getStatus);
    router.get('/status/:id', authenticate, controller.getStatus);

    // ── Admin endpoints ─────────────────────────────────────────
    router.get('/admin/queue', authenticate, controller.adminGetQueue);
    router.post('/admin/:id/approve', authenticate, controller.adminApprove);
    router.post('/admin/:id/reject', authenticate, controller.adminReject);

    return router;
};
