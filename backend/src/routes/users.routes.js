/**
 * Users Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { otpLimiter, userActionLimiter } = require('../middlewares/rate-limit.middleware');
const {
    updateProfileSchema,
    changePasswordSchema,
    updatePreferencesSchema,
    changePhoneRequestSchema,
    changePhoneConfirmSchema,
} = require('../validators/user.validator');
const requireUuidParams = require('../middlewares/uuid-params.middleware');

module.exports = (controller, { upload }) => {
    const router = Router();
    requireUuidParams(router, 'id');

    // Profile
    router.get('/me', authenticate, controller.getMe);
    router.get('/public/:id', authenticate, controller.getPublicProfile);
    router.get('/profile/stats', authenticate, controller.getProfileStats);
    router.put('/profile', authenticate, validate(updateProfileSchema), controller.updateProfile);
    router.post('/become-driver', authenticate, controller.becomeDriver);
    router.post('/avatar', authenticate, upload.single('avatar'), controller.uploadAvatar);
    router.put('/password', authenticate, validate(changePasswordSchema), controller.changePassword);

    // Preferences & security
    router.put('/preferences', authenticate, validate(updatePreferencesSchema), controller.updatePreferences);
    router.post('/phone/request-change', authenticate, validate(changePhoneRequestSchema), otpLimiter('phone-request', 'newPhone'), controller.requestPhoneChange);
    router.post('/phone/confirm-change', authenticate, validate(changePhoneConfirmSchema), otpLimiter('phone-confirm', 'newPhone'), controller.confirmPhoneChange);

    // Referral
    router.get('/referral', authenticate, controller.getReferralInfo);
    router.get('/notifications', authenticate, controller.getNotifications);
    router.get('/notifications/unread-count', authenticate, controller.getUnreadCount);
    router.post('/notifications/read-all', authenticate, controller.markAllNotificationsRead);
    router.post('/notifications/:id/read', authenticate, controller.markNotificationRead);
    router.get('/me/documents/:document', authenticate, controller.getMyDocument);
    router.post('/verification/submit', authenticate, userActionLimiter('verification-submit'), controller.submitVerification);
    router.post('/upload-docs', authenticate, userActionLimiter('upload-docs'), upload.fields([
        { name: 'identity_front', maxCount: 1 },
        { name: 'identity_back', maxCount: 1 },
        { name: 'license_front', maxCount: 1 },
        { name: 'license_back', maxCount: 1 },
    ]), controller.uploadDocs);
    router.post('/upload-passenger-docs', authenticate, userActionLimiter('upload-passenger-docs'), upload.fields([
        { name: 'identity_doc', maxCount: 1 },
        { name: 'medical_cert', maxCount: 1 },
        { name: 'portrait_photo', maxCount: 1 },
    ]), controller.uploadPassengerDocs);

    return router;
};
