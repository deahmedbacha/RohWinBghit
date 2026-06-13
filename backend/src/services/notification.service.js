/**
 * Notification Service
 * Creates and manages in-app notifications for users.
 * Also dispatches Firebase Cloud Messaging (FCM) push notifications.
 *
 * Usage:
 *   const notify = require('./services/notification.service');
 *   // Preferred: unified dispatch (in-app + push)
 *   await notify.dispatch(db, { userId, type, title, message, ... });
 *   // Backward-compatible: in-app only
 *   await notify.create(db, { userId, type, title, message, ... });
 */

let admin;

/**
 * Lazily initialise Firebase Admin SDK.
 * Skipped gracefully if FIREBASE_SERVICE_ACCOUNT_JSON is not set
 * (e.g. dev without Firebase config).
 */
function getFirebaseAdmin() {
    if (admin) return admin;

    try {
        admin = require('firebase-admin');
        if (!admin.apps.length) {
            const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || 'null');
            if (!serviceAccount) {
                console.warn('[NotificationService] FIREBASE_SERVICE_ACCOUNT_JSON not set — push disabled');
                admin = null;
                return null;
            }
            if (serviceAccount.private_key) {
                serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
            }
            admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
            console.log('[NotificationService] Firebase Admin SDK initialised ✅');
        }
        return admin;
    } catch (err) {
        console.error('[NotificationService] Failed to initialise Firebase Admin:', err.message);
        admin = null;
        return null;
    }
}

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
    chat_message: {
        icon: 'chat_bubble',
        color: 'blue',
    },
    welcome: {
        icon: 'waving_hand',
        color: 'green',
    },
    system: {
        icon: 'info',
        color: 'blue',
    },
    document_approved: {
        icon: 'verified',
        color: 'green',
    },
    document_rejected: {
        icon: 'error',
        color: 'red',
    },
    trip_request_new: {
        icon: 'person_add',
        color: 'orange',
    },
    trip_request_proposed: {
        icon: 'directions_car',
        color: 'blue',
    },
    trip_request_confirmed: {
        icon: 'check_circle',
        color: 'green',
    },
    trip_request_rejected: {
        icon: 'cancel',
        color: 'red',
    },
    transport_booking_confirmed: {
        icon: 'confirmation_number',
        color: 'green',
    },
    transport_booking_cancelled: {
        icon: 'cancel',
        color: 'red',
    },
};

/** FCM Android priority by notification type */
const PUSH_PRIORITY = {
    booking_new:       'high',
    booking_confirmed: 'high',
    booking_cancelled: 'high',
    trip_cancelled:    'high',
    chat_message:      'high',
    trip_reminder:     'normal',
    payment_received:  'normal',
    review_received:   'normal',
    welcome:           'normal',
    system:            'normal',
    trip_request_new:  'normal',
    trip_request_proposed: 'high',
    trip_request_confirmed: 'high',
    transport_booking_confirmed: 'high',
    transport_booking_cancelled: 'high',
};

