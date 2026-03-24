import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
  Search,
  SquarePen,
  CheckCheck,
  Plus,
  MessageSquare,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

import { 
    Typography, 
    Card, 
    Avatar, 
    Badge, 
    LoadingState,
    EmptyState
} from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { socketOn, socketOff } from '../../hooks/useSocket';

const MessagesScreen = () => {
  const currentUser = useAuthStore(state => state.user);
  const navigation = useNavigation<any>();
  const { colors: C, isDark } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');

  const { data: chats, isLoading } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      const response = await chatApi.getChats();
      return response.data.data;
    },
    enabled: !!currentUser,
  });

  const queryClient = useQueryClient();

  // REAL-TIME LIST UPDATES
  useEffect(() => {
    if (!currentUser?.id) return;

    const handleMessageUpdate = (msg: any) => {
        queryClient.setQueryData(['chats'], (old: any) => {
            if (!Array.isArray(old)) return old;
            
            // 1. Check if chat exists in list
            const chatExists = old.find(c => String(c.id) === String(msg.chat_id || msg.chatId));

            if (chatExists) {
                // Update existing chat
                return old.map(c => 
                    String(c.id) === String(msg.chat_id || msg.chatId)
                        ? { 
                            ...c, 
                            lastMessage: msg,
                            last_message_content: msg.content,
                            last_message_at: msg.created_at || msg.createdAt, 
                            unreadCount: (c.unreadCount || 0) + (msg.sender_id !== currentUser.id ? 1 : 0)
                          }
                        : c
                ).sort((a, b) => 
                    new Date(b.last_message_at || 0).getTime() - new Date(a.last_message_at || 0).getTime()
                );
            } else {
                // New chat just appeared (could happen if someone initiates)
                queryClient.invalidateQueries({ queryKey: ['chats'] });
                return old;
            }
        });
    };

    socketOn('chat:receive', handleMessageUpdate);
    socketOn('chat:sent', handleMessageUpdate);

    return () => {
        socketOff('chat:receive', handleMessageUpdate);
        socketOff('chat:sent', handleMessageUpdate);
    };
  }, [currentUser?.id, queryClient]);

  const recentUsers = useMemo(() => {
    if (!chats) return [];
    return (chats || []).slice(0, 8).map((c: any) =>
      c.participants?.find((p: any) => p.id !== currentUser?.id)
    ).filter(Boolean);
  }, [chats, currentUser]);

  const onChatPress = (chatId: string, otherUser: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('ChatDetail', { 
      chatId, 
      otherUser,
      receiverId: otherUser.id || otherUser._id || otherUser.userId
    });
  };

  const formatTime = (dateString: string) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return format(date, 'HH:mm', { locale: fr });
    } catch (e) {
      return '';
    }
  };

  const renderChatItem = ({ item }: { item: any }) => {
    const otherUser = item.otherUser || item.participants?.find((p: any) => p.id !== currentUser?.id) || {};
    const lastMsgContent = item.last_message_content || item.lastMessage?.content;
    const lastMsgAt = item.last_message_at || item.lastMessage?.createdAt;
    const isUnread = item.unreadCount > 0;
    const displayName = otherUser.fullName || `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim() || 'Utilisateur';

    return (
      <Card
        style={[styles.chatCard, { backgroundColor: C.surface }]}
        onPress={() => onChatPress(item.id, otherUser)}
      >
        <Avatar
          uri={otherUser.avatarUrl}
          name={displayName}
          size="lg"
        />
        <View style={styles.chatInfo}>
          <View style={styles.chatHeader}>
            <Typography variant="bodyBold" style={{ color: C.textPrimary }} numberOfLines={1}>
              {displayName}
            </Typography>
            <Typography variant="micro" style={{ color: isUnread ? C.primary : C.textSecondary, fontWeight: isUnread ? '700' : '400' }}>
              {formatTime(lastMsgAt)}
            </Typography>
          </View>

          <View style={styles.chatFooter}>
            <Typography
              variant="body"
              numberOfLines={1}
              style={[styles.lastMsgText, { color: isUnread ? C.textPrimary : C.textSecondary, fontWeight: isUnread ? '600' : '400' }]}
            >
              {(item.lastMessage?.sender_id || item.lastMessage?.senderId) === currentUser?.id ? 'Vous: ' : ''}{lastMsgContent || 'Nouvelle conversation'}
            </Typography>
            {isUnread ? (
              <Badge label={item.unreadCount.toString()} variant="primary" />
            ) : (
              <CheckCheck size={16} color={C.primary} />
            )}
          </View>
        </View>
      </Card>
    );
  };

  const renderHeader = () => (
    <View style={styles.listHeader}>
      {recentUsers.length > 0 && (
        <View style={styles.recentsSection}>
          <View style={styles.sectionHeader}>
            <Typography variant="label" style={{ color: C.textSecondary, fontWeight: '700' }}>RÉCENTS</Typography>
            <TouchableOpacity>
                <Typography variant="micro" style={{ color: C.primary, fontWeight: '700' }}>Voir tout</Typography>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentsList}>
            <TouchableOpacity style={styles.addChatBtn}>
                <View style={[styles.addIconCircle, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <Plus size={24} color={C.primary} />
                </View>
              <Typography variant="micro" style={{ marginTop: 8, fontWeight: '600', color: C.textPrimary }}>Nouveau</Typography>
            </TouchableOpacity>
            {recentUsers?.map((u, i) => (
              <TouchableOpacity key={i} style={styles.recentUser} onPress={() => onChatPress('', u)}>
                <Avatar
                  uri={u.avatarUrl}
                  name={u.firstName}
                  size="lg"
                  style={{ borderWidth: 2, borderColor: C.primary }}
                />
                <Typography variant="micro" style={{ marginTop: 6, fontWeight: '600', color: C.textPrimary }}>{u.firstName}</Typography>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <Typography variant="label" style={{ color: C.textSecondary, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.sm }}>CONVERSATIONS</Typography>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

      <View style={[styles.headerWrapper, { borderBottomColor: C.border }]}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Typography variant="h2" style={{ color: C.textPrimary }}>Messages</Typography>
            <TouchableOpacity 
                style={[styles.newBtn, { backgroundColor: C.surface }]} 
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
            >
              <SquarePen size={22} color={C.primary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.searchBar, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Search size={18} color={C.textSecondary} />
            <TextInput
              placeholder="Rechercher..."
              placeholderTextColor={C.textSecondary}
              style={[styles.searchInput, { color: C.textPrimary }]}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>
      </View>

      <View style={styles.chatListSection}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={chats}
            keyExtractor={(item, index) => (item?.id || index).toString()}
            renderItem={renderChatItem}
            ListHeaderComponent={renderHeader}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
                <EmptyState
                    title="Aucune discussion"
                    subtitle="Vos messages s'afficheront ici."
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
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    borderBottomWidth: 1,
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  newBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: spacing.lg,
    height: 48,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: spacing.md,
    fontSize: 15,
    fontWeight: '500',
  },
  listHeader: {
  },
  recentsSection: {
    paddingVertical: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  recentsList: {
    paddingBottom: spacing.md,
  },
  addChatBtn: {
    alignItems: 'center',
    marginRight: spacing.xl,
  },
  addIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  recentUser: {
    alignItems: 'center',
    marginRight: spacing.xl,
  },
  chatListSection: {
    flex: 1,
  },
  list: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 120,
  },
  chatCard: {
    flexDirection: 'row',
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: 20,
    alignItems: 'center',
    ...shadows.sm,
  },
  chatInfo: {
    flex: 1,
    marginLeft: spacing.lg,
    justifyContent: 'center',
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
    fontSize: 14,
  },
});

export default MessagesScreen;
