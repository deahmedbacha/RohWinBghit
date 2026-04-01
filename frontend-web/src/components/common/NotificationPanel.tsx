import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { userApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface NotificationItem {
    id: string;
    type: string;
    title: string;
    message: string;
    icon: string;
    color: string;
    data: Record<string, any>;
    actionUrl: string | null;
    isRead: boolean;
    createdAt: string;
}

const COLOR_MAP: Record<string, { bg: string; text: string; darkBg: string }> = {
    green: { bg: 'bg-emerald-50', text: 'text-emerald-600', darkBg: 'dark:bg-emerald-500/15' },
    red: { bg: 'bg-red-50', text: 'text-red-500', darkBg: 'dark:bg-red-500/15' },
    orange: { bg: 'bg-amber-50', text: 'text-amber-600', darkBg: 'dark:bg-amber-500/15' },
    amber: { bg: 'bg-amber-50', text: 'text-amber-500', darkBg: 'dark:bg-amber-500/15' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-500', darkBg: 'dark:bg-blue-500/15' },
};

function timeAgo(dateStr: string): string {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    if (diffHrs < 24) return `Il y a ${diffHrs}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

const NotificationPanel: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const panelRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { accessToken } = useAuthStore();

    const fetchNotifications = useCallback(async () => {
        if (!accessToken) return;
        try {
            setLoading(true);
            const response = await userApi.getNotifications({ limit: 30 });
            const result = response.data?.data;
            if (result) {
                setNotifications(result.notifications || []);
                setUnreadCount(result.unreadCount || 0);
            }
        } catch (err) {
            console.error('Failed to fetch notifications:', err);
        } finally {
            setLoading(false);
        }
    }, [accessToken]);

    // Fetch on mount + poll every 30s
    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 30000);
        return () => clearInterval(interval);
    }, [fetchNotifications]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleToggle = () => {
        if (!isOpen) {
            fetchNotifications(); // refresh on open
        }
        setIsOpen(!isOpen);
    };

    const handleMarkAsRead = async (id: string) => {
        try {
            await userApi.markNotificationAsRead(id);
            setNotifications(prev =>
                prev.map(n => n.id === id ? { ...n, isRead: true } : n)
            );
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (err) {
            console.error('Failed to mark notification as read:', err);
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await userApi.markAllNotificationsAsRead();
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
            setUnreadCount(0);
        } catch (err) {
            console.error('Failed to mark all as read:', err);
        }
    };

    const handleNotificationClick = (notification: NotificationItem) => {
        if (!notification.isRead) {
            handleMarkAsRead(notification.id);
        }
        if (notification.actionUrl) {
            navigate(notification.actionUrl);
            setIsOpen(false);
        }
    };

    const getColorClasses = (color: string) => {
        return COLOR_MAP[color] || COLOR_MAP.green;
    };

    return (
        <div className="relative" ref={panelRef}>
            {/* Bell Button */}
            <button
                onClick={handleToggle}
                className="p-2 text-slate-400 hover:text-brand-green hover:bg-green-50 dark:hover:bg-brand-green/10 rounded-xl transition-all relative group"
                aria-label="Notifications"
            >
                <span className="material-symbols-outlined text-[22px] transition-transform group-hover:rotate-12 duration-300">
                    notifications
                </span>
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full px-1 shadow-lg shadow-red-500/30 animate-bounce-subtle">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Dropdown Panel */}
            {isOpen && (
                <div
                    className="absolute top-full right-0 mt-2 w-[380px] max-h-[520px] bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-2xl shadow-slate-200/50 dark:shadow-slate-950/50 z-50 flex flex-col overflow-hidden"
                    style={{ animation: 'fadeSlideIn 0.2s ease-out' }}
                >
                    {/* Header */}
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-shrink-0">
                        <div className="flex items-center gap-2.5">
                            <h3 className="font-bold text-slate-900 dark:text-white text-[15px]">Notifications</h3>
                            {unreadCount > 0 && (
                                <span className="bg-brand-green/10 text-brand-green text-[11px] font-bold px-2 py-0.5 rounded-full">
                                    {unreadCount} nouvelle{unreadCount > 1 ? 's' : ''}
                                </span>
                            )}
                        </div>
                        {unreadCount > 0 && (
                            <button
                                onClick={handleMarkAllRead}
                                className="text-xs font-semibold text-brand-green hover:text-brand-dark transition-colors"
                            >
                                Tout marquer lu
                            </button>
                        )}
                    </div>

                    {/* Notification List */}
                    <div className="overflow-y-auto flex-1 overscroll-contain">
                        {loading && notifications.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 gap-3">
                                <div className="w-8 h-8 border-2 border-brand-green/30 border-t-brand-green rounded-full animate-spin" />
                                <p className="text-sm text-slate-400">Chargement...</p>
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-14 gap-3 px-6">
                                <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-3xl text-slate-300 dark:text-slate-600">notifications_off</span>
                                </div>
                                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Aucune notification</p>
                                <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
                                    Vous verrez ici les mises à jour de vos réservations et trajets.
                                </p>
                            </div>
                        ) : (
                            <div className="py-1">
                                {notifications.map((notification, idx) => {
                                    const colors = getColorClasses(notification.color);
                                    return (
                                        <button
                                            key={notification.id}
                                            onClick={() => handleNotificationClick(notification)}
                                            className={`w-full flex items-start gap-3 px-5 py-3.5 text-left transition-all hover:bg-slate-50 dark:hover:bg-slate-800/50 relative group
                                                ${!notification.isRead ? 'bg-brand-green/[0.03] dark:bg-brand-green/[0.05]' : ''}`}
                                        >
                                            {/* Unread dot */}
                                            {!notification.isRead && (
                                                <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-brand-green rounded-full shadow-sm shadow-brand-green/50" />
                                            )}

                                            {/* Icon */}
                                            <div className={`w-10 h-10 rounded-xl ${colors.bg} ${colors.darkBg} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                                                <span className={`material-symbols-outlined text-lg ${colors.text}`}>
                                                    {notification.icon}
                                                </span>
                                            </div>

                                            {/* Content */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <p className={`text-[13px] font-semibold truncate leading-tight ${!notification.isRead ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                                                        {notification.title}
                                                    </p>
                                                </div>
                                                <p className={`text-[12px] mt-0.5 line-clamp-2 leading-relaxed ${!notification.isRead ? 'text-slate-600 dark:text-slate-400' : 'text-slate-400 dark:text-slate-500'}`}>
                                                    {notification.message}
                                                </p>
                                                <p className="text-[10px] text-slate-400 dark:text-slate-600 font-medium mt-1.5 uppercase tracking-wide">
                                                    {timeAgo(notification.createdAt)}
                                                </p>
                                            </div>

                                            {/* Actions on hover */}
                                            {!notification.isRead && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleMarkAsRead(notification.id);
                                                    }}
                                                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-brand-green transition-all flex-shrink-0 mt-1"
                                                    title="Marquer comme lu"
                                                >
                                                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                                                </button>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    {notifications.length > 0 && (
                        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex-shrink-0">
                            <button
                                onClick={() => {
                                    setIsOpen(false);
                                    // Could navigate to a dedicated notifications page in the future
                                }}
                                className="w-full text-center text-xs font-semibold text-slate-400 hover:text-brand-green transition-colors"
                            >
                                {notifications.length} notification{notifications.length > 1 ? 's' : ''}
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Inline animation keyframes */}
            <style>{`
                @keyframes fadeSlideIn {
                    from { opacity: 0; transform: translateY(-8px) scale(0.96); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }
                @keyframes bounce-subtle {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.15); }
                }
                .animate-bounce-subtle {
                    animation: bounce-subtle 2s ease-in-out infinite;
                }
            `}</style>
        </div>
    );
};

export default NotificationPanel;
