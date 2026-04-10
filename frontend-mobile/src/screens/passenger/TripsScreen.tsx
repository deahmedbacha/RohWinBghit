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
import { useNavigation, useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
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
import { differenceInMinutes } from 'date-fns';
import { colors as AppColors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Container } from '../../components/common/Container';
import { LoadingState, EmptyState } from '../../components/common/States';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';


import { bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useEffect } from 'react';
import { socketOn, socketOff } from '../../hooks/useSocket';
import { Card, Button as DSButton, Avatar, Badge, ListItem } from '../../components/index';

const { width } = Dimensions.get('window');
const TABS = ['À venir', 'Passés', 'Annulés'];

type TripsRouteParams = { initialTab?: 'upcoming' | 'past' | 'cancelled' };
const TAB_INDEX: Record<NonNullable<TripsRouteParams['initialTab']>, number> = {
  upcoming: 0,
  past: 1,
  cancelled: 2,
};

const TripsScreen = () => {
  const { colors, isDark } = useTheme();
  const route = useRoute<RouteProp<Record<string, TripsRouteParams>, string>>();
  const initialTab = route.params?.initialTab ? TAB_INDEX[route.params.initialTab] : 0;
  const [activeTab, setActiveTab] = useState(initialTab);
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

  // --- REAL-TIME UPDATES via Socket.IO singleton ---
  useEffect(() => {
    const handleBookingCancelled = (_payload: any) => {
      refetch();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      if (activeTab === 0) {
        Alert.alert(
          "Trajet Annulé",
          "Un de vos trajets a été annulé par le conducteur.",
          [{ text: "OK", onPress: () => setActiveTab(2) }]
        );
      }
    };
    const handleBookingConfirmed = (_payload: any) => {
      refetch();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };
    const handleBookingNew = (_payload: any) => { refetch(); };

    socketOn('booking:cancelled', handleBookingCancelled);
    socketOn('booking:confirmed', handleBookingConfirmed);
    socketOn('booking:new', handleBookingNew);
    return () => {
      socketOff('booking:cancelled', handleBookingCancelled);
      socketOff('booking:confirmed', handleBookingConfirmed);
      socketOff('booking:new', handleBookingNew);
    };
  }, [refetch, activeTab]);

  const filteredBookings = useMemo(() => {
    if (!bookings) return [];
    return bookings.filter((b: any) => {
      if (activeTab === 0) return b.status === 'confirmed' || b.status === 'pending';
      if (activeTab === 1) return b.status === 'completed';
      if (activeTab === 2) return b.status === 'cancelled';
      return true;
    });
  }, [bookings, activeTab]);

  // --- TICKET CARD COMPONENT ---
  const TicketCardUI = ({ item }: { item: any }) => {
    const trip = item.trip;
        if (!trip) return null;

        let statusVariant: any = 'success';
        let statusLabel = "CONFIRMÉ";

        if (item.status === 'pending') { statusVariant = 'warning'; statusLabel = "ATTENTE"; }
        else if (item.status === 'cancelled') { statusVariant = 'danger'; statusLabel = "ANNULÉ"; }
        else if (item.status === 'completed') { statusVariant = 'default'; statusLabel = "TERMINÉ"; }

        const isPast = activeTab !== 0;

        return (
            <Card
                variant={isPast ? "outlined" : "elevated"}
                style={{ marginBottom: spacing.lg, opacity: isPast ? 0.8 : 1, padding: 0, overflow: 'hidden' }}
                onPress={() => navigation.navigate('Ticket', { bookingId: item.id })}
            >
                {/* --- HEADER --- */}
                <View style={{ padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border + '20', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Calendar size={14} color={colors.primary} />
                        <Typography variant="captionBold" color={colors.primary} style={{ textTransform: 'capitalize' }}>
                            {formatDateDDMonth(trip.departure_time || trip.departure?.date) || "Date à venir"}
                        </Typography>
                    </View>
                    <Badge variant={statusVariant} label={statusLabel} />
                </View>

                {/* --- BODY --- */}
                <View style={{ padding: spacing.lg }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flex: 1 }}>
                            <Typography variant="h3" color={colors.textPrimary} style={{ fontWeight: '900' }}>
                                {formatTimeHHmm(trip.departure?.time || trip.departure_time)}
                            </Typography>
                            <Typography variant="bodyBold" color={colors.textPrimary} numberOfLines={1}>
                                {trip.from?.city || trip.departure?.cityName || "Départ"}
                            </Typography>
                        </View>

                        <View style={{ flex: 1, alignItems: 'center' }}>
                            <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.primary + '15', marginBottom: 4 }}>
                                <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>
                                    {(() => {
                                        const totalMinutes = trip.durationMinutes || trip.distance?.durationMinutes || trip.duration_minutes || 0;
                                        let duration = totalMinutes;

                                        if (duration === 0) {
                                            try {
                                                const start = new Date(trip.departure_time || trip.departure?.time);
                                                const end = new Date(trip.estimated_arrival || trip.estimatedArrival || trip.arrival?.time);
                                                if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
                                                    duration = Math.max(0, differenceInMinutes(end, start));
                                                }
                                            } catch (e) {
                                                duration = 0;
                                            }
                                        }

                                        const h = Math.floor(duration / 60);
                                        const m = duration % 60;
                                        return `${h}h ${m}m`;
                                    })()}
                                </Typography>
                            </View>
                            <ArrowRight size={16} color={colors.primary} />
                        </View>

                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                            <Typography variant="h3" color={colors.textPrimary} style={{ fontWeight: '900' }}>
                                {formatTimeHHmm(trip.arrival?.time || trip.estimatedArrival || trip.estimated_arrival)}
                            </Typography>
                            <Typography variant="bodyBold" color={colors.textPrimary} numberOfLines={1}>
                                {trip.to?.city || trip.arrival?.cityName || "Arrivée"}
                            </Typography>
                        </View>
                    </View>
                </View>

                {/* --- FOOTER --- */}
                <View style={{ flexDirection: 'row', padding: spacing.md, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: spacing.sm }}>
                        <Avatar uri={trip.driver?.avatarUrl} size="sm" />
                        <View style={{ flex: 1 }}>
                            <Typography variant="captionBold" color={colors.textPrimary} numberOfLines={1}>
                                {trip.driver?.fullName || 'Conducteur'}
                            </Typography>
                            <Typography variant="micro" color={colors.textSecondary} numberOfLines={1}>
                                {trip.vehicle?.model || trip.vehicle?.make ? `${trip.vehicle?.make || ''} ${trip.vehicle?.model || ''}`.trim() : 'Véhicule'}
                            </Typography>
                        </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, flexShrink: 0 }}>
                        <DSButton
                            label="Contact"
                            onPress={() => navigation.navigate('ChatDetail', { 
                                tripId: trip.id,
                                receiverId: trip.driver?.id || trip.driverId,
                                otherUserName: trip.driver?.firstName || trip.driver?.fullName || 'Conducteur',
                                otherUser: trip.driver 
                            })}
                            variant="ghost"
                            size="sm"
                            leftIcon={<MessageCircle size={16} color={colors.textSecondary} />}
                        />
                        <DSButton
                            label="Billet"
                            onPress={() => navigation.navigate('Ticket', { bookingId: item.id })}
                            size="sm"
                            leftIcon={<QrCode size={16} color="white" />}
                        />
                    </View>
                </View>
            </Card>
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
      <View style={[styles.headerWrapper, { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
        <BlurBox intensity={90} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />

        <View style={[styles.header, { borderBottomWidth: 0, borderBottomColor: 'transparent' }]}>
          <Typography variant="sectionTitle" color={colors.textPrimary} style={{ fontWeight: '800' }}>Mes Voyages</Typography>
          <TouchableOpacity style={{ width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surfaceElevated }}>
            <Calendar size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>


        {/* Tabs */}
        <View style={styles.tabContainer}>
          {TABS.map((tab, index) => (
            <TouchableOpacity
              key={tab}
              style={styles.tab}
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
                <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: colors.primary, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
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
            renderItem={({ item }) => <TicketCardUI item={item} />}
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
  container: { flex: 1 },
  headerWrapper: { paddingTop: Platform.OS === 'ios' ? 50 : 30, zIndex: 10, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  tabContainer: { flexDirection: 'row', paddingHorizontal: spacing.xl },
  tab: { paddingRight: spacing.xl, paddingVertical: spacing.md, position: 'relative' },
  list: { padding: spacing.xl, paddingBottom: 160 },
});


export default TripsScreen;