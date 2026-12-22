/**
 * Vehicle Media Routes (Photos + Documents)
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');

module.exports = (controller, { upload }) => {
    const router = Router();

    // ── Photos ──────────────────────────────────
    router.post('/:id/photos', authenticate, upload.array('photos', 10), controller.uploadPhotos);
    router.get('/:id/photos', authenticate, controller.getPhotos);
    router.delete('/:id/photos/:photoId', authenticate, controller.deletePhoto);

    // ── Documents ───────────────────────────────
    router.post('/:id/documents', authenticate, upload.single('document'), controller.uploadDocument);
    router.get('/:id/documents', authenticate, controller.getDocuments);
    router.get('/:id/documents/:docId/file', authenticate, controller.streamDocument);

    return router;
};
