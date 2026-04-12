/**
 * NotificationsScreen
 * In-app notification center — shows all notifications with unread badges,
 * infinite scroll, and swipe-to-read / mark-all-read.
 */

import React, { useCallback, useEffect, useRef } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Animated,
    RefreshControl,
    Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useNotificationsStore } from '../../store/notificationsStore';
import type { AppNotification } from '../../services/notifications.service';
import { spacing, radius, typography } from '../../constants/theme';

// ── Icon map: Material Icon name → emoji fallback ────────────────────────────
// Use any icon library already in the project; here we use text for zero deps.
const ICON_MAP: Record<string, string> = {
    confirmation_number: '🎫',
    check_circle:        '✅',
    cancel:              '❌',
    directions_car:      '🚗',
    alarm:               '⏰',
    account_balance_wallet: '💰',
    star:                '⭐',
    chat_bubble:         '💬',
    waving_hand:         '👋',
    info:                'ℹ️',
};

const COLOR_MAP: Record<string, string> = {
    green:  '#22C55E',
    red:    '#EF4444',
    orange: '#F97316',
    amber:  '#F59E0B',
    blue:   '#3B82F6',
};

// ── Relative time helper ──────────────────────────────────────────────────────
function relativeTime(isoString: string): string {
    const diff = (Date.now() - new Date(isoString).getTime()) / 1000;
    if (diff < 60)  return 'À l\'instant';
    if (diff < 3600) return `${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
    if (diff < 604800) return `${Math.floor(diff / 86400)} j`;
    return new Date(isoString).toLocaleDateString('fr-DZ', { day: 'numeric', month: 'short' });
}

// ── Notification card ─────────────────────────────────────────────────────────
const NotificationCard = React.memo(({
    item,
    colors,
    onPress,
}: {
    item: AppNotification;
    colors: any;
    onPress: (item: AppNotification) => void;
}) => {
    const fadeAnim = useRef(new Animated.Value(item.isRead ? 1 : 0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
        }).start();
    }, []);

    const accentColor = COLOR_MAP[item.color] ?? COLOR_MAP.blue;
    const iconEmoji   = ICON_MAP[item.icon]   ?? 'ℹ️';

    return (
        <Animated.View style={{ opacity: fadeAnim }}>
            <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onPress(item)}
                style={[
                    styles.card,
                    {
                        backgroundColor: item.isRead
                            ? colors.surface
                            : colors.primary + '0D', // 5% tint
                        borderLeftColor: accentColor,
                    },
                ]}
            >
                {/* Unread dot */}
                {!item.isRead && (
                    <View style={[styles.unreadDot, { backgroundColor: accentColor }]} />
                )}

                {/* Icon badge */}
                <View style={[styles.iconBadge, { backgroundColor: accentColor + '20' }]}>
                    <Text style={styles.iconEmoji}>{iconEmoji}</Text>
                </View>

                {/* Content */}
                <View style={styles.content}>
                    <Text
                        style={[
                            styles.title,
                            {
                                color: colors.textPrimary,
                                fontWeight: item.isRead ? '500' : '700',
                            },
                        ]}
                        numberOfLines={1}
                    >
                        {item.title}
                    </Text>
                    <Text
                        style={[styles.message, { color: colors.textSecondary }]}
                        numberOfLines={2}
                    >
                        {item.message}
                    </Text>
                    <Text style={[styles.time, { color: colors.textSecondary }]}>
                        {relativeTime(item.createdAt)}
                    </Text>
                </View>
            </TouchableOpacity>
        </Animated.View>
    );
});

// ── Main screen ───────────────────────────────────────────────────────────────
const NotificationsScreen = () => {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const {
        notifications,
        unreadCount,
        isLoading,
        hasMore,
        fetchNotifications,
        fetchNextPage,
        markAsRead,
        markAllAsRead,
    } = useNotificationsStore();

    // Initial load
    useEffect(() => {
        fetchNotifications();
    }, []);

    const handlePress = useCallback((item: AppNotification) => {
        if (!item.isRead) {
            markAsRead(item.id);
        }
    }, [markAsRead]);

    const renderItem = useCallback(({ item }: { item: AppNotification }) => (
        <NotificationCard item={item} colors={colors} onPress={handlePress} />
    ), [colors, handlePress]);

    const keyExtractor = useCallback((item: AppNotification) => item.id, []);

    const ListHeader = useCallback(() => (
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
            <View>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                    Notifications
                </Text>
                {unreadCount > 0 && (
                    <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                        {unreadCount} non lue{unreadCount > 1 ? 's' : ''}
                    </Text>
                )}
            </View>
            {unreadCount > 0 && (
                <TouchableOpacity
                    onPress={markAllAsRead}
                    style={[styles.markAllBtn, { borderColor: colors.primary + '40' }]}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.markAllText, { color: colors.primary }]}>
                        Tout lire
                    </Text>
                </TouchableOpacity>
            )}
        </View>
    ), [insets.top, unreadCount, colors, markAllAsRead]);

    const ListEmpty = useCallback(() => (
        <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🔔</Text>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Aucune notification
            </Text>
            <Text style={[styles.emptyMsg, { color: colors.textSecondary }]}>
                Vos réservations, paiements et messages apparaîtront ici.
            </Text>
        </View>
    ), [colors]);

    const ListFooter = useCallback(() =>
        isLoading && notifications.length > 0 ? (
            <ActivityIndicator
                color={colors.primary}
                style={{ marginVertical: 16 }}
            />
        ) : null
    , [isLoading, colors.primary, notifications.length]);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <FlatList
                data={notifications}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                ListHeaderComponent={ListHeader}
                ListEmptyComponent={!isLoading ? ListEmpty : null}
                ListFooterComponent={ListFooter}
                contentContainerStyle={[
                    styles.listContent,
                    { paddingBottom: insets.bottom + 100 },
                ]}
                onEndReached={() => hasMore && fetchNextPage()}
                onEndReachedThreshold={0.3}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isLoading && notifications.length === 0}
                        onRefresh={fetchNotifications}
                        tintColor={colors.primary}
                        colors={[colors.primary]}
                    />
                }
            />
        </View>
    );
};

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    listContent: {
        paddingHorizontal: spacing.md,
        flexGrow: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: spacing.lg,
    },
    headerTitle: {
        fontSize: 26,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    headerSub: {
        fontSize: 13,
        marginTop: 2,
    },
    markAllBtn: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: radius.full,
        borderWidth: 1,
    },
    markAllText: {
        fontSize: 13,
        fontWeight: '600',
    },
    card: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        borderRadius: radius.lg,
        borderLeftWidth: 3,
        padding: spacing.md,
        marginBottom: spacing.sm,
        position: 'relative',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.06,
                shadowRadius: 4,
            },
            android: { elevation: 2 },
        }),
    },
    unreadDot: {
        position: 'absolute',
        top: 14,
        right: 14,
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    iconBadge: {
        width: 44,
        height: 44,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.sm,
        flexShrink: 0,
    },
    iconEmoji: {
        fontSize: 20,
    },
    content: {
        flex: 1,
    },
    title: {
        fontSize: 14,
        marginBottom: 3,
    },
    message: {
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 6,
    },
    time: {
        fontSize: 11,
        fontWeight: '500',
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: '30%',
        paddingHorizontal: spacing.xl,
    },
    emptyIcon: {
        fontSize: 56,
        marginBottom: spacing.md,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: spacing.sm,
        textAlign: 'center',
    },
    emptyMsg: {
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },
});

export default NotificationsScreen;