class NotificationService {
    // ─────────────────────────────────────────────────────────────────────
    // Core DB operations (unchanged, backward-compatible)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * Create an in-app notification in the database.
     * Does NOT send a push. Use dispatch() for push+in-app.
     *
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
     * @param {string} [opts.channel] - in_app | push | all (default: in_app)
     */
    static async create(db, { userId, type = 'system', title, message, data = {}, actionUrl = null, icon, color, channel = 'in_app' }) {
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
                channel,
                is_read: false,
                created_at: new Date(),
            })
            .returning('*');

        return notification;
    }

    /**
     * Create notifications for multiple users (in-app only, no push).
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
                channel: n.channel || 'in_app',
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

    // ─────────────────────────────────────────────────────────────────────
    // Push notification dispatch
    // ─────────────────────────────────────────────────────────────────────

    /**
     * Unified dispatcher — creates the notification in DB (in-app),
     * then sends a FCM push if the user has a registered token.
     *
     * This is the preferred entry point for ALL new notification calls.
     * Existing calls to create() remain working unchanged.
     *
     * @param {Object} db - knex instance
     * @param {Object} opts - same as create(), plus optional channel override
     * @returns {Object|null} formatted notification or null if disabled
     */
    static async dispatch(db, opts) {
        const channel = opts.channel ?? 'all';

        // 1. Always persist in-app notification first
        const notification = await NotificationService.create(db, { ...opts, channel });
        if (!notification) return null; // notifications_enabled === false

        // 2. Attempt push delivery if channel allows it
        if (channel === 'push' || channel === 'all') {
            const user = await db('users')
                .where({ id: opts.userId })
                .first('fcm_token', 'push_platform', 'id');

            if (user?.fcm_token) {
                try {
                    await NotificationService.sendPush(user.fcm_token, {
                        title: notification.title,
                        body: notification.message,
                        type: notification.type,
                        notificationId: String(notification.id),
                        actionUrl: notification.action_url || '',
                        data: opts.data || {},
                        platform: user.push_platform,
                    });

                    await db('notifications')
                        .where({ id: notification.id })
                        .update({ push_sent: true, push_sent_at: new Date() });

                } catch (err) {
                    console.error('[NotificationService] FCM push failed:', err.message);

                    // Clean up stale/invalid tokens automatically
                    const staleErrorCodes = [
                        'messaging/registration-token-not-registered',
                        'messaging/invalid-registration-token',
                    ];
                    if (staleErrorCodes.includes(err.code)) {
                        await db('users')
                            .where({ id: user.id })
                            .update({ fcm_token: null, fcm_token_updated_at: null, updated_at: new Date() });
                        console.warn(`[NotificationService] Stale FCM token removed for user ${user.id}`);
                    }

                    await db('notifications')
                        .where({ id: notification.id })
                        .update({ push_error: err.message });
                }
            }
        }

        return NotificationService.format(notification);
    }

    /**
     * Dispatch to multiple users in parallel (bulk push).
     * Creates in-app notifications in a single insert, then sends push per user.
     *
     * @param {Object} db
     * @param {Array}  notifications - array of dispatch opts (same as dispatch())
     */
    static async dispatchBulk(db, notifications) {
        return Promise.all(notifications.map(n => NotificationService.dispatch(db, n)));
    }

    /**
     * Send an FCM push notification via Firebase Admin SDK.
     *
     * @param {string} fcmToken - the device's push token
     * @param {Object} payload
     * @param {string} payload.title
     * @param {string} payload.body
     * @param {string} payload.type - notification type key
     * @param {string} payload.notificationId
     * @param {string} payload.actionUrl
     * @param {Object} payload.data - extra key/value pairs
     * @param {string} payload.platform - 'ios' | 'android' | null
     */
    static async sendPush(fcmToken, { title, body, type, notificationId, actionUrl, data = {}, platform }) {
        const firebase = getFirebaseAdmin();
        if (!firebase) return; // Firebase not configured — skip silently

        const priority = PUSH_PRIORITY[type] || 'normal';

        // FCM requires all data values to be strings
        const dataPayload = {
            notificationId: String(notificationId),
            type: String(type),
            actionUrl: String(actionUrl || ''),
            ...Object.fromEntries(
                Object.entries(data).map(([k, v]) => [k, String(v)])
            ),
        };

        const message = {
            token: fcmToken,
            notification: { title, body },
            data: dataPayload,
            android: {
                priority: priority === 'high' ? 'high' : 'normal',
                ttl: 4 * 7 * 24 * 60 * 60 * 1000, // 4 weeks in ms
                notification: {
                    sound: 'default',
                    channelId: 'rohwinbghit_main',
                    clickAction: 'FLUTTER_NOTIFICATION_CLICK', // handled by Expo
                },
            },
            apns: {
                headers: {
                    'apns-priority': priority === 'high' ? '10' : '5',
                    'apns-expiration': String(Math.floor(Date.now() / 1000) + 4 * 7 * 24 * 60 * 60),
                },
                payload: {
                    aps: {
                        sound: 'default',
                        badge: 1,
                        'content-available': 1,
                        'mutable-content': 1,
                    },
                },
            },
        };

        return firebase.messaging().send(message);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Formatting
    // ─────────────────────────────────────────────────────────────────────

    /**
     * Format a notification DB row to camelCase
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
            channel: n.channel || 'in_app',
            isRead: n.is_read,
            readAt: n.read_at,
            pushSent: n.push_sent || false,
            pushSentAt: n.push_sent_at || null,
            createdAt: n.created_at,
        };
    }
}

module.exports = NotificationService;
