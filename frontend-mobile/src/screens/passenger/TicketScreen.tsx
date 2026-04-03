import React from 'react';
import { Share, ActivityIndicator, View, StyleSheet, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ArrowLeft, Share2, Car, MapPin, Calendar, Users, QrCode, ShieldCheck, Phone, MessageSquare, Info, Sparkles, X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import QRCode from 'react-native-qrcode-svg';
import { useQuery } from '@tanstack/react-query';
import { formatDateDDMonth, formatTimeHHmm } from '../../utils/date';
import { useTheme } from '../../context/ThemeContext';

// DS imports
import { Card, Button, Typography, Badge, Avatar } from '../../components/index';
import { spacing, radius, shadows, fontFamilies } from '../../constants/theme';

import { bookingsApi } from '../../services/api';
import { useSocket, socketOn, socketOff } from '../../hooks/useSocket';
import { useAuthStore } from '../../store/authStore';

const TicketScreen = () => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();

  const { bookingId } = route.params as any || {};

  const { user } = useAuthStore();
  const { data: booking, isLoading, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: async () => {
      const res = await bookingsApi.getById(bookingId);
      return res.data.data;
    },
    enabled: !!bookingId,
  });

  React.useEffect(() => {
    if (!user) return;

    const handleBookingUpdate = (payload: any) => {
      if (payload.bookingId === bookingId) {
        refetch();
        if (payload.status === 'cancelled' || payload.event === 'booking:cancelled') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    };

    socketOn('booking:cancelled', handleBookingUpdate);
    socketOn('booking:confirmed', handleBookingUpdate);

    return () => {
      socketOff('booking:cancelled', handleBookingUpdate);
      socketOff('booking:confirmed', handleBookingUpdate);
    };
  }, [user, bookingId]);

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await Share.share({
        message: `Mon billet RohWinBghit - Réservation BK-${bookingId?.slice(-6).toUpperCase() || '12345'}`,
      });
    } catch (error) {
      console.error(error);
    }
  };

  if (isLoading || !booking) {
    return (
      <View style={[styles.wrapper, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const { trip } = booking;
  const bookingCode = `BK-${bookingId?.slice(-6).toUpperCase() || '123456'}`;

  const getStatusVariant = (status: string): any => {
    switch (status) {
      case 'cancelled': return 'danger';
      case 'pending': return 'warning';
      default: return 'success';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'cancelled': return 'ANNULÉ';
      case 'pending': return 'EN ATTENTE';
      default: return 'CONFIRMÉ';
    }
  };

  return (
    <View style={styles.wrapper}>
      <LinearGradient
        colors={isDark ? ['#0F172A', '#1E293B', '#334155'] : [colors.primary, colors.primaryDark || '#349E55']}
        style={StyleSheet.absoluteFill}
      />

      <Image
        source={require('../../Image/full_page_zellige_background_image.png')}
        style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.1 : 0.05 }]}
        contentFit="cover"
        cachePolicy="memory-disk"
      />

      <View style={styles.ambientOverlay}>
        <Sparkles size={120} color={colors.primary + '10'} strokeWidth={0.5} style={styles.ambientIcon1} />
        <Sparkles size={80} color={colors.primaryLight + '10'} strokeWidth={0.5} style={styles.ambientIcon2} />
      </View>

      <View style={styles.mainContainer}>
        <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 60 : 40 }]}>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.goBack();
            }}
            style={styles.headerBtn}
          >
            <X size={24} color="white" />
          </TouchableOpacity>
          <Typography variant="bodyBold" color="white">VOTRE BILLET</Typography>

          <TouchableOpacity onPress={handleShare} style={styles.headerBtn}>
            <Share2 size={22} color="white" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Card variant="elevated" style={styles.ticketCard}>
            {/* Upper Part */}
            <View style={styles.ticketUpper}>
              <View style={styles.brandRow}>
                <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
                  <Car size={20} color="white" fill="white" />
                </View>
                <Typography variant="bodyBold" style={{ marginLeft: 10 }}>RohWinBghit</Typography>
                
                <Badge 
                  label={getStatusLabel(booking.status)} 
                  variant={getStatusVariant(booking.status)}
                  style={{ marginLeft: 'auto' }}
                />
              </View>

              <View style={styles.mainRouteRow}>
                <View style={styles.cityBlock}>
                  <View style={[styles.dateBadge, { backgroundColor: colors.surfaceElevated }]}>
                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>
                      {formatDateDDMonth(trip?.departure?.time || trip?.departure_time)}
                    </Typography>
                  </View>
                  <Typography variant="h1" style={styles.prominentTime}>
                    {formatTimeHHmm(trip?.departure?.time || trip?.departure_time)}
                  </Typography>
                  <Typography variant="h3" style={styles.cityNameSub}>{trip?.from?.city || 'Alger'}</Typography>
                  <Typography variant="caption" color={colors.textSecondary} numberOfLines={2}>{trip?.from?.address || 'Départ'}</Typography>
                </View>

                <View style={styles.routeConnectorLine}>
                  <View style={[styles.durationTagSmall, { backgroundColor: colors.surfaceElevated }]}>
                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>
                      {(() => {
                        const mins = trip?.durationMinutes || trip?.distance?.durationMinutes || trip?.duration_minutes;
                        if (!mins) return '—';
                        const h = Math.floor(mins / 60);
                        const m = mins % 60;
                        return h > 0 ? `${h}h${m > 0 ? (m < 10 ? `0${m}` : m) : '00'}` : `${m}min`;
                      })()}
                    </Typography>
                  </View>
                  <View style={[styles.dashedBase, { borderColor: colors.border }]} />
                </View>

                <View style={[styles.cityBlock, { alignItems: 'flex-end' }]}>
                  <Typography variant="h3" color={colors.textSecondary} style={styles.arrivalInfoTime}>
                    {formatTimeHHmm(trip?.arrival?.time || trip?.estimatedArrival)}
                  </Typography>
                  <Typography variant="h3" style={styles.cityNameSub}>{trip?.to?.city || 'Oran'}</Typography>
                  <Typography variant="caption" color={colors.textSecondary} style={{ textAlign: 'right' }} numberOfLines={2}>{trip?.to?.address || "Arrivée"}</Typography>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                <View style={styles.gridItem}>
                  <Typography variant="micro" color={colors.textSecondary}>DATE</Typography>
                  <Typography variant="bodyBold">
                    {formatDateDDMonth(trip?.departure?.date || trip?.departure_date)}
                  </Typography>
                </View>
                <View style={styles.gridItem}>
                  <Typography variant="micro" color={colors.textSecondary}>PLACE(S)</Typography>
                  <Typography variant="bodyBold">{booking.numSeats || 1} Siège(s)</Typography>
                </View>
                <View style={styles.gridItem}>
                  <Typography variant="micro" color={colors.textSecondary}>CONDUCTEUR</Typography>
                  <Typography variant="bodyBold">{trip?.driver?.firstName || 'Chauffeur'}</Typography>
                </View>
                <View style={styles.gridItem}>
                  <Typography variant="micro" color={colors.textSecondary}>PRIX</Typography>
                  <Typography variant="bodyBold" color={colors.primary}>{booking.totalPrice || 0} DZD</Typography>
                </View>
              </View>
            </View>

            <View style={styles.perforationContainer}>
              <View style={[styles.holeLeft, { backgroundColor: isDark ? colors.background : colors.primary }]} />
              <View style={[styles.dashedRibbon, { borderColor: colors.border }]} />
              <View style={[styles.holeRight, { backgroundColor: isDark ? colors.background : colors.primary }]} />
            </View>

            <View style={[styles.ticketLower, { backgroundColor: colors.surfaceElevated }]}>
              <View style={styles.qrShadowBox}>
                <QRCode
                  value={bookingId || 'TEST_CODE'}
                  size={150}
                  backgroundColor="white"
                  color="black"
                />
                {booking.status === 'cancelled' && (
                  <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center' }]}>
                    <View style={{ backgroundColor: colors.danger, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 10, transform: [{ rotate: '-15deg' }] }}>
                      <Typography variant="bodyBold" color="white">ANNULÉ</Typography>
                    </View>
                  </View>
                )}
              </View>
              <Typography variant="caption" color={colors.textTertiary} style={{ marginTop: 15 }}>
                Scanner ce code au moment du départ
              </Typography>
              <Card style={[styles.idBadge, { backgroundColor: colors.background }]}>
                <Typography variant="h3" style={styles.idText}>{bookingCode}</Typography>
              </Card>
            </View>
          </Card>
          {/* Action Cards */}
          <View style={styles.actionsContainer}>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.glassActionCard, { backgroundColor: colors.surface + '20', borderColor: colors.border }]}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
              >
                <View style={[styles.actionBadge, { backgroundColor: colors.info + '20' }]}>
                  <Phone size={22} color={colors.info} />
                </View>
                <Typography variant="micro" color="white" style={{ fontWeight: '700', marginTop: 8 }}>APPELER</Typography>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.glassActionCard, { backgroundColor: colors.surface + '20', borderColor: colors.border }]}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
              >
                <View style={[styles.actionBadge, { backgroundColor: colors.success + '20' }]}>
                  <MessageSquare size={22} color={colors.success} />
                </View>
                <Typography variant="micro" color="white" style={{ fontWeight: '700', marginTop: 8 }}>CHAT</Typography>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.glassActionCard, { backgroundColor: colors.surface + '20', borderColor: colors.border }]}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
              >
                <View style={[styles.actionBadge, { backgroundColor: colors.danger + '20' }]}>
                  <Info size={22} color={colors.danger} />
                </View>
                <Typography variant="micro" color="white" style={{ fontWeight: '700', marginTop: 8 }}>AIDE</Typography>
              </TouchableOpacity>
            </View>

            <Button
              label="Retour à l'Accueil"
              variant="secondary"
              fullWidth
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('Main');
              }}
              style={{ marginTop: 20 }}
            />

            <View style={styles.secureBottom}>
              <ShieldCheck size={14} color={colors.success} />
              <Typography variant="micro" color="white" style={{ marginLeft: 6, opacity: 0.7 }}>Réservation protégée par RohWinBghit Security</Typography>
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },

  ambientOverlay: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  ambientIcon1: {
    position: 'absolute',
    top: -20,
    right: -20,
  },
  ambientIcon2: {
    position: 'absolute',
    bottom: 100,
    left: -20,
  },
  mainContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    zIndex: 10,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: 60,
  },
  ticketCard: {
    borderRadius: 30,
    overflow: 'hidden',
    ...shadows.xl,
  },

  ticketUpper: {
    padding: spacing.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },


  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    marginLeft: 'auto',
  },

  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  mainRouteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
  },
  cityBlock: {
    flex: 3,
  },
  cityNameSub: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },

  prominentTime: {
    fontSize: 36,
    fontWeight: '900',
    lineHeight: 40,
    marginBottom: 2,
  },

  arrivalInfoTime: {
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 32,
    marginBottom: 2,
  },

  routeConnectorLine: {
    flex: 2,
    alignItems: 'center',
    marginHorizontal: 5,
    paddingTop: 10,
  },
  durationTagSmall: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    marginBottom: 5,
  },

  dashedBase: {
    width: '100%',
    height: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 1,
  },

  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  gridItem: {
    width: '45%',
  },
  gridValue: {
    fontWeight: '800',
    marginTop: 2,
  },
  perforationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 30,
    overflow: 'hidden',
  },
  holeLeft: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginLeft: -15,
  },
  holeRight: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: -15,
  },

  dashedRibbon: {
    flex: 1,
    height: 1,
    borderStyle: 'dashed',
    opacity: 0.5,
  },


  ticketLower: {
    padding: spacing.xl,
    alignItems: 'center',
  },


  qrShadowBox: {
    padding: 10,
    borderRadius: 20,
    ...shadows.md,
  },

  idBadge: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },

  idText: {
    letterSpacing: 4,
    fontWeight: '900',
  },

  actionsContainer: {
    marginTop: spacing.xxl,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  glassActionCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    padding: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  actionBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secureBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
    opacity: 0.6,
  },
  dateBadge: {
    alignSelf: 'flex-start',
  },

  dateBadgeText: {
    color: '#64748B',
    fontWeight: '700',
    fontSize: 10,
    textTransform: 'capitalize',
  },
});

export default TicketScreen;
