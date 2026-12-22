/**
 * Chats Controller
 */
const ResponseUtil = require('../utils/response.util');
const logger = require('../config/logger');
const { MessageError } = require('../models/Chat.model');
const { setSafeFileHeaders } = require('../utils/protected-file.util');
const { signMediaPath, verifySignature, mediaFilePath, presentMessage } = require('../utils/chat-media.util');

const MEDIA_CONTENT_TYPES = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
    m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', ogg: 'audio/ogg', webm: 'audio/webm',
};

const apiBaseUrl = (req) => process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;

class ChatsController {
    constructor({ db, chatModel }) {
        this.db = db;
        this.chatModel = chatModel;
    }

    list = async (req, res) => {
        try {
            const chats = await this.chatModel.getUserChats(req.user.userId);
            ResponseUtil.success(res, chats, 'Chats retrieved');
        } catch (error) {
            logger.error('Get chats error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get chats');
        }
    };

    initiate = async (req, res) => {
        try {
            const { targetUserId, tripId } = req.body;
            if (!targetUserId) {
                return ResponseUtil.badRequest(res, 'Target user ID required');
            }
            if (targetUserId === req.user.userId) {
                return ResponseUtil.badRequest(res, 'Cannot chat with yourself');
            }

            const chat = await this.chatModel.findOrCreate(req.user.userId, targetUserId, tripId || null);
            // Pass currentUserId so otherUser is correctly populated
            const formatted = this.chatModel.format(chat._raw || chat, req.user.userId);
            ResponseUtil.success(res, formatted, 'Chat initiated');
        } catch (error) {
            logger.error('Initiate chat error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to initiate chat');
        }
    };

    getMessages = async (req, res) => {
        try {
            const { page = 1, limit = 20 } = req.query;
            const chat = await this.chatModel.findForParticipant(req.params.chatId, req.user.userId);
            if (!chat) {
                return ResponseUtil.notFound(res, 'Chat not found');
            }

            const result = await this.chatModel.getMessages(req.params.chatId, {
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit),
            });

            ResponseUtil.success(res, {
                messages: result.messages.map((m) => presentMessage(m, apiBaseUrl(req))),
                pagination: {
                    page: result.page,
                    limit: parseInt(limit),
                    total: result.total,
                    hasMore: result.hasMore,
                }
            }, 'Messages retrieved');
        } catch (error) {
            logger.error('Get messages error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get messages');
        }
    };

    sendMessage = async (req, res) => {
        try {
            const { content, type = 'text', mediaUrl = null, metadata = null } = req.body;
            if (!content && !mediaUrl) {
                return ResponseUtil.badRequest(res, 'Message content or media URL required');
            }

            const message = await this.chatModel.sendMessage(
                req.params.chatId,
                req.user.userId,
                content || '',
                type,
                mediaUrl,
                metadata
            );
            ResponseUtil.created(res, presentMessage(message, apiBaseUrl(req)), 'Message sent');
        } catch (error) {
            if (error instanceof MessageError) {
                return error.code === 'CHAT_NOT_FOUND'
                    ? ResponseUtil.notFound(res, error.message)
                    : ResponseUtil.badRequest(res, error.message);
            }
            logger.error('Send message error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to send message');
        }
    };


    markAsRead = async (req, res) => {
        try {
            const chat = await this.chatModel.findForParticipant(req.params.chatId, req.user.userId);
            if (!chat) return ResponseUtil.notFound(res, 'Chat not found');

            const updatedIds = await this.chatModel.markAsRead(req.params.chatId, req.user.userId);
            ResponseUtil.success(res, { updatedCount: updatedIds.length }, 'Messages marked as read');
        } catch (error) {
            logger.error('Mark read error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to mark messages as read');
        }
    };

    uploadMedia = async (req, res) => {
        try {
            if (!req.file) {
                return ResponseUtil.badRequest(res, 'Media file required');
            }
            
            const folder = req.file.mimetype.startsWith('image/') ? 'chats' : 'audio';
            const url = signMediaPath(`/uploads/${folder}/${req.file.filename}`, apiBaseUrl(req));
            ResponseUtil.success(res, { url }, 'Media uploaded');
        } catch (error) {
            logger.error('Upload media error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to upload media');
        }
    };

    _streamMedia = (res, folder, filename) => {
        const filePath = mediaFilePath(folder, filename);
        if (!filePath) return ResponseUtil.notFound(res, 'Media not found');

        const contentType = MEDIA_CONTENT_TYPES[filename.split('.').pop().toLowerCase()];
        setSafeFileHeaders(res);
        res.setHeader('Content-Type', contentType || 'application/octet-stream');
        if (!contentType) res.setHeader('Content-Disposition', 'attachment');
        // sendFile supports Range requests, which audio players need
        return res.sendFile(filePath, { headers: { 'Cache-Control': 'private, max-age=3600' }, cacheControl: false }, (err) => {
            if (err && !res.headersSent) ResponseUtil.notFound(res, 'Media not found');
        });
    };

    /** GET /chats/media/:folder/:filename?exp&sig — short-lived signed URL */
    getSignedMedia = (req, res) => {
        const { folder, filename } = req.params;
        const { exp, sig } = req.query;
        if (!verifySignature({ folder, filename, exp, sig })) {
            return ResponseUtil.forbidden(res, 'Invalid or expired media link');
        }
        return this._streamMedia(res, folder, filename);
    };

    /** GET /chats/:chatId/media/:filename — participants only (Bearer token) */
    getMedia = async (req, res) => {
        try {
            const { chatId, filename } = req.params;
            const chat = await this.chatModel.findForParticipant(chatId, req.user.userId);
            const folder = chat && await this.chatModel.findMediaFolder(chatId, filename);
            if (!folder) return ResponseUtil.notFound(res, 'Media not found');
            return this._streamMedia(res, folder, filename);
        } catch (error) {
            logger.error('Get chat media error', { error: error.message });
            return ResponseUtil.error(res, 'Failed to get media');
        }
    };
}

module.exports = ChatsController;
