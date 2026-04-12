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
import type { AppNotification } from '../services/notifications.service';

// ── Navigation mapping ────────────────────────────────────────────────────────
// Maps a notification type + actionUrl to a screen + params.
// Extend this as new types are added.
function resolveRoute(
    type: string,
    actionUrl: string | null
): { screen: string; params?: Record<string, any> } | null {
    const id = actionUrl ? actionUrl.split('/').filter(Boolean).pop() : null;

    const routes: Record<string, () => { screen: string; params?: Record<string, any> }> = {
        booking_new:       () => ({ screen: 'MyBookings' }),
        booking_confirmed: () => ({ screen: 'MyBookings' }),
        booking_cancelled: () => ({ screen: 'MyBookings' }),
        trip_cancelled:    () => ({ screen: 'MyBookings' }),
        trip_reminder:     () => id ? { screen: 'TripDetails', params: { tripId: id } } : { screen: 'Trips' },
        payment_received:  () => ({ screen: 'DriverEarnings' }),
        review_received:   () => ({ screen: 'Profile' }),
        chat_message:      () => id ? { screen: 'ChatDetail', params: { chatId: id } } : { screen: 'Messages' },
        welcome:           () => ({ screen: 'Profile' }),
        system:            () => ({ screen: 'NotificationsScreen' }),
    };

    return routes[type]?.() ?? null;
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
                const content = response.notification.request.content;
                const type = (content.data?.type as string) ?? 'system';
                const actionUrl = (content.data?.actionUrl as string) ?? null;

                const route = resolveRoute(type, actionUrl);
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
