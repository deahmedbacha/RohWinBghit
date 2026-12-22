/**
 * Chat Model
 * Represents chat conversations between users
 */

const fs = require('fs');
const { MEDIA_TYPES, parseMediaRef, mediaFilePath } = require('../utils/chat-media.util');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MESSAGE_TYPES = ['text', 'image', 'audio', 'location', 'system'];
const MAX_CONTENT_LENGTH = 5000;
const MAX_METADATA_LENGTH = 4096;

/** Business error whose message is safe to show to the client. */
class MessageError extends Error {
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}

class ChatModel {
    constructor(knex) {
        this.knex = knex;
        this.tableName = 'chats';
    }

    /**
     * Create or retrieve existing chat between two users for a specific trip
     */
    async findOrCreate(user1Id, user2Id, tripId) {
        if (user1Id === user2Id) {
            throw new Error('Cannot create chat with self');
        }

        // ONE conversation per user pair — tripId is never part of the
        // lookup (it used to be, which spawned a duplicate chat per trip).
        // It's only stored as the latest trip context of the conversation.
        let existingChat = await this.knex(this.tableName)
            .whereRaw('LEAST(user1_id, user2_id) = LEAST(CAST(? AS uuid), CAST(? AS uuid))', [user1Id, user2Id])
            .andWhereRaw('GREATEST(user1_id, user2_id) = GREATEST(CAST(? AS uuid), CAST(? AS uuid))', [user1Id, user2Id])
            .first();

        if (!existingChat) {
            const [newChat] = await this.knex(this.tableName)
                .insert({
                    user1_id: user1Id,
                    user2_id: user2Id,
                    trip_id: tripId || null,
                })
                .returning('*');
            existingChat = newChat;
        } else if (tripId && existingChat.trip_id !== tripId) {
            await this.knex(this.tableName)
                .where({ id: existingChat.id })
                .update({ trip_id: tripId, updated_at: new Date() });
        }

        // Enrich with user data so controller can format with currentUserId
        const enriched = await this.knex(this.tableName)
            .select(
                'chats.*',
                'u1.first_name as u1_first_name', 'u1.last_name as u1_last_name', 'u1.avatar_url as u1_avatar',
                'u2.first_name as u2_first_name', 'u2.last_name as u2_last_name', 'u2.avatar_url as u2_avatar'
            )
            .leftJoin('users as u1', 'chats.user1_id', 'u1.id')
            .leftJoin('users as u2', 'chats.user2_id', 'u2.id')
            .where('chats.id', existingChat.id)
            .first();

        // _raw kept for the controller to call format()
        const result = this.format(enriched, null);
        result._raw = enriched;
        return result;
    }

    /**
     * Get user's chats with last message
     * @param {string} userId - User ID
     * @returns {Promise<Array>} List of chats
     */
    async getUserChats(userId) {
        // ── Step 1: Fetch all chats + user info + last message in a single query ──
        const chats = await this.knex(this.tableName)
            .select(
                'chats.*',
                'u1.first_name as u1_first_name', 'u1.last_name as u1_last_name', 'u1.avatar_url as u1_avatar',
                'u2.first_name as u2_first_name', 'u2.last_name as u2_last_name', 'u2.avatar_url as u2_avatar',
                // Last message fields via JOIN (no N+1)
                'lm.content as lm_content',
                'lm.created_at as lm_created_at',
                'lm.read_at as lm_read_at',
                'lm.sender_id as lm_sender_id',
                'lm.type as lm_type'
            )
            .leftJoin('users as u1', 'chats.user1_id', 'u1.id')
            .leftJoin('users as u2', 'chats.user2_id', 'u2.id')
            .leftJoin('messages as lm', 'chats.last_message_id', 'lm.id')
            .where('chats.user1_id', userId)
            .orWhere('chats.user2_id', userId)
            .orderBy('chats.updated_at', 'desc');

        if (chats.length === 0) return [];

        // ── Step 2: Fetch ALL unread counts in ONE query (GROUP BY) ──
        const chatIds = chats.map(c => c.id);
        const unreadRows = await this.knex('messages')
            .select('chat_id')
            .count('* as count')
            .whereIn('chat_id', chatIds)
            .whereNull('read_at')
            .whereNot('sender_id', userId)
            .groupBy('chat_id');

        const unreadMap = new Map(unreadRows.map(r => [r.chat_id, parseInt(r.count)]));

        // ── Step 3: Assemble the response ──
        return chats.map(chat => ({
            ...this.format(chat, userId),
            lastMessage: chat.last_message_id ? {
                content: chat.lm_content,
                createdAt: chat.lm_created_at,
                isRead: !!chat.lm_read_at,
                senderId: chat.lm_sender_id,
                type: chat.lm_type || 'text',
            } : null,
            unreadCount: unreadMap.get(chat.id) ?? 0,
        }));
    }


