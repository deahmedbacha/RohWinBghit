import React, { useState, useRef } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, MapPin, Calendar, ArrowUpDown, ShieldCheck, CheckCircle2, CircleDollarSign, ChevronRight } from 'lucide-react-native';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { Container } from '../../components/common/Container';
import { TripCard } from '../../components/trips/TripCard';
import { useAuthStore } from '../../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { tripsApi } from '../../services/api';

const { width } = Dimensions.get('window');

const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const user = useAuthStore(state => state.user);

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const swapAnim = useRef(new Animated.Value(0)).current;
  const swapToggle = useRef(0);

  // Fetch some recent trips for demonstration
  const { data: recentTrips } = useQuery({
    queryKey: ['recent-trips'],
    queryFn: async () => {
      const res = await tripsApi.search({ limit: 3 });
      return res.data.data;
    }
  });

  const handleSwap = () => {
    swapToggle.current = swapToggle.current === 0 ? 1 : 0;
    Animated.timing(swapAnim, {
      toValue: swapToggle.current,
      duration: 300,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    const temp = from;
    setFrom(to);
    setTo(temp);
  };

  const spin = swapAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const popularRoutes = [
    { from: 'Alger', to: 'Oran' },
    { from: 'Constantine', to: 'Annaba' },
    { from: 'Sétif', to: 'Alger' },
    { from: 'Tlemcen', to: 'Oran' },
  ];

  return (
    <View style={styles.mainContainer}>
      {/* 1. Header (Fixed) */}
      <View style={styles.header}>
        <View>
          <Typography variant="sectionTitle">Bonjour {user?.firstName} 👋</Typography>
          <Typography variant="body" color={colors.textSecondary}>Où allez-vous aujourd'hui ?</Typography>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
          <View style={styles.avatarContainer}>
            {user?.avatarUrl ? (
              <Image
                source={{ uri: user.avatarUrl }}
                style={styles.avatar}
                cachePolicy="memory-disk"
                contentFit="cover"
              />
            ) : (
              <View style={styles.placeholderAvatar}>
                <Typography color={colors.primary}>{user?.firstName?.[0]}</Typography>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* 2. Hero Search Card */}
        <View style={styles.searchCard}>
          <LinearGradient
            colors={colors.primaryGradient as [string, string]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.searchCardHero}
          >
            <Typography variant="cardTitle" color={colors.textWhite}>Trouver un trajet</Typography>
          </LinearGradient>

          <View style={styles.searchForm}>
            <View style={styles.inputWrapper}>
              <MapPin size={20} color={colors.primary} />
              <TouchableOpacity style={styles.inputField} onPress={() => navigation.navigate('Search')}>
                <Typography color={from ? colors.textPrimary : colors.textMuted}>
                  {from || 'Départ'}
                </Typography>
              </TouchableOpacity>
            </View>

            <View style={styles.divider}>
              <View style={styles.line} />
              <TouchableOpacity onPress={handleSwap} style={styles.swapBtn}>
                <Animated.View style={{ transform: [{ rotate: spin }] }}>
                  <ArrowUpDown size={20} color={colors.primary} />
                </Animated.View>
              </TouchableOpacity>
              <View style={styles.line} />
            </View>

            <View style={styles.inputWrapper}>
              <MapPin size={20} color={colors.primary} />
              <TouchableOpacity style={styles.inputField} onPress={() => navigation.navigate('Search')}>
                <Typography color={to ? colors.textPrimary : colors.textMuted}>
                  {to || 'Destination'}
                </Typography>
              </TouchableOpacity>
            </View>

            <View style={styles.chipRow}>
              <TouchableOpacity style={styles.dateChip}>
                <Calendar size={16} color={colors.textSecondary} />
                <Typography variant="caption" color={colors.textSecondary} style={styles.chipText}>
                  Aujourd'hui
                </Typography>
              </TouchableOpacity>
            </View>

            <Button
              title="Rechercher"
              onPress={() => navigation.navigate('SearchResults', { from, to })}
              style={styles.searchBtn}
              leftIcon={<Search size={20} color={colors.textWhite} />}
            />
          </View>
        </View>

        {/* 3. Popular Routes */}
        <View style={styles.section}>
          <Typography variant="bodyMedium" style={styles.sectionTitle}>Trajets populaires</Typography>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.popularScroll}>
            {popularRoutes.map((route, index) => (
              <TouchableOpacity
                key={index}
                style={styles.routeChip}
                onPress={() => {
                  setFrom(route.from);
                  setTo(route.to);
                }}
              >
                <Typography variant="captionBold" color={colors.primary}>
                  {route.from} → {route.to}
                </Typography>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* 4. Recent Trips */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Typography variant="bodyMedium">Trajets récents</Typography>
            <TouchableOpacity onPress={() => navigation.navigate('Search')}>
              <View style={styles.seeAll}>
                <Typography variant="captionBold" color={colors.primary}>Voir tout</Typography>
                <ChevronRight size={16} color={colors.primary} />
              </View>
            </TouchableOpacity>
          </View>

          <View style={styles.tripsList}>
            {recentTrips?.map((trip: any) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onPress={() => navigation.navigate('TripDetails', { tripId: trip.id })}
              />
            ))}
          </View>
        </View>

        {/* 5. Trust Section */}
        <View style={styles.trustSection}>
          <View style={styles.trustItem}>
            <View style={[styles.trustIcon, { backgroundColor: '#F0FDF4' }]}>
              <ShieldCheck size={24} color={colors.success} />
            </View>
            <Typography variant="micro" color={colors.textSecondary}>Sécurisé</Typography>
          </View>
          <View style={styles.trustItem}>
            <View style={[styles.trustIcon, { backgroundColor: '#EFF6FF' }]}>
              <CheckCircle2 size={24} color={colors.info} />
            </View>
            <Typography variant="micro" color={colors.textSecondary}>Vérifié</Typography>
          </View>
          <View style={styles.trustItem}>
            <View style={[styles.trustIcon, { backgroundColor: '#FFF7ED' }]}>
              <CircleDollarSign size={24} color={colors.warning} />
            </View>
            <Typography variant="micro" color={colors.textSecondary}>Prix fixe</Typography>
          </View>
        </View>

        <View style={styles.footerPadding} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: colors.backgroundLight,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.lg,
    backgroundColor: colors.backgroundCard,
    ...shadows.sm,
    zIndex: 10,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.primaryLight,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  placeholderAvatar: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: spacing.xxxl,
  },
  searchCard: {
    margin: spacing.xl,
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    ...shadows.lg,
  },
  searchCardHero: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  searchForm: {
    padding: spacing.xl,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    height: 50,
  },
  inputField: {
    flex: 1,
    marginLeft: spacing.md,
    height: '100%',
    justifyContent: 'center',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  swapBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: spacing.sm,
    ...shadows.sm,
  },
  chipRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  chipText: {
    marginLeft: 6,
  },
  searchBtn: {
    width: '100%',
  },
  section: {
    marginTop: spacing.md,
  },
  sectionTitle: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  popularScroll: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  routeChip: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tripsList: {
    paddingHorizontal: spacing.xl,
  },
  trustSection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: spacing.xl,
    marginHorizontal: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.xxl,
    ...shadows.sm,
  },
  trustItem: {
    alignItems: 'center',
  },
  trustIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  footerPadding: {
    height: spacing.huge,
  },
});

export default HomeScreen;
