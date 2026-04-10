/**
 * Notification Service
 * Creates and manages in-app notifications for users.
 *
 * Usage:
 *   const notify = require('./services/notification.service');
 *   await notify.create(db, { userId, type, title, message, ... });
 */

const NOTIFICATION_TEMPLATES = {
    booking_new: {
        icon: 'confirmation_number',
        color: 'green',
    },
    booking_confirmed: {
        icon: 'check_circle',
        color: 'green',
    },
    booking_cancelled: {
        icon: 'cancel',
        color: 'red',
    },
    trip_cancelled: {
        icon: 'directions_car',
        color: 'red',
    },
    trip_reminder: {
        icon: 'alarm',
        color: 'orange',
    },
    payment_received: {
        icon: 'account_balance_wallet',
        color: 'green',
    },
    review_received: {
        icon: 'star',
        color: 'amber',
    },
    welcome: {
        icon: 'waving_hand',
        color: 'green',
    },
    system: {
        icon: 'info',
        color: 'blue',
    },
};

class NotificationService {
    /**
     * Create a notification
     * @param {Object} db - knex instance
     * @param {Object} opts
     * @param {string} opts.userId - target user
     * @param {string} opts.type - notification type key
     * @param {string} opts.title - notification title
     * @param {string} opts.message - notification body
     * @param {Object} [opts.data] - extra JSON payload
     * @param {string} [opts.actionUrl] - deep link path
     * @param {string} [opts.icon] - override icon
     * @param {string} [opts.color] - override color
     */
    static async create(db, { userId, type = 'system', title, message, data = {}, actionUrl = null, icon, color }) {
        const template = NOTIFICATION_TEMPLATES[type] || NOTIFICATION_TEMPLATES.system;

        const recipient = await db('users')
            .where({ id: userId })
            .first('notifications_enabled');
        if (recipient && recipient.notifications_enabled === false) {
            return null;
        }

        const [notification] = await db('notifications')
            .insert({
                user_id: userId,
                type,
                title,
                message,
                icon: icon || template.icon,
                color: color || template.color,
                data: JSON.stringify(data),
                action_url: actionUrl,
                is_read: false,
                created_at: new Date(),
            })
            .returning('*');

        return notification;
    }

    /**
     * Create notifications for multiple users
     */
    static async createBulk(db, notifications) {
        const inserts = notifications.map(n => {
            const template = NOTIFICATION_TEMPLATES[n.type] || NOTIFICATION_TEMPLATES.system;
            return {
                user_id: n.userId,
                type: n.type || 'system',
                title: n.title,
                message: n.message,
                icon: n.icon || template.icon,
                color: n.color || template.color,
                data: JSON.stringify(n.data || {}),
                action_url: n.actionUrl || null,
                is_read: false,
                created_at: new Date(),
            };
        });

        return await db('notifications').insert(inserts).returning('*');
    }

    /**
     * Get notifications for a user
     */
    static async getForUser(db, userId, { page = 1, limit = 30 } = {}) {
        const notifications = await db('notifications')
            .where({ user_id: userId })
            .orderBy('created_at', 'desc')
            .limit(limit)
            .offset((page - 1) * limit);

        const unreadCount = await db('notifications')
            .where({ user_id: userId, is_read: false })
            .count('* as count')
            .first();

        return {
            notifications: notifications.map(n => NotificationService.format(n)),
            unreadCount: parseInt(unreadCount?.count || 0),
        };
    }

    /**
     * Get unread count
     */
    static async getUnreadCount(db, userId) {
        const result = await db('notifications')
            .where({ user_id: userId, is_read: false })
            .count('* as count')
            .first();
        return parseInt(result?.count || 0);
    }

    /**
     * Mark one notification as read
     */
    static async markAsRead(db, notificationId, userId) {
        const [updated] = await db('notifications')
            .where({ id: notificationId, user_id: userId })
            .update({ is_read: true, read_at: new Date() })
            .returning('*');
        return updated ? NotificationService.format(updated) : null;
    }

    /**
     * Mark all notifications as read for a user
     */
    static async markAllAsRead(db, userId) {
        const count = await db('notifications')
            .where({ user_id: userId, is_read: false })
            .update({ is_read: true, read_at: new Date() });
        return count;
    }

    /**
     * Format a notification row to camelCase
     */
    static format(n) {
        return {
            id: n.id,
            userId: n.user_id,
            type: n.type,
            title: n.title,
            message: n.message,
            icon: n.icon,
            color: n.color,
            data: typeof n.data === 'string' ? JSON.parse(n.data) : (n.data || {}),
            actionUrl: n.action_url,
            isRead: n.is_read,
            readAt: n.read_at,
            createdAt: n.created_at,
        };
    }
}

module.exports = NotificationService;