    /**
     * Get messages for a chat — paginated
     * @param {string} chatId - Chat ID
     * @param {Object} options - Pagination options
     * @returns {Promise<{messages, total, hasMore}>}
     */
    async getMessages(chatId, options = {}) {
        const { limit = 20, offset = 0 } = options;

        const [messages, [{ count }]] = await Promise.all([
            this.knex('messages')
                .where('chat_id', chatId)
                .orderBy('created_at', 'desc')
                .limit(limit)
                .offset(offset),
            this.knex('messages')
                .where('chat_id', chatId)
                .count('* as count')
        ]);

        return {
            messages: messages.reverse(), // oldest first for display
            total: parseInt(count),
            hasMore: offset + limit < parseInt(count),
            page: Math.floor(offset / limit) + 1,
        };
    }

    /**
     * Chat row if the user takes part in it, otherwise null.
     * Every read or write on a conversation must go through this check.
     */
    async findForParticipant(chatId, userId) {
        if (!UUID_REGEX.test(chatId || '') || !userId) return null;
        const chat = await this.knex(this.tableName).where({ id: chatId }).first();
        if (!chat || (chat.user1_id !== userId && chat.user2_id !== userId)) return null;
        return chat;
    }

    /**
     * Folder of a media file that was really posted in this chat, or null.
     * Being in one conversation must not open the files of the others.
     */
    async findMediaFolder(chatId, filename) {
        for (const folder of ['chats', 'audio']) {
            if (!mediaFilePath(folder, filename)) return null;
            // strpos: exact substring, no LIKE wildcards. Old rows hold absolute URLs.
            const needle = `/uploads/${folder}/${filename}`;
            const row = await this.knex('messages')
                .where({ chat_id: chatId })
                .whereIn('type', MEDIA_TYPES)
                .whereRaw("(strpos(content, ?) > 0 OR strpos(COALESCE(media_url, ''), ?) > 0)", [needle, needle])
                .first('id');
            if (row) return folder;
        }
        return null;
    }

    /** The other participant — always derived from the DB row, never from the client. */
    static otherParticipant(chat, userId) {
        return chat.user1_id === userId ? chat.user2_id : chat.user1_id;
    }

    /**
     * Media attached to a message → canonical private paths.
     * Throws MessageError for anything that is not a file uploaded to this server.
     */
    async _resolveMedia(type, content, mediaUrl) {
        const resolve = async (value) => {
            const ref = parseMediaRef(value);
            if (!ref) return null;
            const [, , folder, filename] = ref.split('/');
            return fs.promises.access(mediaFilePath(folder, filename)).then(() => ref, () => null);
        };

        if (!MEDIA_TYPES.includes(type)) {
            if (mediaUrl) throw new MessageError('INVALID_MEDIA', 'Media not allowed for this message type');
            return { content, mediaUrl: null };
        }

        // Clients send the uploaded URL either in `content` or in `mediaUrl`
        const mediaRef = mediaUrl ? await resolve(mediaUrl) : null;
        const contentRef = await resolve(content);
        const contentIsLink = /^\s*(https?:)?\/\//i.test(content || '');
        if ((mediaUrl && !mediaRef) || (!contentRef && (contentIsLink || !mediaRef))) {
            throw new MessageError('INVALID_MEDIA', 'Only media uploaded to this server can be sent');
        }
        return { content: contentRef || content, mediaUrl: mediaRef };
    }

