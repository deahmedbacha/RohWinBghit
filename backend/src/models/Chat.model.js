/**
 * Chat Model
 * Represents chat conversations between users
 */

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

        // Build query - tripId optional
        let query = this.knex(this.tableName)
            .whereRaw('LEAST(user1_id, user2_id) = LEAST(CAST(? AS uuid), CAST(? AS uuid))', [user1Id, user2Id])
            .andWhereRaw('GREATEST(user1_id, user2_id) = GREATEST(CAST(? AS uuid), CAST(? AS uuid))', [user1Id, user2Id]);

        if (tripId) {
            query = query.andWhere('trip_id', tripId);
        }

        let existingChat = await query.first();

        if (!existingChat) {
            const [newChat] = await this.knex(this.tableName)
                .insert({
                    user1_id: user1Id,
                    user2_id: user2Id,
                    trip_id: tripId || null,
                })
                .returning('*');
            existingChat = newChat;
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
        const chats = await this.knex(this.tableName)
            .select(
                'chats.*',
                'u1.first_name as u1_first_name', 'u1.last_name as u1_last_name', 'u1.avatar_url as u1_avatar',
                'u2.first_name as u2_first_name', 'u2.last_name as u2_last_name', 'u2.avatar_url as u2_avatar'
            )
            .leftJoin('users as u1', 'chats.user1_id', 'u1.id')
            .leftJoin('users as u2', 'chats.user2_id', 'u2.id')
            .where('user1_id', userId)
            .orWhere('user2_id', userId)
            .orderBy('updated_at', 'desc');

        // Fetch last message for each chat using the optimized pointers
        const chatsWithLastMessage = await Promise.all(chats.map(async (chat) => {
            let lastMessage = null;
            if (chat.last_message_id) {
                lastMessage = await this.knex('messages').where('id', chat.last_message_id).first();
            }

            const unreadCount = await this.knex('messages')
                .where('chat_id', chat.id)
                .where('read_at', null)
                .whereNot('sender_id', userId)
                .count('* as count')
                .first();

            return {
                ...this.format(chat, userId),
                lastMessage: lastMessage ? {
                    content: lastMessage.content,
                    createdAt: lastMessage.created_at,
                    isRead: !!lastMessage.read_at,
                    senderId: lastMessage.sender_id
                } : null,
                unreadCount: parseInt(unreadCount.count)
            };
        }));

        return chatsWithLastMessage;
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
     * Send a message with type support
     */
    async sendMessage(chatId, senderId, content, type = 'text', mediaUrl = null, metadata = null) {
        const [message] = await this.knex('messages')
            .insert({
                chat_id: chatId,
                sender_id: senderId,
                content,
                type,
                media_url: mediaUrl,
                metadata: metadata ? JSON.stringify(metadata) : null,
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
            try { message.metadata = JSON.parse(message.metadata); } catch {}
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
