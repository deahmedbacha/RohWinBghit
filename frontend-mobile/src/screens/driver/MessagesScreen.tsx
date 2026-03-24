import React, { useMemo } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, StatusBar, Platform, } from 'react-native';
import { MessageSquare, SquarePen } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import { useNavigation } from '@react-navigation/native';
import { chatApi } from '../../services/api';
import { spacing, shadows } from '../../constants/theme';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Typography,
  Card,
  LoadingState,
  EmptyState,
  Avatar,
  Badge,
} from '../../components/index';
import { useTheme } from '../../context/ThemeContext';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MessagesScreen = () => {
  const { colors: C, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { user: currentUser } = useAuthStore();
  const navigation = useNavigation<any>();

  const { data: chats, isLoading } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      const response = await chatApi.getChats();
      return response.data.data;
    },
    enabled: !!currentUser,
  });

  const formatTime = (dateString: string) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return '';
      return format(date, 'HH:mm', { locale: fr });
    } catch (e) {
      return '';
    }
  };

  const renderChat = ({ item }: { item: any }) => {
    const otherUser = item.otherUser || item.participants?.find((p: any) => p.id !== currentUser?.id) || {};
    const fName = otherUser.firstName || otherUser.first_name || otherUser.firstname || '';
    const lName = otherUser.lastName || otherUser.last_name || otherUser.lastname || '';
    const displayName = otherUser.fullName || `${fName} ${lName}`.trim() || otherUser.username || 'Utilisateur';
    const isUnread = item.unreadCount > 0;

    return (
      <Card
        style={[styles.chatCard, { backgroundColor: C.surface }]}
        onPress={() => navigation.navigate('ChatDetail', { 
          chatId: item.id, 
          otherUser,
          receiverId: otherUser.id || otherUser._id || otherUser.userId
        })}
      >
        <Avatar
          uri={otherUser.avatarUrl}
          name={displayName}
          size="lg"
        />
        <View style={styles.chatInfo}>
          <View style={styles.chatHeader}>
            <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{displayName}</Typography>
            <Typography variant="micro" style={{ color: isUnread ? C.primary : C.textSecondary, fontWeight: isUnread ? '700' : '400' }}>
              {formatTime(item.lastMessage?.createdAt)}
            </Typography>
          </View>
          <View style={styles.chatFooter}>
            <Typography 
                variant="body" 
                numberOfLines={1} 
                style={[styles.lastMsgText, { color: isUnread ? C.textPrimary : C.textSecondary, fontWeight: isUnread ? '600' : '400' }]}
            >
              {item.lastMessage?.senderId === currentUser?.id ? 'Vous: ' : ''}{item.lastMessage?.content || 'Nouvelle conversation'}
            </Typography>
            {isUnread && (
              <Badge label={String(item.unreadCount)} variant="primary" />
            )}
          </View>
        </View>
      </Card>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

      <View style={[styles.headerWrapper, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
        <View style={styles.header}>
            <Typography variant="h2" style={{ color: C.textPrimary }}>Messages</Typography>
            <TouchableOpacity style={[styles.newMessageButton, { backgroundColor: C.surface }]}>
              <SquarePen size={22} color={C.primary} />
            </TouchableOpacity>
        </View>
      </View>

      <View style={styles.chatListSection}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={chats || []}
            renderItem={renderChat}
            keyExtractor={(item, index) => (item?.id || index).toString()}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <EmptyState
                title="Aucun message"
                subtitle="Vos conversations s'afficheront ici."
                icon={<MessageSquare size={64} color={C.border} />}
              />
            }
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerWrapper: {
    borderBottomWidth: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  newMessageButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  chatListSection: {
    flex: 1,
  },
  list: {
    padding: spacing.xl,
    paddingBottom: 100,
  },
  chatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: 20,
    ...shadows.sm,
  },
  chatInfo: {
    flex: 1,
    marginLeft: spacing.lg,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMsgText: {
    flex: 1,
    marginRight: spacing.md,
  },
});

export default MessagesScreen;
