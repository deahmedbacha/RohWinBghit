import React from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import { useNavigation } from '@react-navigation/native';
import { chatApi } from '../../services/api';
import { colors, spacing, radius } from '../../constants/theme';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { LoadingState, EmptyState } from '../../components/common/States';
import { useTheme } from '../../context/ThemeContext';
import { useMemo } from 'react';

const MessagesScreen = () => {
  const { colors, isDark } = useTheme();
  const { user: currentUser } = useAuthStore();
  const navigation = useNavigation<any>();

  const D = useMemo(() => ({
    bg: colors.background,
    card: colors.surface,
    border: colors.border,
    text: colors.textPrimary,
    muted: colors.textSecondary,
    primary: colors.primary,
    headerBg: isDark ? colors.surfaceElevated : colors.white,
  }), [colors, isDark]);

  const { data: chats, isLoading } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      const response = await chatApi.getChats();
      return response.data.data;
    },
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
    const otherUser = item.participants?.find((p: any) => p.id !== currentUser?.id) || item.otherUser || {};
    const displayName = otherUser.firstName ? `${otherUser.firstName} ${otherUser.lastName}` : 'Utilisateur';

    return (
      <TouchableOpacity
        style={[styles.chatItem, { backgroundColor: D.card, borderBottomColor: D.border }]}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('ChatDetail', { chatId: item.id, otherUser })}
      >
        <Image
          source={{ uri: otherUser.avatarUrl || `https://ui-avatars.com/api/?name=${displayName}&background=10b981&color=fff` }}
          style={[styles.avatar, { backgroundColor: D.primary + '15' }]}
        />
        <View style={styles.chatContent}>
          <View style={styles.chatHeader}>
            <Typography variant="bodyMedium" style={[styles.name, { color: D.text }]}>{displayName}</Typography>
            <Typography variant="micro" color={D.muted}>
              {formatTime(item.lastMessage?.createdAt)}
            </Typography>
          </View>
          <View style={styles.chatFooter}>
            <Typography variant="caption" numberOfLines={1} style={styles.lastMessage} color={D.muted}>
              {item.lastMessage?.content || 'Nouvelle conversation'}
            </Typography>
            {item.unreadCount > 0 && (
              <View style={[styles.unreadBadge, { backgroundColor: D.primary }]}>
                <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '700' }}>{item.unreadCount}</Typography>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Container scrollable={false} padding={0} style={[styles.container, { backgroundColor: D.bg }]}>
      <View style={[styles.header, { backgroundColor: D.headerBg, borderBottomWidth: 1, borderBottomColor: D.border }]}>
        <Typography variant="sectionTitle" style={{ color: D.text }}>Messages</Typography>
        <TouchableOpacity style={[styles.newMessageButton, { backgroundColor: D.primary + '15' }]}>
          <Ionicons name="create-outline" size={24} color={D.primary} />
        </TouchableOpacity>
      </View>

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
            <View style={{ marginTop: 40 }}>
              <EmptyState
                title="Aucun message"
                subtitle="Vos conversations avec les conducteurs ou passagers s'afficheront ici."
                icon={<Ionicons name="chatbubble-outline" size={64} color={D.muted} />}
              />
            </View>
          }
        />
      )}
    </Container>
  );
};


const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: 60,
    paddingBottom: spacing.md,
  },
  newMessageButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingVertical: spacing.sm,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  chatContent: {
    flex: 1,
    marginLeft: spacing.md,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  name: {
    fontWeight: '700',
  },
  chatFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    flex: 1,
    marginRight: spacing.md,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
});

export default MessagesScreen;
