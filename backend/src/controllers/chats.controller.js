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
            const { targetUserId } = req.body;
            if (!targetUserId) {
                return ResponseUtil.badRequest(res, 'Target user ID required');
            }
            if (targetUserId === req.user.userId) {
                return ResponseUtil.badRequest(res, 'Cannot chat with yourself');
            }

            const chat = await this.chatModel.findOrCreate(req.user.userId, targetUserId);
            ResponseUtil.success(res, chat, 'Chat initiated');
        } catch (error) {
            console.error('Initiate chat error:', error);
            ResponseUtil.error(res, error.message || 'Failed to initiate chat');
        }
    };

    getMessages = async (req, res) => {
        try {
            const { page = 1, limit = 50 } = req.query;
            const chat = await this.db('chats').where({ id: req.params.chatId }).first();
            if (!chat || (chat.user1_id !== req.user.userId && chat.user2_id !== req.user.userId)) {
                return ResponseUtil.notFound(res, 'Chat not found');
            }

            const messages = await this.chatModel.getMessages(req.params.chatId, {
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit),
            });

            ResponseUtil.success(res, messages, 'Messages retrieved');
        } catch (error) {
            console.error('Get messages error:', error);
            ResponseUtil.error(res, 'Failed to get messages');
        }
    };

    sendMessage = async (req, res) => {
        try {
            const { content } = req.body;
            if (!content) {
                return ResponseUtil.badRequest(res, 'Message content required');
            }

            const message = await this.chatModel.sendMessage(req.params.chatId, req.user.userId, content);
            ResponseUtil.created(res, message, 'Message sent');
        } catch (error) {
            console.error('Send message error:', error);
            ResponseUtil.error(res, 'Failed to send message');
        }
    };

    markAsRead = async (req, res) => {
        try {
            await this.chatModel.markAsRead(req.params.chatId, req.user.userId);
            ResponseUtil.success(res, null, 'Messages marked as read');
        } catch (error) {
            console.error('Mark read error:', error);
            ResponseUtil.error(res, 'Failed to mark messages as read');
        }
    };
}

module.exports = ChatsController;
