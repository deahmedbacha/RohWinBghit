/**
 * Notifications Controller
 * Handles CRUD for user notifications and FCM push token registration.
 *
 * Routes (all authenticated):
 *   GET    /api/notifications            — paginated list + unread count
 *   GET    /api/notifications/unread     — badge count only
 *   PATCH  /api/notifications/read-all  — mark all as read
 *   PATCH  /api/notifications/:id/read  — mark one as read
 *   POST   /api/notifications/token     — register / refresh FCM device token
 */

const NotificationService = require('../services/notification.service');
const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');
const { getPagination } = require('../utils/pagination.util');

class NotificationsController {
    constructor({ db }) {
        this.db = db;

        // Bind methods so they can be used directly as Express handlers
        this.list          = this.list.bind(this);
        this.unreadCount   = this.unreadCount.bind(this);
        this.markRead      = this.markRead.bind(this);
        this.markAllRead   = this.markAllRead.bind(this);
        this.registerToken = this.registerToken.bind(this);
    }

    /**
     * GET /api/notifications
     * Returns paginated notifications + total unread count.
     */
    async list(req, res) {
        try {
            const { page, limit } = getPagination(req.query, { limit: 30, max: 50 });

            const result = await NotificationService.getForUser(
                this.db,
                req.user.userId,
                { page, limit }
            );

            ResponseUtil.success(res, result, 'Notifications retrieved');
        } catch (err) {
            logger.error('[NotificationsController] list error', { error: err.message, stack: err.stack });
            ResponseUtil.error(res, 'Failed to retrieve notifications');
        }
    }

    /**
     * GET /api/notifications/unread
     * Returns only the unread badge count — lightweight for polling.
     */
    async unreadCount(req, res) {
        try {
            const count = await NotificationService.getUnreadCount(this.db, req.user.userId);
            ResponseUtil.success(res, { count }, 'Unread count retrieved');
        } catch (err) {
            logger.error('[NotificationsController] unreadCount error', { error: err.message, stack: err.stack });
            ResponseUtil.error(res, 'Failed to get unread count');
        }
    }

    /**
     * PATCH /api/notifications/:id/read
     * Marks a single notification as read.
     * Only the owning user can mark their own notifications.
     */
    async markRead(req, res) {
        try {
            const { id } = req.params;
            if (!id) return ResponseUtil.badRequest(res, 'Notification ID is required');

            const notification = await NotificationService.markAsRead(this.db, id, req.user.userId);
            if (!notification) {
                return ResponseUtil.notFound(res, 'Notification not found');
            }

            ResponseUtil.success(res, notification, 'Notification marked as read');
        } catch (err) {
            logger.error('[NotificationsController] markRead error', { error: err.message, stack: err.stack });
            ResponseUtil.error(res, 'Failed to mark notification as read');
        }
    }

    /**
     * PATCH /api/notifications/read-all
     * Marks ALL unread notifications for the user as read.
     */
    async markAllRead(req, res) {
        try {
            const count = await NotificationService.markAllAsRead(this.db, req.user.userId);
            ResponseUtil.success(res, { markedCount: count }, 'All notifications marked as read');
        } catch (err) {
            logger.error('[NotificationsController] markAllRead error', { error: err.message, stack: err.stack });
            ResponseUtil.error(res, 'Failed to mark notifications as read');
        }
    }

    /**
     * POST /api/notifications/token
     * Registers or refreshes the user's FCM push token.
     * Called by mobile app after login and whenever Expo issues a new token.
     *
     * Body: { token: string, platform: 'ios' | 'android' }
     */
    async registerToken(req, res) {
        try {
            const { token, platform } = req.body;

            if (!token || typeof token !== 'string') {
                return ResponseUtil.badRequest(res, 'A valid push token string is required');
            }

            const allowedPlatforms = ['ios', 'android'];
            const sanitizedPlatform = allowedPlatforms.includes(platform) ? platform : null;

            // One phone = one account: whoever used it before must stop receiving
            // notifications there
            await this.db('users')
                .where({ fcm_token: token.trim() })
                .whereNot({ id: req.user.userId })
                .update({ fcm_token: null, fcm_token_updated_at: null });

            await this.db('users')
                .where({ id: req.user.userId })
                .update({
                    fcm_token: token.trim(),
                    push_platform: sanitizedPlatform,
                    fcm_token_updated_at: new Date(),
                    updated_at: new Date(),
                });

            ResponseUtil.success(res, null, 'Push token registered successfully');
        } catch (err) {
            logger.error('[NotificationsController] registerToken error', { error: err.message, stack: err.stack });
            ResponseUtil.error(res, 'Failed to register push token');
        }
    }

    /**
     * DELETE /api/notifications/token
     * Called by the mobile app at logout.
     */
    async unregisterToken(req, res) {
        try {
            await this.db('users')
                .where({ id: req.user.userId })
                .update({ fcm_token: null, fcm_token_updated_at: null, updated_at: new Date() });

            ResponseUtil.success(res, null, 'Push token removed');
        } catch (err) {
            logger.error('[NotificationsController] unregisterToken error', { error: err.message, stack: err.stack });
            ResponseUtil.error(res, 'Failed to remove push token');
        }
    }
}

module.exports = NotificationsController;
