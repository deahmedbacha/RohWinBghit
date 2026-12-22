/**
 * Chats Routes
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const requireUuidParams = require('../middlewares/uuid-params.middleware');
const { initiateChatSchema, sendMessageSchema } = require('../validators/chat.validator');

module.exports = (controller, { upload } = {}) => {
    const router = Router();
    requireUuidParams(router, 'chatId');

    router.get('/', authenticate, controller.list);
    router.post('/initiate', authenticate, validate(initiateChatSchema), controller.initiate);
    // Signed links: <img>/<audio> cannot send an Authorization header
    router.get('/media/:folder/:filename', controller.getSignedMedia);
    router.get('/:chatId/media/:filename', authenticate, controller.getMedia);
    router.get('/:chatId/messages', authenticate, controller.getMessages);
    router.post('/:chatId/messages', authenticate, validate(sendMessageSchema), controller.sendMessage);
    router.post('/:chatId/read', authenticate, controller.markAsRead);
    
    // Media Upload
    if (upload) {
        router.post('/upload', authenticate, upload.single('chat_media'), controller.uploadMedia);
    }

    return router;
};
