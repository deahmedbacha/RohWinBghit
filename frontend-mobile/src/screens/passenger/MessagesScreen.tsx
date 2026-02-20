import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
  Search,
  SquarePen,
  CheckCheck,
  MoreVertical
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const MessagesScreen = () => {
  const currentUser = useAuthStore(state => state.user);
  const navigation = useNavigation<any>();
  const [searchQuery, setSearchQuery] = useState('');

  const { data: chats, isLoading, refetch } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      const response = await chatApi.getChats();
      return response.data.data;
    },
  });

  const recentUsers = chats?.slice(0, 5).map((c: any) =>
    c.participants?.find((p: any) => p.id !== currentUser?.id)
  ).filter(Boolean) || [];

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

  const renderChatItem = ({ item }: { item: any }) => {
    const otherUser = item.participants?.find((p: any) => p.id !== currentUser?.id) || {};
    const lastMsg = item.lastMessage;

    return (
      <TouchableOpacity
        style={styles.chatCard}
        onPress={() => navigation.navigate('ChatDetail', { chatId: item.id, otherUser })}
      >
        <View style={styles.avatarWrapper}>
          <Image
            source={{ uri: otherUser.avatarUrl || `https://ui-avatars.com/api/?name=${otherUser.firstName || 'U'}` }}
            style={styles.avatar}
            cachePolicy="memory-disk"
          />
          <View style={styles.onlineDot} />
        </View>

        <View style={styles.chatInfo}>
          <View style={styles.chatHeader}>
            <Typography variant="bodyMedium" numberOfLines={1}>{otherUser.firstName} {otherUser.lastName}</Typography>
            <Typography variant="micro" color={colors.textMuted}>
              {formatTime(lastMsg?.createdAt)}
            </Typography>
          </View>

          <View style={styles.chatFooter}>
            <Typography
              variant="body"
              color={item.unreadCount > 0 ? colors.textPrimary : colors.textMuted}
              numberOfLines={1}
              style={styles.lastMsgText}
            >
              {lastMsg?.content || 'Nouvelle conversation'}
            </Typography>
            {item.unreadCount > 0 ? (
              <View style={styles.unreadPill}>
                <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '700' }}>{item.unreadCount}</Typography>
              </View>
            ) : (
              <CheckCheck size={16} color={colors.primary} />
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.scrollContent}>
      {/* Recents Section */}
      {recentUsers.length > 0 && (
        <View style={styles.recentsSection}>
          <Typography variant="captionBold" color={colors.textMuted} style={styles.sectionTitle}>RÉCENTS</Typography>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentsList}>
            {recentUsers.map((u, i) => (
              <TouchableOpacity key={i} style={styles.recentUser}>
                <Image source={{ uri: u.avatarUrl || `https://ui-avatars.com/api/?name=${u.firstName}` }} style={styles.recentAvatar} cachePolicy="memory-disk" />
                <Typography variant="micro" style={{ marginTop: 4 }}>{u.firstName}</Typography>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <Typography variant="captionBold" color={colors.textMuted} style={[styles.sectionTitle, { marginTop: 10 }]}>CONVERSATIONS</Typography>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Typography variant="sectionTitle">Messages</Typography>
          <TouchableOpacity style={styles.newBtn}>
            <SquarePen size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBar}>
          <Search size={20} color={colors.textMuted} />
          <TextInput
            placeholder="Rechercher une conversation..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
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
            contentContainerStyle={{ paddingBottom: 100 }}
            ListEmptyComponent={
              <View style={{ marginTop: 40 }}>
                <EmptyState title="Aucun message" subtitle="Vos conversations apparaîtront ici." />
              </View>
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
    backgroundColor: colors.backgroundLight,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    backgroundColor: colors.backgroundCard,
    ...shadows.sm,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  newBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundLight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    height: 48,
  },
  searchInput: {
    flex: 1,
    marginLeft: spacing.md,
    fontSize: 15,
    color: colors.textPrimary,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  recentsSection: {
    paddingVertical: spacing.xl,
  },
  sectionTitle: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    letterSpacing: 1,
  },
  recentsList: {
    paddingHorizontal: spacing.xl,
  },
  recentUser: {
    alignItems: 'center',
    marginRight: spacing.xl,
  },
  recentAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: colors.primary,
    padding: 2,
  },
  chatListSection: {
    flex: 1,
  },
  chatCard: {
    flexDirection: 'row',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    backgroundColor: colors.backgroundCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.success,
    borderWidth: 3,
    borderColor: colors.backgroundCard,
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
  },
  unreadPill: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
});


export default MessagesScreen;
