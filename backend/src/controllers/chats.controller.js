/**
 * Chats Controller
 */
const ResponseUtil = require('../utils/response.util');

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
            console.error('Get chats error:', error);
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
            console.error('Initiate chat error:', error);
            ResponseUtil.error(res, error.message || 'Failed to initiate chat');
        }
    };

    getMessages = async (req, res) => {
        try {
            const { page = 1, limit = 20 } = req.query;
            const chat = await this.db('chats').where({ id: req.params.chatId }).first();
            if (!chat || (chat.user1_id !== req.user.userId && chat.user2_id !== req.user.userId)) {
                return ResponseUtil.notFound(res, 'Chat not found');
            }

            const result = await this.chatModel.getMessages(req.params.chatId, {
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit),
            });

            ResponseUtil.success(res, {
                messages: result.messages,
                pagination: {
                    page: result.page,
                    limit: parseInt(limit),
                    total: result.total,
                    hasMore: result.hasMore,
                }
            }, 'Messages retrieved');
        } catch (error) {
            console.error('Get messages error:', error);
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
            ResponseUtil.created(res, message, 'Message sent');
        } catch (error) {
            console.error('Send message error:', error);
            ResponseUtil.error(res, 'Failed to send message');
        }
    };


    markAsRead = async (req, res) => {
        try {
            const updatedIds = await this.chatModel.markAsRead(req.params.chatId, req.user.userId);
            ResponseUtil.success(res, { updatedCount: updatedIds.length }, 'Messages marked as read');
        } catch (error) {
            console.error('Mark read error:', error);
            ResponseUtil.error(res, 'Failed to mark messages as read');
        }
    };

    uploadMedia = async (req, res) => {
        try {
            if (!req.file) {
                return ResponseUtil.badRequest(res, 'Media file required');
            }
            
            // Construct the public URL for the client.
            // Using /uploads/chats/ since that's what we defined in server.js Multer storage
            const baseUrl = process.env.BASE_URL || `http://${req.get('host')}`;
            
            // Determine subfolder based on multer logic (or just inspect req.file.destination)
            let subfolder = 'chats';
            if (req.file.destination && req.file.destination.includes('audio')) {
                subfolder = 'audio';
            }
            const fileUrl = `${baseUrl}/uploads/${subfolder}/${req.file.filename}`;
            
            ResponseUtil.success(res, { url: fileUrl }, 'Media uploaded');
        } catch (error) {
            console.error('Upload media error:', error);
            ResponseUtil.error(res, 'Failed to upload media');
        }
    };
}

module.exports = ChatsController;
