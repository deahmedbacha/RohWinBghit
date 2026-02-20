import React from 'react';
import { View, StyleSheet, TouchableOpacity, Share, Image, ActivityIndicator, Text } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Container } from '../../components/common/Container';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { bookingsApi } from '../../services/api';

const TicketScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { bookingId } = route.params as any || {};

  const { data: booking, isLoading } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: async () => {
      const res = await bookingsApi.getById(bookingId);
      return res.data.data;
    },
    enabled: !!bookingId,
  });

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Mon billet RohWinBghit - Réservation BK-${bookingId?.slice(-6).toUpperCase() || '12345'}`,
      });
    } catch (error) {
      console.error(error);
    }
  };

  const statusColor = booking?.status === 'confirmed' ? colors.success : (booking?.status === 'pending' ? colors.warning : colors.danger);

  if (isLoading || !booking) {
    return (
      <View style={[styles.wrapper, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Container scrollable padding={0} style={styles.container}>
        {/* Custom Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Typography variant="cardTitle">Confirmation</Typography>
          <TouchableOpacity onPress={handleShare} style={styles.iconBtn}>
            <Ionicons name="share-social-outline" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Ticket Container */}
        <View style={styles.ticketWrapper}>
          <View style={styles.ticket}>
            {/* Status Section */}
            <View style={[styles.ticketHeader, { backgroundColor: statusColor }]}>
              <View style={styles.logoRow}>
                <Ionicons name="car" size={24} color={colors.textWhite} />
                <Typography variant="cardTitle" color={colors.textWhite}>RohWinBghit</Typography>
              </View>
              <View style={styles.statusBadge}>
                <Typography variant="micro" color={statusColor} style={{ fontWeight: 'bold' }}>CONFIRMÉ</Typography>
              </View>
            </View>

            <View style={styles.ticketContent}>
              {/* Route */}
              <View style={styles.routeRow}>
                <View style={{ flex: 1 }}>
                  <Typography variant="caption" color={colors.textMuted}>DÉPART</Typography>
                  <Typography variant="sectionTitle">{booking.trip?.from?.city || booking.trip?.from_city || "Ville"}</Typography>
                  <Typography variant="body" color={colors.primary} style={{ fontWeight: 'bold' }}>
                    {booking.trip?.departure?.time?.substring(0, 5) || "08:00"}
                  </Typography>
                </View>
                <View style={styles.routeIcon}>
                  <Ionicons name="arrow-forward" size={20} color={colors.textMuted} />
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Typography variant="caption" color={colors.textMuted}>ARRIVÉE</Typography>
                  <Typography variant="sectionTitle">{booking.trip?.to?.city || booking.trip?.to_city || "Ville"}</Typography>
                  <Typography variant="body" color={colors.primary} style={{ fontWeight: 'bold' }}>
                    {/* No Arrival time natively yet, placeholder or null */}
                    —
                  </Typography>
                </View>
              </View>

              {/* Perforation Divider */}
              <View style={styles.perforation}>
                <View style={styles.cutoutLeft} />
                <View style={styles.dashedLine} />
                <View style={styles.cutoutRight} />
              </View>

              {/* Details Grid */}
              <View style={styles.detailsGrid}>
                <View style={styles.detailItem}>
                  <Typography variant="caption" color={colors.textMuted}>DATE</Typography>
                  <Typography variant="bodyMedium">
                    {booking.trip?.departure?.date ? format(new Date(booking.trip.departure.date), 'd MMM yyyy', { locale: fr }) : '—'}
                  </Typography>
                </View>
                <View style={styles.detailItem}>
                  <Typography variant="caption" color={colors.textMuted}>PASSAGERS</Typography>
                  <Typography variant="bodyMedium">{booking.numSeats || booking.num_seats} Place(s)</Typography>
                </View>
                <View style={styles.detailItem}>
                  <Typography variant="caption" color={colors.textMuted}>CONDUCTEUR</Typography>
                  <Typography variant="bodyMedium">{booking.trip?.driver?.fullName || booking.trip?.driver?.firstName || "Chauffeur"}</Typography>
                </View>
                <View style={styles.detailItem}>
                  <Typography variant="caption" color={colors.textMuted}>PRIX TOTAL</Typography>
                  <Typography variant="bodyMedium" style={{ color: colors.primary }}>{booking.totalPrice || booking.total_price} DZD</Typography>
                </View>
              </View>

              {/* QR Section */}
              <View style={styles.qrContainer}>
                <View style={styles.qrBg}>
                  <QRCode
                    value={bookingId || "BOOKING_123456"}
                    size={140}
                    color={colors.dark}
                    backgroundColor="white"
                  />
                </View>
                <Typography variant="micro" color={colors.textMuted} style={styles.qrHint}>
                  Présentez ce code au conducteur lors du départ
                </Typography>
                <Typography variant="cardTitle" style={styles.bookingId}>BK-{bookingId?.slice(-6).toUpperCase() || '123456'}</Typography>
              </View>
            </View>
          </View>
        </View>

        {/* Action Section */}
        <View style={styles.actionSection}>
          <Typography variant="cardTitle" style={{ marginBottom: spacing.md }}>Contacter le conducteur</Typography>
          <View style={styles.actionGrid}>
            <TouchableOpacity style={styles.actionCard}>
              <View style={[styles.actionIcon, { backgroundColor: '#eff6ff' }]}>
                <Ionicons name="call" size={22} color="#3b82f6" />
              </View>
              <Typography variant="caption">Appeler</Typography>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard}>
              <View style={[styles.actionIcon, { backgroundColor: '#f0fdf4' }]}>
                <Ionicons name="chatbubble" size={22} color="#22c55e" />
              </View>
              <Typography variant="caption">Message</Typography>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard}>
              <View style={[styles.actionIcon, { backgroundColor: '#fef2f2' }]}>
                <Ionicons name="alert-circle" size={22} color={colors.danger} />
              </View>
              <Typography variant="caption" color={colors.danger}>Aide</Typography>
            </TouchableOpacity>
          </View>
          <Button
            title="Retour à l'accueil"
            onPress={() => navigation.navigate('Main')}
            variant="outline"
            style={{ marginTop: spacing.xl }}
          />
        </View>
        <View style={{ height: 40 }} />
      </Container>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: colors.backgroundLight,
  },
  container: {
    paddingHorizontal: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginTop: 40,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.backgroundCard,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.sm,
  },
  ticketWrapper: {
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  ticket: {
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.xxl,
    overflow: 'hidden',
  },
  ticketHeader: {
    padding: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusBadge: {
    backgroundColor: colors.backgroundCard,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  ticketContent: {
    padding: spacing.lg,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  routeIcon: {
    width: 40,
    alignItems: 'center',
  },
  perforation: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.md,
    marginHorizontal: -spacing.lg,
    position: 'relative',
  },
  cutoutLeft: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.backgroundLight,
    position: 'absolute',
    left: -12,
  },
  cutoutRight: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.backgroundLight,
    position: 'absolute',
    right: -12,
  },
  dashedLine: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: 1,
    height: 0,
    marginHorizontal: 20,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  detailItem: {
    width: '45%',
  },
  qrContainer: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  qrBg: {
    padding: spacing.md,
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  qrHint: {
    marginTop: spacing.md,
    textAlign: 'center',
  },
  bookingId: {
    marginTop: 8,
    letterSpacing: 2,
  },
  actionSection: {
    marginTop: spacing.xl,
    padding: spacing.md,
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.lg,
    ...shadows.sm,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionCard: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default TicketScreen;