    /**
     * Send a message with type support.
     * @throws {MessageError} CHAT_NOT_FOUND | INVALID_MESSAGE | INVALID_MEDIA
     */
    async sendMessage(chatId, senderId, content, type = 'text', mediaUrl = null, metadata = null) {
        const chat = await this.findForParticipant(chatId, senderId);
        if (!chat) throw new MessageError('CHAT_NOT_FOUND', 'Chat not found');

        if (!MESSAGE_TYPES.includes(type)) throw new MessageError('INVALID_MESSAGE', 'Unknown message type');
        if (typeof content !== 'string' || content.length > MAX_CONTENT_LENGTH) {
            throw new MessageError('INVALID_MESSAGE', 'Message too long');
        }
        const metadataJson = metadata && typeof metadata === 'object' ? JSON.stringify(metadata) : null;
        if (metadataJson && metadataJson.length > MAX_METADATA_LENGTH) {
            throw new MessageError('INVALID_MESSAGE', 'Message metadata too large');
        }
        ({ content, mediaUrl } = await this._resolveMedia(type, content, mediaUrl));

        const [message] = await this.knex('messages')
            .insert({
                chat_id: chatId,
                sender_id: senderId,
                content,
                type,
                media_url: mediaUrl,
                metadata: metadataJson,
            })
            .returning('*');

        // Denormalize last message for fast list rendering
        const preview = type === 'text' ? content
            : type === 'image' ? '📷 Photo'
            : type === 'audio' ? '🎤 Vocal'
            : type === 'location' ? '📍 Position'
            : `📎 ${type}`;
        await this.knex(this.tableName)
            .where('id', chatId)
            .update({
                last_message_id: message.id,
                last_message_content: preview,
                last_message_at: this.knex.fn.now(),
                updated_at: this.knex.fn.now()
            });

        // Parse metadata back for response
        if (message.metadata && typeof message.metadata === 'string') {
            try { message.metadata = JSON.parse(message.metadata); } catch (e) { /* ignore */ }
        }

        return message;
    }

    /**
     * Mark messages as read — returns updated message IDs for socket relay
     * @param {string} chatId - Chat ID
     * @param {string} userId - User reading the messages
     * @returns {Promise<string[]>} Updated message IDs
     */
    async markAsRead(chatId, userId) {
        const updated = await this.knex('messages')
            .where('chat_id', chatId)
            .whereNot('sender_id', userId)
            .whereNull('read_at')
            .update({ read_at: new Date() })
            .returning('id');
        return updated.map(r => r.id || r);
    }

    /**
     * Bulk mark messages as delivered when receiver reconnects
     * @param {string} userId - Receiver user ID
     * @returns {Promise<Array>} Messages newly marked delivered
     */
    async bulkMarkDelivered(userId) {
        // Find all undelivered messages in chats where this user is a participant
        const pending = await this.knex('messages')
            .join('chats', 'messages.chat_id', 'chats.id')
            .where(function () {
                this.where('chats.user1_id', userId).orWhere('chats.user2_id', userId);
            })
            .whereNot('messages.sender_id', userId)
            .whereNull('messages.delivered_at')
            .select('messages.id', 'messages.chat_id', 'messages.sender_id');

        if (pending.length === 0) return [];

        const ids = pending.map(m => m.id);
        await this.knex('messages').whereIn('id', ids).update({ delivered_at: new Date() });

        return pending;
    }

    /**
     * Update user presence status in DB
     * @param {string} userId - User ID
     * @param {boolean} online - Online status
     */
    async updatePresence(userId, online = true) {
        return this.knex('users')
            .where('id', userId)
            .update({
                last_seen_at: this.knex.fn.now(),
                is_online: online
            });
    }

    /**
     * Format chat object
     * @param {Object} chat - Raw chat object
     * @param {string} currentUserId - ID of the current user (to determine the "other" participant)
     * @returns {Object} Formatted chat
     */
    format(chat, currentUserId) {
        if (!chat) return null;

        let otherUser = {};
        if (currentUserId) {
            if (chat.user1_id === currentUserId) {
                otherUser = {
                    id: chat.user2_id,
                    firstName: chat.u2_first_name,
                    lastName: chat.u2_last_name,
                    fullName: `${chat.u2_first_name} ${chat.u2_last_name}`,
                    avatarUrl: chat.u2_avatar
                };
            } else {
                otherUser = {
                    id: chat.user1_id,
                    firstName: chat.u1_first_name,
                    lastName: chat.u1_last_name,
                    fullName: `${chat.u1_first_name} ${chat.u1_last_name}`,
                    avatarUrl: chat.u1_avatar
                };
            }
        }

        return {
            id: chat.id,
            participants: [chat.user1_id, chat.user2_id],
            otherUser,
            createdAt: chat.created_at,
            updatedAt: chat.updated_at
        };
    }
}

module.exports = ChatModel;
module.exports.MessageError = MessageError;
