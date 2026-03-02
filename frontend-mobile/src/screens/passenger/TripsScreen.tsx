import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  Platform,
  Dimensions
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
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
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing, radius, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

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
    let statusColor = colors.success;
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
              <Typography variant="captionBold" color={colors.primary} style={{ marginLeft: 6 }}>
                {(() => {
                  try {
                    return format(new Date(trip.departure.time), 'EEE d MMM', { locale: fr }).toUpperCase();
                  } catch (e) {
                    return 'DATE PROCHE';
                  }
                })()}
              </Typography>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: statusColor + '15', borderColor: statusColor + '30' }]}>
              <StatusIcon size={12} color={statusColor} />
              <Typography variant="micro" color={statusColor} style={{ fontWeight: '800', marginLeft: 4 }}>
                {statusLabel}
              </Typography>
            </View>
          </View>

          {/* Body: Horaires & Villes */}
          <View style={styles.ticketBody}>
            {/* Départ */}
            <View style={{ alignItems: 'flex-start' }}>
              <Typography variant="h2" style={styles.bigTime}>
                {trip.departure?.time ? format(new Date(trip.departure.time), 'HH:mm') : '08:00'}
              </Typography>
              <Typography variant="bodyBold" color={colors.textPrimary}>{trip.from?.city}</Typography>
              <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2 }}>Gare Agha</Typography>
            </View>

            {/* Connecteur Visuel */}
            <View style={styles.connector}>
              <Typography variant="micro" color={colors.textMuted} style={{ marginBottom: 4 }}>4h 30m</Typography>
              <View style={styles.line}>
                <View style={styles.dotStart} />
                <View style={styles.dotEnd} />
              </View>
              <ArrowRight size={14} color={colors.border} style={{ marginTop: 4 }} />
            </View>

            {/* Arrivée */}
            <View style={{ alignItems: 'flex-end' }}>
              <Typography variant="h2" style={styles.bigTime}>
                12:30
              </Typography>
              <Typography variant="bodyBold" color={colors.textPrimary}>{trip.to?.city}</Typography>
              <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2 }}>Centre ville</Typography>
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
              <Typography variant="caption" color={colors.primary} style={{ fontWeight: '700' }}>{item.totalPrice} DA</Typography>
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
  indicator: {
    position: 'absolute', bottom: 0, left: 0, right: spacing.xl,
    height: 3, backgroundColor: colors.primary, borderRadius: 2
  },
  list: { padding: spacing.xl, paddingBottom: 120 },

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
  },
  bigTime: {
    fontSize: 28, // Très grand pour l'heure
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 32,
  },
  connector: {
    alignItems: 'center',
    width: 80,
  },
  line: {
    width: '100%', height: 2, backgroundColor: '#E2E8F0',
    position: 'relative', borderRadius: 1,
  },
  dotStart: {
    position: 'absolute', left: 0, top: -3,
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#FFF', borderWidth: 2, borderColor: '#CBD5E1'
  },
  dotEnd: {
    position: 'absolute', right: 0, top: -3,
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: colors.primary, borderWidth: 2, borderColor: '#FFF'
  },

  // --- SEPARATOR (Encoches) ---
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    height: 20,
    backgroundColor: '#FFF',
    overflow: 'hidden', // Cache ce qui dépasse
  },
  notchLeft: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#FAFAFA', // DOIT MATCHER LE BACKGROUND DE L'ÉCRAN
    position: 'absolute', left: -10,
    // Ombre intérieure simulée (optionnel)
  },
  notchRight: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#FAFAFA', // DOIT MATCHER LE BACKGROUND DE L'ÉCRAN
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
    backgroundColor: '#F8FAFC', // Fond légèrement gris pour le bas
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