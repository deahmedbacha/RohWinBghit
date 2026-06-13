import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Platform,
  StatusBar,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
  Search,
  CheckCheck,
  MessageSquare,
  X,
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
// Using our defined spacing and fluid styles
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { socketOn, socketOff } from '../../hooks/useSocket';

// Helper to translate message based on type
const getMessagePreview = (item: any) => {
  const type = item.lastMessage?.type || item.last_message_type || 'text';
  const content = item.last_message_content || item.lastMessage?.content;
  
  if (type === 'audio') return '🎤 Message vocal';
  if (type === 'image') return '📷 Image';
  if (type === 'location') return '📍 Localisation saisie';
  return content || 'Nouvelle conversation';
};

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

  useEffect(() => {
    if (!currentUser?.id) return;

    const handleMessageUpdate = (msg: any) => {
        queryClient.setQueryData(['chats'], (old: any) => {
            if (!Array.isArray(old)) return old;
            
            const chatExists = old.find(c => String(c.id) === String(msg.chat_id || msg.chatId));

            if (chatExists) {
                return old.map(c => 
                    String(c.id) === String(msg.chat_id || msg.chatId)
                        ? { 
                            ...c, 
                            lastMessage: msg,
                            last_message_content: msg.content,
                            last_message_at: msg.created_at || msg.createdAt,
                            last_message_type: msg.type,
                            unreadCount: (c.unreadCount || 0) + (msg.sender_id !== currentUser.id ? 1 : 0)
                          }
                        : c
                ).sort((a, b) => 
                    new Date(b.last_message_at || 0).getTime() - new Date(a.last_message_at || 0).getTime()
                );
            } else {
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

  // Search filter on the other participant's name + last message
  const filteredChats = useMemo(() => {
    if (!Array.isArray(chats)) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((c: any) => {
      const u = c.otherUser || c.participants?.find((p: any) => p.id !== currentUser?.id) || {};
      const name = (u.fullName || `${u.firstName || ''} ${u.lastName || ''}`).toLowerCase();
      const preview = (c.last_message_content || '').toLowerCase();
      return name.includes(q) || preview.includes(q);
    });
  }, [chats, searchQuery, currentUser]);

  const totalUnread = useMemo(
    () => (Array.isArray(chats) ? chats.reduce((s: number, c: any) => s + (c.unreadCount || 0), 0) : 0),
    [chats],
  );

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
    const lastMsgAt = item.last_message_at || item.lastMessage?.createdAt;
    const isUnread = item.unreadCount > 0;
    const displayName = otherUser.fullName || `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim() || 'Utilisateur';

    const lastMsgPreview = getMessagePreview(item);
    const isMe = (item.lastMessage?.sender_id || item.lastMessage?.senderId) === currentUser?.id;

    return (
      <TouchableOpacity 
        style={[
          styles.chatCard, 
          { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : C.surface, borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }
        ]}
        onPress={() => onChatPress(item.id, otherUser)}
        activeOpacity={0.7}
      >
        <Avatar
          uri={otherUser.avatarUrl || otherUser.avatar_url}
          name={displayName}
          size="lg"
        />

        <View style={styles.chatInfo}>
          <View style={styles.chatHeader}>
            <Typography variant="bodyBold" style={{ color: C.textPrimary }} numberOfLines={1}>
              {displayName}
            </Typography>
            <Typography variant="micro" style={{ color: isUnread ? C.primary : C.textSecondary, fontWeight: isUnread ? '700' : '500' }}>
              {formatTime(lastMsgAt)}
            </Typography>
          </View>

          <View style={styles.chatFooter}>
            <Typography
              variant="body"
              numberOfLines={1}
              style={[
                  styles.lastMsgText, 
                  { color: isUnread ? C.textPrimary : C.textSecondary, fontWeight: isUnread ? '600' : '400' }
              ]}
            >
              <Typography style={{ color: isUnread ? C.textPrimary : C.textMuted, fontSize: 14 }}>
                 {isMe ? 'Vous: ' : ''}
              </Typography>
              {lastMsgPreview}
            </Typography>
            
            {isUnread ? (
              <Badge label={item.unreadCount.toString()} variant="primary" style={{ paddingHorizontal: 6 }} />
            ) : (
                isMe && <CheckCheck size={16} color={C.primary} style={{ opacity: 0.8 }} />
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.listHeader}>
      <View style={styles.sectionHeader}>
        <Typography variant="caption" style={{ color: C.textSecondary, fontWeight: '700', letterSpacing: 0.5 }}>
          CONVERSATIONS
        </Typography>
        {totalUnread > 0 && (
          <View style={[styles.unreadPill, { backgroundColor: C.primary + '18' }]}>
            <Typography variant="micro" style={{ color: C.primary, fontWeight: '800' }}>
              {totalUnread} non lu{totalUnread > 1 ? 's' : ''}
            </Typography>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

      {/* Modern Floating Header Area */}
      <View style={[styles.headerWrapper, { backgroundColor: C.background }]}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Typography variant="h1" style={{ color: C.textPrimary, letterSpacing: -0.5 }}>Messages</Typography>
          </View>

          <View style={[styles.searchBar, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : C.surface, borderColor: isDark ? 'rgba(255,255,255,0.08)' : C.border }]}>
            <Search size={18} color={C.textSecondary} />
            <TextInput
              placeholder="Rechercher une conversation..."
              placeholderTextColor={C.textSecondary}
              style={[styles.searchInput, { color: C.textPrimary }]}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <X size={16} color={C.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      <View style={styles.chatListSection}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={filteredChats}
            keyExtractor={(item, index) => (item?.id || index).toString()}
            renderItem={renderChatItem}
            ListHeaderComponent={filteredChats.length > 0 ? renderHeader : null}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
                <EmptyState
                    title={searchQuery ? 'Aucun résultat' : 'Aucune discussion'}
                    subtitle={searchQuery
                        ? `Aucune conversation ne correspond à « ${searchQuery} ».`
                        : "Vos messages s'afficheront ici lorsque vous contacterez un membre."}
                    icon={<MessageSquare size={64} color={isDark ? '#334155' : '#CBD5E1'} />}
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
    zIndex: 10,
    paddingBottom: spacing.sm,
  },
  header: {
    paddingHorizontal: spacing.xl,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  newBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 99,
    paddingHorizontal: spacing.lg,
    height: 46,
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  unreadPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  chatListSection: {
    flex: 1,
  },
  list: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 120,
    paddingTop: spacing.xs,
  },
  chatCard: {
    flexDirection: 'row',
    padding: 14,
    marginBottom: spacing.sm,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
  },
  chatInfo: {
    flex: 1,
    marginLeft: 14,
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
