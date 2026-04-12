/**
 * Notifications Store (Zustand)
 * Central state for in-app notifications: list, unread badge, read/unread actions.
 *
 * Usage:
 *   const { notifications, unreadCount, fetchNotifications } = useNotificationsStore();
 */

import { create } from 'zustand';
import { NotificationsService, AppNotification } from '../services/notifications.service';

interface NotificationsState {
    notifications: AppNotification[];
    unreadCount: number;
    isLoading: boolean;
    hasMore: boolean;
    currentPage: number;

    // ── Actions ──────────────────────────────────────────────────────────
    /** Load the first page (or reload from scratch). */
    fetchNotifications: () => Promise<void>;
    /** Load the next page (infinite scroll). */
    fetchNextPage: () => Promise<void>;
    /** Mark a single notification as read in the backend + sync local state. */
    markAsRead: (id: string) => Promise<void>;
    /** Mark all notifications as read in the backend + sync local state. */
    markAllAsRead: () => Promise<void>;
    /** Poll the lightweight unread count endpoint and sync the OS badge. */
    refreshUnreadCount: () => Promise<void>;
    /** Add a notification received in foreground via the Expo listener. */
    prependNotification: (notification: AppNotification) => void;
    /** Reset the store (call on logout). */
    reset: () => void;
}

const INITIAL_STATE = {
    notifications: [] as AppNotification[],
    unreadCount: 0,
    isLoading: false,
    hasMore: true,
    currentPage: 1,
};

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
    ...INITIAL_STATE,

    fetchNotifications: async () => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
            const data = await NotificationsService.getNotifications(1);
            set({
                notifications: data.notifications,
                unreadCount: data.unreadCount,
                currentPage: 1,
                hasMore: data.notifications.length === 30,
                isLoading: false,
            });
            await NotificationsService.syncBadge(data.unreadCount);
        } catch (err) {
            console.error('[NotificationsStore] fetchNotifications error:', err);
            set({ isLoading: false });
        }
    },

    fetchNextPage: async () => {
        const { isLoading, hasMore, currentPage, notifications } = get();
        if (isLoading || !hasMore) return;
        set({ isLoading: true });
        try {
            const nextPage = currentPage + 1;
            const data = await NotificationsService.getNotifications(nextPage);
            set({
                notifications: [...notifications, ...data.notifications],
                currentPage: nextPage,
                hasMore: data.notifications.length === 30,
                isLoading: false,
            });
        } catch (err) {
            console.error('[NotificationsStore] fetchNextPage error:', err);
            set({ isLoading: false });
        }
    },

    markAsRead: async (id: string) => {
        // Optimistic update — no loading state needed
        set(state => ({
            notifications: state.notifications.map(n =>
                n.id === id ? { ...n, isRead: true } : n
            ),
            unreadCount: Math.max(0, state.unreadCount - 1),
        }));
        try {
            await NotificationsService.markAsRead(id);
            await NotificationsService.syncBadge(Math.max(0, get().unreadCount));
        } catch (err) {
            console.error('[NotificationsStore] markAsRead error:', err);
            // Rollback optimistic update on failure
            set(state => ({
                notifications: state.notifications.map(n =>
                    n.id === id ? { ...n, isRead: false } : n
                ),
                unreadCount: state.unreadCount + 1,
            }));
        }
    },

    markAllAsRead: async () => {
        // Optimistic update
        set(state => ({
            notifications: state.notifications.map(n => ({ ...n, isRead: true })),
            unreadCount: 0,
        }));
        try {
            await NotificationsService.markAllAsRead();
            await NotificationsService.clearBadge();
        } catch (err) {
            console.error('[NotificationsStore] markAllAsRead error:', err);
        }
    },

    refreshUnreadCount: async () => {
        try {
            const count = await NotificationsService.getUnreadCount();
            set({ unreadCount: count });
            await NotificationsService.syncBadge(count);
        } catch {
            // Non-fatal — badge will resync on next fetchNotifications
        }
    },

    prependNotification: (notification: AppNotification) => {
        set(state => ({
            notifications: [notification, ...state.notifications],
            unreadCount: state.unreadCount + 1,
        }));
    },

    reset: () => set({ ...INITIAL_STATE }),
}));
