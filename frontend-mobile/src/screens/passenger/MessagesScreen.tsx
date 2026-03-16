import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
  Search,
  SquarePen,
  CheckCheck,
  MoreVertical,
  Plus,
  ArrowLeft
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors as AppColors, spacing, radius, typography, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography } from '../../components/common/Typography';

import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const MessagesScreen = () => {
  const currentUser = useAuthStore(state => state.user);
  const navigation = useNavigation<any>();
  const { colors, isDark } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');


  const { data: chats, isLoading, refetch } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      const response = await chatApi.getChats();
      return response.data.data;
    },
    enabled: !!currentUser,
  });

  const recentUsers = useMemo(() => {
    if (!chats) return [];
    return (chats || []).slice(0, 8).map((c: any) =>
      c.participants?.find((p: any) => p.id !== currentUser?.id)
    ).filter(Boolean);
  }, [chats, currentUser]);

  const onChatPress = (chatId: string, otherUser: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('ChatDetail', { chatId, otherUser });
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

  const renderChatItem = ({ item, index }: { item: any, index: number }) => {
    const otherUser = item.participants?.find((p: any) => p.id !== currentUser?.id) || {};
    const lastMsg = item.lastMessage;
    const isUnread = item.unreadCount > 0;

    return (
      <TouchableOpacity
        style={[styles.chatCard, { backgroundColor: colors.surface, borderBottomColor: colors.border + '50' }]}
        onPress={() => onChatPress(item.id, otherUser)}
        activeOpacity={0.7}
      >

        <View style={styles.avatarWrapper}>
          <Image
            source={{ uri: otherUser.avatarUrl || `https://ui-avatars.com/api/?name=${otherUser.firstName || 'U'}` }}
            style={[styles.avatar, { backgroundColor: colors.background }]}
            cachePolicy="memory-disk"
          />
          <View style={[styles.onlineDot, { backgroundColor: index % 3 === 0 ? colors.success : colors.textSecondary, borderColor: colors.surface }]} />
        </View>


        <View style={styles.chatInfo}>
          <View style={styles.chatHeader}>
            <Typography variant="bodyMedium" style={{ fontWeight: isUnread ? '800' : '600' }} numberOfLines={1}>
              {otherUser.firstName} {otherUser.lastName}
            </Typography>
            <Typography variant="micro" color={isUnread ? colors.primary : colors.textMuted} style={{ fontWeight: isUnread ? '700' : '500' }}>
              {formatTime(lastMsg?.createdAt)}
            </Typography>
          </View>

          <View style={styles.chatFooter}>
            <Typography
              variant="body"
              color={isUnread ? colors.textPrimary : colors.textMuted}
              numberOfLines={1}
              style={[styles.lastMsgText, { fontWeight: isUnread ? '600' : '400' }]}
            >
              {lastMsg?.senderId === currentUser?.id ? 'Vous: ' : ''}{lastMsg?.content || 'Nouvelle conversation'}
            </Typography>
            {isUnread ? (
              <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.unreadPill}>
                <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '800' }}>{item.unreadCount}</Typography>
              </LinearGradient>
            ) : (
              <CheckCheck size={16} color={colors.primary} />
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.listHeader}>
      {recentUsers.length > 0 && (
        <View style={styles.recentsSection}>
          <View style={styles.sectionHeader}>
            <Typography variant="captionBold" color={colors.textMuted} style={styles.sectionTitle}>RÉCENTS</Typography>
            <TouchableOpacity><Typography variant="micro" color={colors.primary} style={{ fontWeight: '700' }}>Voir tout</Typography></TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentsList}>
            <TouchableOpacity style={styles.addChatBtn}>
                <View style={[styles.addIconCircle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Plus size={24} color={colors.primary} />
                </View>
              <Typography variant="micro" style={{ marginTop: 8, fontWeight: '600' }}>Nouveau</Typography>
            </TouchableOpacity>
            {recentUsers?.map((u, i) => (
              <TouchableOpacity key={i} style={styles.recentUser} onPress={() => onChatPress('', u)}>
                <View style={[styles.recentAvatarRing, { borderColor: i % 2 === 0 ? colors.primary : colors.border }]}>
                  <Image source={{ uri: u.avatarUrl || `https://ui-avatars.com/api/?name=${u.firstName}` }} style={styles.recentAvatar} cachePolicy="memory-disk" />
                </View>
                <Typography variant="micro" style={{ marginTop: 6, fontWeight: '600' }}>{u.firstName}</Typography>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <Typography variant="captionBold" color={colors.textMuted} style={[styles.sectionTitle, { marginTop: spacing.md, marginBottom: spacing.sm }]}>CONVERSATIONS</Typography>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Image
        source={require('../../Image/full_page_zellige_background_image.png')}
        style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.1 : 0.05 }]}
        contentFit="cover"
      />


      <View style={[styles.headerWrapper, { backgroundColor: colors.surface }]}>
        <LinearGradient
          colors={isDark ? ['rgba(30, 41, 59, 0.95)', 'rgba(15, 23, 42, 0.8)'] : ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.8)']}
          style={StyleSheet.absoluteFill}
        />
        <BlurBox intensity={30} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />

        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Typography variant="hero" style={{ fontSize: 28 }}>Messages</Typography>
            <TouchableOpacity style={[styles.newBtn, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '20' }]} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}>
              <SquarePen size={22} color={colors.primary} />
            </TouchableOpacity>

          </View>

          <View style={[styles.searchBar, { backgroundColor: isDark ? colors.background : colors.backgroundLight, borderColor: colors.border }]}>
            <Search size={18} color={colors.textSecondary} />
            <TextInput
              placeholder="Rechercher..."
              placeholderTextColor={colors.textSecondary}
              style={[styles.searchInput, { color: colors.textPrimary }]}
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
            contentContainerStyle={{ paddingBottom: 120 }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <EmptyState
                  title="Aucune discussion"
                  subtitle="Vos messages s'afficheront ici."
                  actionLabel="Démarrer une conversation"
                />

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
  },
  headerWrapper: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    ...shadows.sm,
    zIndex: 10,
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
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.xl,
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

  recentsSection: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    letterSpacing: 1.2,
  },
  recentsList: {
    paddingHorizontal: spacing.xl,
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
  recentAvatarRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  chatListSection: {
    flex: 1,
  },
  chatCard: {
    flexDirection: 'row',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    borderBottomWidth: 1,
  },

  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },

  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    borderWidth: 3,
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
    marginBottom: 6,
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
  unreadPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyContainer: {
    marginTop: 100,
  },
});


export default MessagesScreen;
