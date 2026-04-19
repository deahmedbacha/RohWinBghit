/**
 * NotificationsService
 * Handles Expo push token registration, FCM/APNs permission flow,
 * and all API calls related to in-app notifications.
 *
 * Usage (after login):
 *   await NotificationsService.registerForPushNotifications();
 *
 * Usage (in screens):
 *   const data = await NotificationsService.getNotifications();
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import http from './http';

// ─── Foreground notification handler ─────────────────────────────────────────
// Must be set before any notification is received.
// Shows alert + plays sound + updates badge even when the app is in foreground.
Notifications.setNotificationHandler({
    handleNotification: async (): Promise<Notifications.NotificationBehavior> => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge:  true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

// ─── Types ────────────────────────────────────────────────────────────────────
export interface AppNotification {
    id: string;
    type: string;
    title: string;
    message: string;
    icon: string;
    color: string;
    data: Record<string, any>;
    actionUrl: string | null;
    channel: string;
    isRead: boolean;
    readAt: string | null;
    pushSent: boolean;
    createdAt: string;
}

export interface NotificationsPage {
    notifications: AppNotification[];
    unreadCount: number;
}

// ─── Service ──────────────────────────────────────────────────────────────────
export class NotificationsService {

    /**
     * Request permission and register the Expo/FCM/APNs push token
     * with the backend. Call this immediately after a successful login.
     *
     * On iOS the system permission dialog appears only ONCE — if the user
     * dismisses it without granting, they must go to Settings manually.
     * We handle this gracefully: null is returned and in-app notifications
     * continue to work normally.
     */
    static async registerForPushNotifications(): Promise<string | null> {
        // Push is not available on simulators / emulators
        if (!Device.isDevice) {
            console.info('[Notifications] Skipping push registration on simulator');
            return null;
        }

        // ── Android: create the notification channel first ────────────────
        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('rohwinbghit_main', {
                name: 'RohWinBghit',
                description: 'Reservations, voyages et paiements',
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#4F46E5',
                enableLights: true,
                enableVibrate: true,
                showBadge: true,
            });
        }

        // ── Check / request permission ────────────────────────────────────
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync({
                ios: {
                    allowAlert: true,
                    allowBadge: true,
                    allowSound: true,
                    allowProvisional: false,
                },
            });
            finalStatus = status;
        }

        if (finalStatus !== 'granted') {
            console.warn('[Notifications] Permission denied — push disabled for this device');
            return null;
        }

        // ── Obtain the Expo/FCM/APNs push token ───────────────────────────
        try {
            // We need the raw FCM/APNs token because the backend sends directly via Firebase Admin SDK
            const tokenData = await Notifications.getDevicePushTokenAsync();

            const platform = Platform.OS as 'ios' | 'android';
            await NotificationsService.registerTokenWithBackend(tokenData.data, platform);
            return tokenData.data;
        } catch (err) {
            console.warn('[Notifications] Push token unavailable (Firebase not configured):', (err as any)?.message || err);
            return null;
        }
    }

    /**
     * Send the push token to the backend so the server can target this device.
     * Called automatically by registerForPushNotifications().
     */
    static async registerTokenWithBackend(
        token: string,
        platform: 'ios' | 'android'
    ): Promise<void> {
        try {
            await http.post('/notifications/token', { token, platform });
            console.info('[Notifications] Push token registered with backend ✅');
        } catch (err) {
            // Non-fatal — the app is still usable; in-app notifications still work
            console.warn('[Notifications] Could not register push token with backend:', err);
        }
    }

    /**
     * Fetch the paginated notification list for the current user.
     */
    static async getNotifications(page = 1, limit = 30): Promise<NotificationsPage> {
        const response = await http.get<{ data: NotificationsPage }>(
            '/notifications',
            { params: { page, limit } }
        );
        return response.data?.data ?? { notifications: [], unreadCount: 0 };
    }

    /**
     * Fetch only the unread badge count (lightweight — safe to poll frequently).
     */
    static async getUnreadCount(): Promise<number> {
        const response = await http.get<{ data: { count: number } }>(
            '/notifications/unread'
        );
        return response.data?.data?.count ?? 0;
    }

    /**
     * Mark a single notification as read.
     */
    static async markAsRead(id: string): Promise<void> {
        await http.patch(`/notifications/${id}/read`);
    }

    /**
     * Mark all notifications as read.
     */
    static async markAllAsRead(): Promise<void> {
        await http.patch('/notifications/read-all');
    }

    /**
     * Sync the iOS app icon badge with the backend unread count.
     * Safe to call on Android (no-op there).
     */
    static async syncBadge(count: number): Promise<void> {
        try {
            await Notifications.setBadgeCountAsync(Math.max(0, count));
        } catch {
            // Not critical
        }
    }

    /**
     * Clear the app badge (call when user opens the notifications screen).
     */
    static async clearBadge(): Promise<void> {
        await NotificationsService.syncBadge(0);
    }
}
