import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Dimensions,
  Platform,
  Animated,
  StatusBar,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Menu,
  Bell,
  Navigation,
  Plus,
  Minus,
  ChevronRight,
  Car,
  MapPin,
  Home,
  Briefcase,
  Star as StarIcon,
  Bus,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Mapbox, { isMapboxAvailable } from '../../services/mapbox';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { useAuthStore } from '../../store/authStore';

const { width, height } = Dimensions.get('window');

const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const user = useAuthStore((state) => state.user);
  const insets = useSafeAreaInsets();

  const [mapCenter, setMapCenter] = useState<[number, number]>([3.0865, 36.7372]); // Alger

  const handleModeSelect = (mode: 'vtc' | 'voyage') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (mode === 'vtc') {
      navigation.navigate('VTC');
    } else {
      navigation.navigate('VoyageSearch');
    }
  };

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── MAP BACKGROUND ── */}
      <View style={StyleSheet.absoluteFill}>
        {isMapboxAvailable() ? (
          <Mapbox.MapView
            style={StyleSheet.absoluteFill}
            styleURL="mapbox://styles/mapbox/light-v11"
            logoEnabled={false}
            attributionEnabled={false}
            compassEnabled={false}
          >
            <Mapbox.Camera
              centerCoordinate={mapCenter}
              zoomLevel={13}
            />
            <Mapbox.UserLocation visible animated />
          </Mapbox.MapView>
        ) : (
          <Image
            source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBpymEvucO1m8C1eYJHY64QDesvfIu2ybJ5H2HoK5B-N3prkLgMBF7x8E2juvjt9u3YDdISiEIBfGMByL9953cuQ04fhri2-uHVSzxV242h3zJeISDKODaBUePSKV4Xz5JMV_8mTNM1amfTphqfuYac8N3G4CfP8K5jPGzwxLEed8jSDxg2M9NdRZLTiOeAfD5yJYx6v3zbsON_36xIJnw9B2w6RrtG3X6l43bXalnRYpLf_O9GLoSrk7thZv4m2ocfrE5sLxsQap8' }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        )}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.15)' }]} />
        <Image
          source={require('../../Image/background.png')}
          style={[StyleSheet.absoluteFill, { opacity: 0.35 }]}
          contentFit="cover"
        />
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(242,242,242,0.95)']}
          style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 400 }}
        />
      </View>

      {/* ── TOP HEADER ── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerIconBtn} onPress={() => navigation.openDrawer?.()}>
          <Menu size={24} color={colors.primary} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <View style={styles.pulseDot} />
          <Typography variant="bodyBold" color={colors.textPrimary} style={{ fontSize: 16 }}>RohWinBghit</Typography>
        </View>

        <TouchableOpacity style={styles.headerIconBtn} onPress={() => navigation.navigate('Messages')}>
          <Bell size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* ── MAP CONTROLS ── */}
      <View style={styles.mapControls}>
        <TouchableOpacity style={styles.mapControlBtn}>
          <Navigation size={22} color={colors.primary} />
        </TouchableOpacity>

        <View style={styles.zoomControls}>
          <TouchableOpacity style={[styles.mapControlBtn, styles.zoomBtnTop]}>
            <Plus size={22} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.zoomDivider} />
          <TouchableOpacity style={[styles.mapControlBtn, styles.zoomBtnBottom]}>
            <Minus size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── BOTTOM SHEET CONTENT ── */}
      <View style={[styles.bottomSheet, { paddingBottom: insets.bottom + 80 }]}>
        <View style={styles.sheetHandle} />

        <Typography variant="h3" color={colors.textPrimary} style={styles.sheetTitle}>
          Où souhaitez-vous aller ?
        </Typography>

        <View style={styles.cardsGrid}>
          {/* VTC CARD */}
          <TouchableOpacity
            style={styles.modeCard}
            activeOpacity={0.8}
            onPress={() => handleModeSelect('vtc')}
          >
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.95)', 'rgba(242, 242, 242, 0.85)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.cardGradient, { borderColor: 'rgba(70, 201, 107, 0.2)' }]}
            />
            <View style={styles.cardContent}>
              <View style={[styles.cardIconBox, { backgroundColor: colors.primary, shadowColor: colors.primary }]}>
                <Car size={32} color="white" />
              </View>
              <View style={styles.cardTexts}>
                <Typography variant="bodyBold" color={colors.textPrimary} style={{ fontSize: 18 }}>VTC (Ville)</Typography>
                <Typography variant="caption" color={colors.textSecondary}>Où allez-vous maintenant ?</Typography>
              </View>
              <ChevronRight size={20} color={colors.primary} />
            </View>
          </TouchableOpacity>

          {/* VOYAGE CARD */}
          <TouchableOpacity
            style={styles.modeCard}
            activeOpacity={0.8}
            onPress={() => handleModeSelect('voyage')}
          >
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.95)', 'rgba(242, 242, 242, 0.85)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.cardGradient, { borderColor: 'rgba(70, 201, 107, 0.2)' }]}
            />
            <View style={styles.cardContent}>
              <View style={[styles.cardIconBox, { backgroundColor: colors.primaryLight, shadowColor: colors.primary }]}>
                <Bus size={32} color={colors.primary} />
              </View>
              <View style={styles.cardTexts}>
                <Typography variant="bodyBold" color={colors.textPrimary} style={{ fontSize: 18 }}>Voyage (Wilaya)</Typography>
                <Typography variant="caption" color={colors.textSecondary}>Réserver un trajet inter-wilayas</Typography>
              </View>
              <ChevronRight size={20} color={colors.primary} />
            </View>
          </TouchableOpacity>
        </View>

        {/* QUICK ACCESS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickAccessScroll}
        >
          <TouchableOpacity style={styles.quickChip}>
            <Home size={18} color={colors.primary} />
            <Typography variant="captionBold" color={colors.textPrimary}>Maison</Typography>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickChip}>
            <Briefcase size={18} color={colors.primary} />
            <Typography variant="captionBold" color={colors.textPrimary}>Travail</Typography>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickChip}>
            <StarIcon size={18} color={colors.primary} />
            <Typography variant="captionBold" color={colors.textPrimary}>Favoris</Typography>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#F2F2F2',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    zIndex: 10,
  },
  headerIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    gap: 8,
    ...shadows.md,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#46C96B',
  },
  mapControls: {
    position: 'absolute',
    right: 20,
    bottom: 340,
    gap: 12,
    zIndex: 10,
  },
  mapControlBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
  },
  zoomControls: {
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    overflow: 'hidden',
    ...shadows.md,
  },
  zoomBtnTop: {
    borderRadius: 0,
    borderWidth: 0,
  },
  zoomBtnBottom: {
    borderRadius: 0,
    borderWidth: 0,
  },
  zoomDivider: {
    height: 1,
    backgroundColor: 'rgba(70, 201, 107, 0.1)',
    width: '60%',
    alignSelf: 'center',
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 12,
    paddingHorizontal: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    zIndex: 20,
    ...shadows.xl,
  },
  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(148, 163, 184, 0.3)',
    alignSelf: 'center',
    marginBottom: 24,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 24,
  },
  cardsGrid: {
    gap: 16,
  },
  modeCard: {
    height: 94,
    borderRadius: 20,
    overflow: 'hidden',
  },
  cardGradient: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderRadius: 20,
  },
  cardContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cardIconBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  cardTexts: {
    flex: 1,
    marginLeft: 16,
  },
  quickAccessScroll: {
    marginTop: 32,
    flexDirection: 'row',
    paddingBottom: 20,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    gap: 10,
    marginRight: 10,
    ...shadows.sm,
  },
});

export default HomeScreen;