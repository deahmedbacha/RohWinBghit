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
import { colors as AppColors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';


import { bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useWebSocket } from '../../hooks/useWebSocket';

const { width } = Dimensions.get('window');
const TABS = ['À venir', 'Passés', 'Annulés'];

const TripsScreen = () => {
  const { colors, isDark } = useTheme();
  const [activeTab, setActiveTab] = useState(0);
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const D = useMemo(() => ({
    bg: colors.background,
    card: colors.surface,
    border: colors.border,
    text: colors.textPrimary,
    muted: colors.textSecondary,
    faint: colors.textMuted || 'rgba(0,0,0,0.4)',
    primary: colors.primary,
    itemBg: isDark ? colors.surfaceElevated : '#F8FAFC',
    shadow: isDark ? 'transparent' : 'rgba(70,201,107,0.1)',
  }), [colors, isDark]);

  const styles = useMemo(() => getStyles(D, isDark), [D, isDark]);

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
    else if (item.status === 'completed') { statusColor = D.muted; StatusIcon = History; statusLabel = "TERMINÉ"; }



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
            <View style={[styles.dateBadge, { backgroundColor: D.primary + '15' }]}>
              <Calendar size={14} color={D.primary} />
              <Typography variant="captionBold" color={D.primary} style={{ marginLeft: 6, textTransform: 'capitalize' }}>
                {formatDateDDMonth(trip.departure_time || trip.departure?.date || trip.departure_date) || "Date à venir"}
              </Typography>
            </View>


            <View style={[styles.statusBadge, { backgroundColor: statusColor + '15', borderColor: statusColor + '30' }]}>
              <StatusIcon size={12} color={statusColor} />
              <Typography variant="micro" color={statusColor} style={{ fontWeight: '800', marginLeft: 4 }}>
                {statusLabel}
              </Typography>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: D.primary + '15', borderColor: D.primary + '30' }]}>
              <Typography variant="micro" color={D.primary} style={{ fontWeight: '800' }}>

                {Number(item.totalPrice || 0).toFixed(0)} DA
              </Typography>
            </View>
          </View>

          {/* Body: Horaires & Villes */}
          <View style={styles.ticketBody}>
            {/* Départ (Gauche) */}
            <View style={{ flex: 1.2, alignItems: 'flex-start' }}>
              <Typography variant="h2" style={[styles.bigTime, { color: D.text }]}>
                {formatTimeHHmm(trip.departure?.time || trip.departure_time)}
              </Typography>

                <Typography variant="bodyBold" color={D.text} numberOfLines={1}>{trip.from?.city || trip.fromCity}</Typography>
                <Typography variant="micro" color={D.muted} numberOfLines={1}>{trip.from?.address || 'Départ'}</Typography>


            </View>

            {/* Connecteur Visuel (Centre) */}
            <View style={styles.connectorCenter}>
              <View style={[styles.durationTagSmall, { backgroundColor: D.primary + '15' }]}>
                <Typography variant="micro" color={D.primary} style={{ fontWeight: '800' }}>
                  {(() => {
                    const mins = trip.duration_minutes || trip.durationMinutes || trip.distance?.durationMinutes;
                    if (!mins) return '—';
                    const h = Math.floor(mins / 60);
                    const m = mins % 60;
                    return h > 0 ? `${h}h${m > 0 ? (m < 10 ? `0${m}` : m) : '00'}` : `${m}min`;
                  })()}
                </Typography>
              </View>
              <View style={styles.lineWrapper}>
                <View style={[styles.dotStart, { backgroundColor: D.border }]} />
                <View style={[styles.dashedConnector, { flex: 1, borderColor: D.border }]} />
                {trip?.waypoints && trip.waypoints.length > 0 && (
                  <View style={styles.waypointsDots}>
                    {trip.waypoints.map((_: any, i: number) => (
                      <View key={i} style={[styles.wpDotTiny, { backgroundColor: colors.warning }]} />
                    ))}
                  </View>
                )}
                <View style={[styles.dashedConnector, { flex: 1, borderColor: D.border }]} />
                <ArrowRight size={12} color={D.primary} />
              </View>

              {trip?.waypoints && trip.waypoints.length > 0 && (
                <Typography variant="micro" color={D.muted} style={{ marginTop: 2, fontSize: 9 }}>
                  {trip.waypoints.length} arrêt{trip.waypoints.length > 1 ? 's' : ''}
                </Typography>

              )}
            </View>

            {/* Arrivée (Droite) */}
            <View style={{ flex: 1.2, alignItems: 'flex-end' }}>
              <Typography variant="h2" style={[styles.bigTime, { color: D.text }]}>
                {(() => {
                  const arrRaw = trip.estimated_arrival || trip.estimatedArrival || trip.arrival?.time;
                  if (arrRaw) return formatTimeHHmm(arrRaw);

                  const depRaw = trip.departure?.time || trip.departure_time;
                  const mins = trip.duration_minutes || trip.durationMinutes || trip.distance?.durationMinutes;
                  if (depRaw && mins) {
                    return formatTimeHHmm(new Date(new Date(depRaw).getTime() + mins * 60000));
                  }
                  return '--:--';
                })()}
              </Typography>

              <Typography variant="bodyBold" color={D.text} numberOfLines={1}>{trip.to?.city || trip.toCity}</Typography>
              <Typography variant="micro" color={D.muted} numberOfLines={1} style={{ textAlign: 'right' }}>{trip.to?.address || "Arrivée"}</Typography>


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
              source={{ uri: trip.driver?.avatar_url || trip.driver?.avatarUrl || `https://ui-avatars.com/api/?name=${trip.driver?.fullName || 'Driver'}` }}
              style={styles.avatar}
            />
            <View style={{ marginLeft: 10 }}>
              <Typography variant="captionBold" color={D.text}>{trip.driver?.fullName || trip.driver?.first_name || 'Conducteur'}</Typography>
              <Typography variant="micro" color={D.muted}>{trip.vehicle?.model || trip.vehicle_model || 'Logan'}</Typography>


            </View>
          </View>

          <View style={styles.actionButtons}>
            {/* Chat Btn */}
            <TouchableOpacity
              style={styles.chatBtn}
              onPress={() => navigation.navigate('ChatDetail', { otherUser: trip.driver })}
            >
              <MessageCircle size={20} color={D.muted} />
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
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {/* Fond Global */}
      <Image
        source={require('../../Image/full_page_zellige_background_image.png')}
        style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.05 : 0.08 }]}
        contentFit="cover"
      />

      {/* Header Fixe */}
      <View style={styles.headerWrapper}>
        <BlurBox intensity={90} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />

        <View style={styles.header}>
          <Typography variant="sectionTitle" style={{ fontWeight: '800', color: D.text }}>Mes Voyages</Typography>
          <TouchableOpacity style={styles.filterBtn}>
            <Calendar size={20} color={D.text} />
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
                color={activeTab === index ? D.primary : D.faint}

              >
                {tab}
              </Typography>
              {activeTab === index && (
                <View style={[styles.indicator, { backgroundColor: D.primary }]} />
              )}

            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Liste */}
      <Container padding={0} style={{ flex: 1, backgroundColor: 'transparent' }}>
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

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: D.bg },

  headerWrapper: {
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    zIndex: 10,
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: D.border,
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
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: D.border,
    backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.5)',
  },

  tabContainer: { flexDirection: 'row', paddingHorizontal: spacing.xl },
  tab: { paddingRight: spacing.xl, paddingVertical: spacing.md, position: 'relative' },
  activeTab: {},

  // --- STYLES TICKET ---
  ticketContainer: {
    backgroundColor: D.card,
    borderRadius: radius.xl,
    marginBottom: spacing.lg,
    overflow: 'hidden', // Pour contenir tout
    borderWidth: 1,
    borderColor: D.border,
    shadowColor: D.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: isDark ? 0 : 0.15,
    shadowRadius: 10,
    elevation: isDark ? 0 : 5,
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
    letterSpacing: -0.5,
  },

  arrivalTime: {
    fontSize: 22,
    fontWeight: '800',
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
    borderStyle: 'dashed',
    borderRadius: 1,
    marginHorizontal: 4,
  },

  durationTagSmall: {
    // fontWeight: '800', // This is handled by Typography component
    // fontSize: 10, // This is handled by Typography component
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    marginBottom: 4,
    overflow: 'hidden',
  },

  dotStart: {
    width: 6, height: 6, borderRadius: 3,

  },
  waypointsDots: {
    flexDirection: 'row',
    gap: 3,
    marginHorizontal: 4,
  },
  wpDotTiny: {
    width: 4, height: 4, borderRadius: 2,
  },

  indicator: {
    position: 'absolute', bottom: 0, left: 0, right: spacing.xl,
    height: 3, borderRadius: 2
  },

  list: { padding: spacing.xl, paddingBottom: 120 },

  // --- SEPARATOR (Encoches) ---
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    height: 20,
    backgroundColor: D.card,
  },

  notchLeft: {
    width: 20, height: 20, borderRadius: 10,
    position: 'absolute', left: -10,
    backgroundColor: D.bg,
  },
  notchRight: {
    width: 20, height: 20, borderRadius: 10,
    position: 'absolute', right: -10,
    backgroundColor: D.bg,
  },

  dashedLine: {
    flex: 1, height: 1,
    borderWidth: 1,
    borderStyle: 'dashed', borderRadius: 1,
    marginHorizontal: 16,
    borderColor: D.border,
  },


  // --- BOTTOM ---
  ticketBottom: {
    padding: spacing.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: D.itemBg,
  },

  driverSection: {
    flexDirection: 'row', alignItems: 'center',
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    borderWidth: 2,
    borderColor: D.card,
  },

  actionButtons: {
    flexDirection: 'row', gap: 10,
  },
  chatBtn: {
    width: 40, height: 40, borderRadius: 20,
    borderWidth: 1,
    borderColor: D.border,
    backgroundColor: D.card,
    justifyContent: 'center', alignItems: 'center',
  },
  qrBtn: {
    flexDirection: 'row', alignItems: 'center',
    height: 40, paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: D.primary,
    ...shadows.md,
  },

});


export default TripsScreen;