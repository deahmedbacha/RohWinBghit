import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  Image,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  Clock,
  ChevronRight,
  MessageCircle,
  XCircle,
  Star,
  ArrowRight
} from 'lucide-react-native';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const TABS = ['À venir', 'Passés', 'Annulés'];

const TripsScreen = () => {
  const [activeTab, setActiveTab] = useState(0);
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const { data: bookings, isLoading, refetch } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: async () => {
      const res = await bookingsApi.getMyBookings();
      return res.data.data;
    },
    enabled: !!user,
  });

  const filteredBookings = useMemo(() => {
    if (!bookings) return [];
    return bookings.filter((b: any) => {
      if (activeTab === 0) return b.status === 'confirmed' || b.status === 'pending';
      if (activeTab === 1) return b.status === 'completed';
      if (activeTab === 2) return b.status === 'cancelled';
      return true;
    });
  }, [bookings, activeTab]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return colors.success;
      case 'pending': return colors.warning;
      case 'cancelled': return colors.danger;
      case 'completed': return colors.info;
      default: return colors.textMuted;
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Date non spécifiée';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Date invalide';
      return format(date, 'd MMM yyyy', { locale: fr });
    } catch (e) {
      return 'Date invalide';
    }
  };

  const renderBookingItem = ({ item }: { item: any }) => {
    const trip = item.trip;
    if (!trip) return null;

    const statusColor = getStatusColor(item.status);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('Ticket', { bookingId: item.id })}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + '15' }]}>
            <Typography variant="micro" color={statusColor} style={{ textTransform: 'uppercase', fontWeight: '700' }}>
              {item.status}
            </Typography>
          </View>
          <Typography variant="caption" color={colors.textSecondary}>
            {formatDate(trip.departure?.date)}
          </Typography>
        </View>

        <View style={styles.routeContainer}>
          <Typography variant="bodyMedium" style={styles.cityName}>{trip.from?.city}</Typography>
          <ArrowRight size={16} color={colors.textMuted} style={styles.routeArrow} />
          <Typography variant="bodyMedium" style={styles.cityName}>{trip.to?.city}</Typography>
        </View>

        <View style={styles.driverSection}>
          <Image
            source={{ uri: trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.fullName}` }}
            style={styles.driverAvatar}
          />
          <View style={styles.driverInfo}>
            <Typography variant="captionBold">{trip.driver?.fullName}</Typography>
            <View style={styles.ratingRow}>
              <Star size={12} color="#FBBF24" fill="#FBBF24" />
              <Typography variant="micro" color={colors.textSecondary} style={{ marginLeft: 4 }}>4.8</Typography>
            </View>
          </View>
          <Typography variant="bodyMedium" color={colors.primary}>{item.totalPrice} DZD</Typography>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate('ChatDetail', { otherUser: trip.driver })}
          >
            <MessageCircle size={18} color={colors.textSecondary} />
            <Typography variant="caption" color={colors.textSecondary} style={styles.actionText}>Contacter</Typography>
          </TouchableOpacity>

          {item.status === 'confirmed' && (
            <TouchableOpacity style={styles.actionBtn}>
              <XCircle size={18} color={colors.danger} />
              <Typography variant="caption" color={colors.danger} style={styles.actionText}>Annuler</Typography>
            </TouchableOpacity>
          )}

          {item.status === 'completed' && (
            <TouchableOpacity style={styles.actionBtn}>
              <Star size={18} color={colors.warning} />
              <Typography variant="caption" color={colors.warning} style={styles.actionText}>Évaluer</Typography>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={[styles.actionBtn, { marginLeft: 'auto' }]}>
            <ChevronRight size={20} color={colors.border} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Typography variant="sectionTitle">Mes Réservations</Typography>
        <View style={styles.tabBar}>
          {TABS.map((tab, index) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === index && styles.activeTab]}
              onPress={() => setActiveTab(index)}
            >
              <Typography
                variant="captionBold"
                color={activeTab === index ? colors.primary : colors.textSecondary}
              >
                {tab}
              </Typography>
              {activeTab === index && <View style={styles.indicator} />}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Container padding={0} style={{ flex: 1 }}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={filteredBookings}
            keyExtractor={(item, index) => (item?.id || index).toString()}
            renderItem={renderBookingItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={{ marginTop: 100 }}>
                <EmptyState
                  title="Aucune réservation"
                  subtitle="Vous n'avez pas de trajets dans cette catégorie."
                  actionLabel="Chercher un trajet"
                  onAction={() => navigation.navigate('Search')}
                />
              </View>
            }
          />
        )}
      </Container>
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
    backgroundColor: colors.backgroundCard,
    paddingHorizontal: spacing.xl,
    ...shadows.sm,
  },
  tabBar: {
    flexDirection: 'row',
    marginTop: spacing.lg,
  },
  tab: {
    paddingRight: spacing.xl,
    paddingVertical: spacing.md,
    position: 'relative',
  },
  activeTab: {},
  indicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: spacing.xl,
    height: 3,
    backgroundColor: colors.primary,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.huge,
  },
  card: {
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  routeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  cityName: {
    fontWeight: '700',
  },
  routeArrow: {
    marginHorizontal: spacing.md,
  },
  driverSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  driverAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.backgroundLight,
  },
  driverInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    gap: spacing.lg,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionText: {
    marginLeft: 6,
  },
});


export default TripsScreen;
