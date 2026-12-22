/**
 * useNotificationListeners
 * Global hook that wires up Expo notification event listeners.
 *
 * - Foreground: prepend to the store list + refresh badge
 * - Background / killed state tap: navigate to the relevant screen
 *
 * Mount this hook ONCE in AppNavigator so listeners are
 * registered for the lifetime of the authenticated session.
 */

import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import type { NavigationContainerRef } from '@react-navigation/native';
import { useNotificationsStore } from '../store/notificationsStore';
import { useAuthStore } from '../store/authStore';
import type { AppNotification } from '../services/notifications.service';

// ── Navigation mapping ────────────────────────────────────────────────────────
type Route = { screen: string; params?: Record<string, any> };
type Role = 'passenger' | 'driver' | 'admin';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Maps a notification type + actionUrl to a screen of the user's own navigator.
 * A push payload is untrusted input: unknown types are ignored and only a UUID
 * is ever passed on as an id. Extend this as new types are added.
 */
export function resolveRoute(type: string, actionUrl: string | null, role: Role | undefined): Route | null {
    if (!role) return null;
    const isDriver = role === 'driver';

    const lastSegment = typeof actionUrl === 'string' ? actionUrl.split('/').filter(Boolean).pop() : undefined;
    const id = lastSegment && UUID.test(lastSegment) ? lastSegment : null;

    const home: Route = { screen: isDriver ? 'DriverMainTabs' : 'MyBookings' };
    const profile: Route = isDriver
        ? { screen: 'DriverMainTabs', params: { screen: 'DriverProfile' } }
        : { screen: 'MainTabs', params: { screen: 'Profile' } };
    const notifications: Route = { screen: 'Notifications' };

    switch (type) {
        case 'booking_new':
        case 'booking_confirmed':
        case 'booking_cancelled':
        case 'trip_cancelled':
            return home;
        case 'trip_reminder':
            if (!id) return home;
            return { screen: isDriver ? 'TripManage' : 'TripDetails', params: { tripId: id } };
        case 'payment_received':
            return isDriver ? { screen: 'DriverEarnings' } : notifications;
        case 'chat_message':
            return id ? { screen: 'ChatDetail', params: { chatId: id } } : notifications;
        case 'review_received':
        case 'welcome':
            return profile;
        case 'system':
            return notifications;
        default:
            return null;
    }
}

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useNotificationListeners(
    navigationRef: React.RefObject<NavigationContainerRef<any>>
) {
    const { prependNotification, refreshUnreadCount } = useNotificationsStore();

    useEffect(() => {
        // 1️⃣  Notification received while app is in FOREGROUND
        const foregroundSub = Notifications.addNotificationReceivedListener(
            (notification) => {
                if (!useAuthStore.getState().isAuthenticated) return;
                const content = notification.request.content;
                // Build a partial AppNotification from the push payload
                const incoming: AppNotification = {
                    id: notification.request.identifier,
                    type: (content.data?.type as string) ?? 'system',
                    title: content.title ?? '',
                    message: content.body ?? '',
                    icon: 'info',
                    color: 'blue',
                    data: (content.data as Record<string, any>) ?? {},
                    actionUrl: (content.data?.actionUrl as string) ?? null,
                    channel: 'push',
                    isRead: false,
                    readAt: null,
                    pushSent: true,
                    createdAt: new Date().toISOString(),
                };
                prependNotification(incoming);
            }
        );

        // 2️⃣  User tapped a notification (background or killed state)
        const responseSub = Notifications.addNotificationResponseReceivedListener(
            (response) => {
                // Screens of a session: nothing to open when logged out or locked
                const { isAuthenticated, user } = useAuthStore.getState();
                if (!isAuthenticated) return;

                const content = response.notification.request.content;
                const type = (content.data?.type as string) ?? 'system';
                const actionUrl = (content.data?.actionUrl as string) ?? null;

                const route = resolveRoute(type, actionUrl, user?.role);
                if (route && navigationRef.current?.isReady()) {
                    if (route.params) {
                        (navigationRef.current as any).navigate(route.screen, route.params);
                    } else {
                        (navigationRef.current as any).navigate(route.screen);
                    }
                    // Refresh the count after navigation so the badge is accurate
                    refreshUnreadCount();
                }
            }
        );

        return () => {
            foregroundSub.remove();
            responseSub.remove();
        };
    }, [prependNotification, refreshUnreadCount, navigationRef]);
}
