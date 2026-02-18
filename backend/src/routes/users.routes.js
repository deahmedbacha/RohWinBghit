/**
 * Users Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { updateProfileSchema, changePasswordSchema } = require('../validators/user.validator');

module.exports = (controller, { upload }) => {
    const router = Router();

    router.put('/profile', authenticate, validate(updateProfileSchema), controller.updateProfile);
    router.post('/avatar', authenticate, controller.uploadAvatar);
    router.put('/password', authenticate, validate(changePasswordSchema), controller.changePassword);
    router.get('/notifications', authenticate, controller.getNotifications);
    router.post('/notifications/:id/read', authenticate, controller.markNotificationRead);
    router.post('/verification/submit', authenticate, controller.submitVerification);
    router.post('/upload-docs', authenticate, upload.fields([
        { name: 'identity_front', maxCount: 1 },
        { name: 'identity_back', maxCount: 1 },
        { name: 'license_front', maxCount: 1 },
        { name: 'license_back', maxCount: 1 },
    ]), controller.uploadDocs);

    return router;
};
