/**
 * Chats Routes
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');

module.exports = (controller, { upload } = {}) => {
    const router = Router();

    router.get('/', authenticate, controller.list);
    router.post('/initiate', authenticate, controller.initiate);
    // Signed links: <img>/<audio> cannot send an Authorization header
    router.get('/media/:folder/:filename', controller.getSignedMedia);
    router.get('/:chatId/media/:filename', authenticate, controller.getMedia);
    router.get('/:chatId/messages', authenticate, controller.getMessages);
    router.post('/:chatId/messages', authenticate, controller.sendMessage);
    router.post('/:chatId/read', authenticate, controller.markAsRead);
    
    // Media Upload
    if (upload) {
        router.post('/upload', authenticate, upload.single('chat_media'), controller.uploadMedia);
    }

    return router;
};
