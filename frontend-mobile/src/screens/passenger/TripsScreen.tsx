import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  Platform,
  Dimensions,
  Alert,
  StatusBar
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  Clock,
  QrCode,
  MessageCircle,
  ArrowRight,
  CheckCircle2,
  XCircle,
  History
} from 'lucide-react-native';
import { formatDateDDMonth, formatTimeHHmm } from '../../utils/date';
import { colors, spacing, radius, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useWebSocket } from '../../hooks/useWebSocket';

const { width } = Dimensions.get('window');
const TABS = ['À venir', 'Passés', 'Annulés'];

const TripsScreen = () => {
  const [activeTab, setActiveTab] = useState(0);
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const { data: bookings, isLoading, refetch } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: async () => {
      const res = await bookingsApi.getMyBookings();
      const data = res.data?.data || res.data;
      return Array.isArray(data) ? data : [];
    },
    enabled: !!user,
  });

  // Force refetch when screen gains focus
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  // --- REAL-TIME UPDATES ---
  const { connect } = useWebSocket({
    enabled: !!user,
    onMessage: (event, payload) => {
      if (event === 'booking:cancelled') {
        refetch();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        if (activeTab === 0) {
          Alert.alert(
            "Trajet Annulé",
            "Un de vos trajets a été annulé par le conducteur.",
            [{ text: "OK", onPress: () => setActiveTab(2) }]
          );
        }
      }
      if (event === 'booking:confirmed') {
        refetch();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      if (event === 'booking:new') {
        refetch();
      }
    }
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

  // --- COMPOSANT TICKET (INTERNE) ---
  const TicketCard = ({ item }: { item: any }) => {
    const trip = item.trip;
    if (!trip) return null;

    // Couleurs selon statut
    let statusColor: string = colors.success;
    let StatusIcon = CheckCircle2;
    let statusLabel = "CONFIRMÉ";

    if (item.status === 'pending') { statusColor = colors.warning; StatusIcon = Clock; statusLabel = "ATTENTE"; }
    else if (item.status === 'cancelled') { statusColor = colors.danger; StatusIcon = XCircle; statusLabel = "ANNULÉ"; }
    else if (item.status === 'completed') { statusColor = colors.textMuted; StatusIcon = History; statusLabel = "TERMINÉ"; }

    const isPast = activeTab !== 0;

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => navigation.navigate('Ticket', { bookingId: item.id })}
        style={[styles.ticketContainer, isPast && { opacity: 0.8 }]}
      >
        {/* --- PARTIE HAUTE (TRAJET) --- */}
        <View style={styles.ticketTop}>

          {/* Header: Date & Status */}
          <View style={styles.ticketHeader}>
            <View style={styles.dateBadge}>
              <Calendar size={14} color={colors.primary} />
              <Typography variant="captionBold" color={colors.primary} style={{ marginLeft: 6, textTransform: 'capitalize' }}>
                {formatDateDDMonth(trip.departure_time || trip.departure?.date || trip.departure_date) || "Date à venir"}
              </Typography>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: statusColor + '15', borderColor: statusColor + '30' }]}>
              <StatusIcon size={12} color={statusColor} />
              <Typography variant="micro" color={statusColor} style={{ fontWeight: '800', marginLeft: 4 }}>
                {statusLabel}
              </Typography>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '20' }]}>
              <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>
                {Number(item.totalPrice || 0).toFixed(2)} DA
              </Typography>
            </View>
          </View>

          {/* Body: Horaires & Villes */}
          <View style={styles.ticketBody}>
            {/* Départ (Gauche) */}
            <View style={{ flex: 1.2, alignItems: 'flex-start' }}>
              <Typography variant="h2" style={styles.bigTime}>
                {formatTimeHHmm(trip.departure?.time || trip.departure_time)}
              </Typography>
              <Typography variant="bodyBold" color={colors.textPrimary}>{trip.from?.city}</Typography>
              <Typography variant="micro" color={colors.textMuted}>{trip.from?.address || 'Départ'}</Typography>
            </View>

            {/* Connecteur Visuel (Centre) */}
            <View style={styles.connectorCenter}>
              <View style={styles.durationTagSmall}>
                <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>
                  {(() => {
                    const mins = trip.durationMinutes || trip.distance?.durationMinutes || trip.duration_minutes;
                    if (!mins) return '—';
                    const h = Math.floor(mins / 60);
                    const m = mins % 60;
                    return h > 0 ? `${h}h${m > 0 ? (m < 10 ? `0${m}` : m) : '00'}` : `${m}min`;
                  })()}
                </Typography>
              </View>
              <View style={styles.lineWrapper}>
                <View style={styles.dotStart} />
                <View style={[styles.dashedConnector, { flex: 1 }]} />
                {trip?.waypoints && trip.waypoints.length > 0 && (
                  <View style={styles.waypointsDots}>
                    {trip.waypoints.map((_: any, i: number) => (
                      <View key={i} style={styles.wpDotTiny} />
                    ))}
                  </View>
                )}
                <View style={[styles.dashedConnector, { flex: 1 }]} />
                <ArrowRight size={12} color={colors.primary} />
              </View>
              {trip?.waypoints && trip.waypoints.length > 0 && (
                <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2, fontSize: 9 }}>
                  {trip.waypoints.length} arrêt{trip.waypoints.length > 1 ? 's' : ''}
                </Typography>
              )}
            </View>

            {/* Arrivée (Droite) */}
            <View style={{ flex: 1.2, alignItems: 'flex-end' }}>
              <Typography variant="h2" style={[styles.bigTime, { color: colors.textMuted, fontSize: 26 }]}>
                {(() => {
                  const arrRaw = trip.estimatedArrival || trip.arrival?.time;
                  if (arrRaw) return formatTimeHHmm(arrRaw);

                  const depRaw = trip.departure?.time || trip.departure_time;
                  const mins = trip.durationMinutes || trip.distance?.durationMinutes || trip.duration_minutes;
                  if (depRaw && mins) {
                    return formatTimeHHmm(new Date(new Date(depRaw).getTime() + mins * 60000));
                  }
                  return '--:--';
                })()}
              </Typography>
              <Typography variant="bodyBold" color={colors.textPrimary}>{trip.to?.city}</Typography>
              <Typography variant="micro" color={colors.textMuted} style={{ textAlign: 'right' }}>{trip.to?.address || "Arrivée"}</Typography>
            </View>
          </View>
        </View>

        {/* --- SEPARATEUR "DÉCHIRABLE" (Encoches) --- */}
        <View style={styles.separatorContainer}>
          <View style={styles.notchLeft} />
          <View style={styles.dashedLine} />
          <View style={styles.notchRight} />
        </View>

        {/* --- PARTIE BASSE (CHAUFFEUR & ACTIONS) --- */}
        <View style={styles.ticketBottom}>
          <View style={styles.driverSection}>
            <Image
              source={{ uri: trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.fullName}` }}
              style={styles.avatar}
            />
            <View style={{ marginLeft: 10 }}>
              <Typography variant="captionBold">{trip.driver?.fullName}</Typography>
              <Typography variant="micro" color={colors.textMuted}>{trip.vehicle?.model || 'Logan'}</Typography>
            </View>
          </View>

          <View style={styles.actionButtons}>
            {/* Chat Btn */}
            <TouchableOpacity
              style={styles.chatBtn}
              onPress={() => navigation.navigate('ChatDetail', { otherUser: trip.driver })}
            >
              <MessageCircle size={20} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Billet Btn */}
            <TouchableOpacity
              style={styles.qrBtn}
              onPress={() => navigation.navigate('Ticket', { bookingId: item.id })}
            >
              <Typography variant="captionBold" color="#FFF" style={{ marginRight: 6 }}>Billet</Typography>
              <QrCode size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      {/* Fond Global */}
      <Image
        source={require('../../Image/full_page_zellige_background_image.png')}
        style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
        contentFit="cover"
      />

      {/* Header Fixe */}
      <View style={styles.headerWrapper}>
        <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
        <View style={styles.header}>
          <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Mes Voyages</Typography>
          <TouchableOpacity style={styles.filterBtn}>
            <Calendar size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          {TABS.map((tab, index) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === index && styles.activeTab]}
              onPress={() => { setActiveTab(index); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            >
              <Typography
                variant="bodyMedium"
                style={{ fontWeight: activeTab === index ? '800' : '600' }}
                color={activeTab === index ? colors.primary : colors.textMuted}
              >
                {tab}
              </Typography>
              {activeTab === index && (
                <View style={styles.indicator} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Liste */}
      <Container padding={0} style={{ flex: 1 }}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={filteredBookings}
            keyExtractor={(item, index) => (item?.id || index).toString()}
            renderItem={({ item }) => <TicketCard item={item} />}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={{ marginTop: 60 }}>
                <EmptyState
                  title={activeTab === 0 ? "Aucun voyage prévu" : "Historique vide"}
                  subtitle="Réservez votre prochain trajet dès maintenant."
                  actionLabel="Rechercher un trajet"
                  onAction={() => navigation.navigate('Home')}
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
    backgroundColor: '#FAFAFA', // Important pour que les encoches (notches) se fondent
  },
  headerWrapper: {
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    zIndex: 10,
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: colors.border + '30',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  filterBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.5)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  tabContainer: { flexDirection: 'row', paddingHorizontal: spacing.xl },
  tab: { paddingRight: spacing.xl, paddingVertical: spacing.md, position: 'relative' },
  activeTab: {},

  // --- STYLES TICKET ---
  ticketContainer: {
    backgroundColor: '#FFF',
    borderRadius: radius.xl,
    marginBottom: spacing.lg,
    ...shadows.lg, // Ombre portée douce
    overflow: 'hidden', // Pour contenir tout
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  ticketTop: {
    padding: spacing.lg,
    paddingBottom: spacing.md,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  dateBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.primary + '10',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: radius.full,
  },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: radius.full, borderWidth: 1,
  },
  ticketBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  bigTime: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  arrivalTime: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textMuted,
    marginTop: -2,
  },
  connectorCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: spacing.sm,
    justifyContent: 'center',
    paddingTop: 10,
  },
  lineWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    height: 10,
    marginTop: 2,
  },
  dashedConnector: {
    height: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: 1,
    marginHorizontal: 4,
  },
  durationTagSmall: {
    fontWeight: '800',
    fontSize: 10,
    backgroundColor: colors.primary + '10',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    marginBottom: 4,
    overflow: 'hidden',
  },
  dotStart: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: colors.border,
  },
  waypointsDots: {
    flexDirection: 'row',
    gap: 3,
    marginHorizontal: 4,
  },
  wpDotTiny: {
    width: 4, height: 4, borderRadius: 2,
    backgroundColor: colors.warning,
  },
  indicator: {
    position: 'absolute', bottom: 0, left: 0, right: spacing.xl,
    height: 3, backgroundColor: colors.primary, borderRadius: 2
  },
  list: { padding: spacing.xl, paddingBottom: 120 },

  // --- SEPARATOR (Encoches) ---
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    height: 20,
    backgroundColor: '#FFF',
  },
  notchLeft: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#FAFAFA',
    position: 'absolute', left: -10,
  },
  notchRight: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#FAFAFA',
    position: 'absolute', right: -10,
  },
  dashedLine: {
    flex: 1, height: 1,
    borderWidth: 1, borderColor: '#E2E8F0',
    borderStyle: 'dashed', borderRadius: 1,
    marginHorizontal: 16,
  },

  // --- BOTTOM ---
  ticketBottom: {
    padding: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  driverSection: {
    flexDirection: 'row', alignItems: 'center',
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    borderWidth: 2, borderColor: '#FFF',
  },
  actionButtons: {
    flexDirection: 'row', gap: 10,
  },
  chatBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E2E8F0',
    justifyContent: 'center', alignItems: 'center',
  },
  qrBtn: {
    flexDirection: 'row', alignItems: 'center',
    height: 40, paddingHorizontal: 16,
    backgroundColor: colors.primary, borderRadius: 20,
    ...shadows.md,
  },
});

export default TripsScreen;