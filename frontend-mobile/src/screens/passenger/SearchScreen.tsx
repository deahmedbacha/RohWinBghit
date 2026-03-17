import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  FlatList,
  TextInput,
  Dimensions,
  Animated,
  Platform,
  Keyboard,
  ScrollView,
  SafeAreaView,
  Modal,
  Text,
  Alert
} from 'react-native';
import Mapbox, { isMapboxAvailable, MapboxCameraRef, reverseGeocode } from '../../services/mapbox';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import {
  MapPin, ArrowLeft, ArrowUpDown, ChevronRight,
  Calendar, Users, Search, X, Navigation, Plus, Minus
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { BlurView } from 'expo-blur';
import BlurBox from '../../components/common/BlurBox';
import * as Haptics from 'expo-haptics';

// Tes imports existants...
import { colors as defaultColors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';

import { wilayasApi } from '../../services/api';
import http from '../../services/http';
import { WILAYAS } from '../../constants/wilayas';
import { extractWilayaFromAddress } from '../../utils/extractWilaya';

// On retire Google Maps API au profit de Mapbox Directions
// EXPO_PUBLIC_MAPBOX_TOKEN est utilisé pour les services

const { width, height } = Dimensions.get('window');

const COLLAPSED_HEIGHT = Platform.OS === 'ios' ? 400 : 400;
const EXPANDED_HEIGHT = height * 0.85;

const ALGIERS: [number, number] = [3.0865, 36.7372];

const SearchScreen = () => {
  const navigation = useNavigation<any>();
  const { colors, isDark } = useTheme();
  const cameraRef = useRef<MapboxCameraRef>(null);

  // --- Dynamic Styles ---
  const D = useMemo(() => ({
    bg: colors.background,
    surface: colors.surface,
    primary: colors.primary,
    text: colors.textPrimary,
    muted: colors.textSecondary,
    border: colors.border,
    card: isDark ? colors.surfaceElevated : '#FFFFFF',
    shadow: isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.08)',
    inputBg: isDark ? colors.slateSoft : 'rgba(255, 255, 255, 0.45)',
    zelligeOpacity: isDark ? 0.05 : 0.08,
  }), [colors, isDark]);

  const styles = useMemo(() => getStyles(D, isDark), [D, isDark]);

  // --- States ---
  const [from, setFrom] = useState<any>(null);
  const [to, setTo] = useState<any>(null);
  const [date, setDate] = useState(new Date());
  const [seats, setSeats] = useState(1);

  // UI States
  const [mode, setMode] = useState<'collapsed' | 'expanded'>('collapsed');
  const [activeField, setActiveField] = useState<'from' | 'to' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Map State
  const [mapCenter, setMapCenter] = useState<[number, number]>(ALGIERS);
  const [currentLoc, setCurrentLoc] = useState<[number, number] | null>(null);
  const [routeGeometry, setRouteGeometry] = useState<any>(null);

  // Exact Place Search States (Mapbox)
  const [placesData, setPlacesData] = useState<any[]>([]);
  const [isFetchingPlaces, setIsFetchingPlaces] = useState(false);
  const [isRouteLoading, setIsRouteLoading] = useState(false);

  // Modals States
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [seatsModalVisible, setSeatsModalVisible] = useState(false);

  // Animation
  const panelHeight = useRef(new Animated.Value(COLLAPSED_HEIGHT)).current;

  // --- Data ---
  const { data: wilayasData, isLoading: isLoadingWilayas } = useQuery({
    queryKey: ['wilayas'],
    queryFn: async () => {
      const res = await wilayasApi.getAll();
      return res.data?.data || res.data;
    },
  });

  // Get user location on mount and pre-fill "From" field
  useEffect(() => {
    ; (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords: [number, number] = [loc.coords.longitude, loc.coords.latitude];
      setMapCenter(coords);
      setCurrentLoc(coords);
      
      // Pré-remplir la position de départ avec l'adresse exacte via Reverse Geocode
      const feature = await reverseGeocode(coords[0], coords[1]);
      let defaultFrom: any = {
        _isCurrentLocation: true,
        id: 'current-location',
        name: 'Ma position actuelle',
        subtitle: 'Utiliser mes coordonnées GPS',
        coordinates: coords,
        longitude: coords[0],
        latitude: coords[1],
      };

      if (feature) {
        const name = feature.place_name || feature.text || defaultFrom.name;
        const subtitle = feature.place_name || defaultFrom.subtitle;
        const fullAddress = [name, subtitle].filter(Boolean).join(', ').trim();
        const wilayaCode = extractWilayaFromAddress(fullAddress);

        defaultFrom = {
          ...defaultFrom,
          name: name.split(',')[0], // Affiche juste le quartier/ville comme nom
          subtitle: subtitle,       // Adresse complète en sous-titre
          context: feature.context,
          code: wilayaCode,
          wilayaCode: wilayaCode
        };
      }
      
      setFrom(prev => prev || defaultFrom);
    })();
  }, []);



  // --- Exact Places Fetcher ---
  useEffect(() => {
    if (searchQuery.length > 2) {
      setIsFetchingPlaces(true);
      const timer = setTimeout(async () => {
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(searchQuery)}.json?country=dz&access_token=${process.env.EXPO_PUBLIC_MAPBOX_TOKEN}`;
        try {
          const res = await fetch(url);
          const data = await res.json();
          setPlacesData(data.features || []);
        } catch (e) {
          console.error("Erreur Fetch Places :", e);
        } finally {
          setIsFetchingPlaces(false);
        }
      }, 500);
      return () => clearTimeout(timer);
    } else {
      setPlacesData([]);
      setIsFetchingPlaces(false);
    }
  }, [searchQuery]);

  const filteredWilayas = useMemo(() => {
    const results: any[] = [];

    // 0. Ajouter "Ma position actuelle" au début si la recherche n'est pas trop précise
    if (searchQuery.length < 3 && currentLoc) {
      results.push({
        _isCurrentLocation: true,
        id: 'current-location',
        name: 'Ma position actuelle',
        subtitle: 'Utiliser mes coordonnées GPS',
        coordinates: currentLoc,
      });
    }

    // 1. Résultats Mapbox (Lieux précis)
    const places = (placesData || []).map(p => ({
      _isPlace: true,
      id: p.id,
      name: p.text || p.place_name,
      subtitle: p.place_name,
      coordinates: p.center,
      context: p.context,
    }));

    // 2. Filtre les Wilayas locales
    const query = searchQuery.toLowerCase().trim();
    let locals: any[] = [];
    
    // On ne charge les wilayas que si l'utilisateur a commencé à taper
    if (query.length > 0) {
      const currentWilayas = (wilayasData && wilayasData.length > 0) ? wilayasData : WILAYAS;
      locals = currentWilayas.filter((w: any) =>
        (w.name && w.name.toLowerCase().includes(query)) ||
        (w.name_fr && w.name_fr.toLowerCase().includes(query)) ||
        (w.name_ar && (w.name_ar.includes(query) || (w.nameAr && w.nameAr.includes(query)))) ||
        (w.code && w.code.toString().includes(query))
      ).map((w: any) => ({
        ...w,
        _isWilaya: true,
        id: `wilaya-${w.code}`,
        name: w.name_fr || w.name,
        subtitle: `Wilaya ${w.code}`,
        coordinates: w.longitude && w.latitude ? [w.longitude, w.latitude] : null
      }));
    }

    if (searchQuery.length < 3) {
      return [...results, ...locals];
    }

    // Affiche les wilayas en priorité, on retire les résultats Mapbox qui sont de simples doublons de wilayas
    const filteredPlaces = places.filter(p => !locals.some(l => l.name.toLowerCase() === p.name.toLowerCase()));
    return [...results, ...locals, ...filteredPlaces];
  }, [wilayasData, searchQuery, placesData, currentLoc]);

  // --- Route Logic ---
  useEffect(() => {
    setRouteGeometry(null);
    if (!from || !to || !cameraRef.current) return;

    const lats = [from.latitude, to.latitude];
    const lngs = [from.longitude, to.longitude];
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    cameraRef.current.fitBounds(
      [maxLng, maxLat],
      [minLng, minLat],
      Platform.OS === 'ios' ? [120, 40, 420, 40] : [100, 40, 400, 40],
      1000
    );

    const fetchRoute = async () => {
      setIsRouteLoading(true);
      try {
        const res = await http.get('/rides/estimate', {
          params: {
            pickupLat: from.latitude,
            pickupLng: from.longitude,
            dropoffLat: to.latitude,
            dropoffLng: to.longitude
          }
        });
        const data = res.data?.data || res.data;
        const geo = data?.geometry;

        if (geo && from && to) {
          setRouteGeometry({
            type: 'Feature',
            geometry: {
              ...geo,
              coordinates: [
                [Number(from.longitude), Number(from.latitude)],
                ...(geo.coordinates ?? []),
                [Number(to.longitude), Number(to.latitude)]
              ]
            }
          });
        }
      } catch (err) {
        console.warn("[Search] Echec fetching estimate/route", err);
      } finally {
        setIsRouteLoading(false);
      }
    };

    fetchRoute();
  }, [from, to]);

  // Si juste un point est défini, on recentre la caméra
  useEffect(() => {
    if (from && !to && cameraRef.current) {
      cameraRef.current.setCamera({
        centerCoordinate: [from.longitude, from.latitude],
        zoomLevel: 14,
        animationDuration: 1000,
      });
    }
  }, [from]);

  // --- Handlers ---
  const handleFieldFocus = (field: 'from' | 'to') => {
    setActiveField(field);
    setMode('expanded');
    setSearchQuery('');

    Animated.spring(panelHeight, {
      toValue: EXPANDED_HEIGHT,
      useNativeDriver: false,
      friction: 8
    }).start();
  };

  const handleCloseSearch = () => {
    Keyboard.dismiss();
    setActiveField(null);
    setMode('collapsed');

    Animated.spring(panelHeight, {
      toValue: COLLAPSED_HEIGHT,
      useNativeDriver: false,
      friction: 8
    }).start();
  };

  const selectWilaya = async (item: any) => {
    let coords = item.coordinates;
    let name = item.name;
    let subtitle = item.subtitle;

    // 0. GPS / Current Location — resolve address via reverse geocode first
    if (item._isCurrentLocation && (name === 'Ma position actuelle' || !coords || (coords[0] === currentLoc?.[0] && coords[1] === currentLoc?.[1]))) {
      const finalCoords = currentLoc || coords;
      if (finalCoords) {
        const feature = await reverseGeocode(finalCoords[0], finalCoords[1]);
        if (feature) {
          name = feature.place_name || feature.text || name;
          subtitle = feature.place_name || subtitle;
          item.context = feature.context;
          coords = finalCoords;
        }
      }
    }

    // Build the full address string to pass to the utility
    const fullAddress = [name, subtitle, item.place_name, item.text]
      .filter(Boolean)
      .join(', ')
      .trim();

    // If wilaya is already set on the item (e.g. selected directly from wilayas list)
    // use it, otherwise extract from address string
    let wilayaCode: string | null =
      item._isWilaya && (item.code || item.wilayaCode)
        ? (item.code || item.wilayaCode)?.toString()
        : extractWilayaFromAddress(fullAddress);

    // Show friendly alert if no wilaya could be determined
    if (!wilayaCode) {
      Alert.alert(
        'Lieu non reconnu',
        'Ce lieu n\'est pas en Algérie ou n\'est pas reconnu. Veuillez choisir un autre lieu.',
        [{ text: 'OK' }]
      );
      return;
    }

    const finalItem = {
      ...item,
      name,
      subtitle,
      code: wilayaCode,
      wilayaCode,
      latitude: coords?.[1] || 36.75,
      longitude: coords?.[0] || 3.04,
    };

    if (activeField === 'from') {
      setFrom(finalItem);
      if (!to) setTimeout(() => handleFieldFocus('to'), 300);
      else handleCloseSearch();
    } else {
      setTo(finalItem);
      handleCloseSearch();
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) setDate(selectedDate);
  };

  const handleSearch = () => {
    navigation.navigate('SearchResults', {
      from,
      to,
      date: format(date, 'yyyy-MM-dd'),
      seats
    });
  };

  const isWeb = Platform.OS === 'web';

  return (
    <View style={styles.container}>
      {/* 1. MAP */}
      {!isWeb && isMapboxAvailable() ? (
        <Mapbox.MapView
          style={StyleSheet.absoluteFill}
          styleURL={isDark ? "mapbox://styles/mapbox/dark-v11" : "mapbox://styles/mapbox/streets-v12"}
          logoEnabled={false}
          attributionEnabled={false}
          compassEnabled={false}
        >
          <Mapbox.Camera
            ref={cameraRef}
            centerCoordinate={mapCenter}
            zoomLevel={14}
            animationDuration={0}
          />

          <Mapbox.UserLocation visible animated />

          {/* Route */}
          {routeGeometry && (
            <Mapbox.ShapeSource
              id="routeSource"
              key={JSON.stringify(routeGeometry.geometry?.coordinates || routeGeometry)}
              shape={routeGeometry}
            >
              <Mapbox.LineLayer
                id="routeFill"
                style={{
                  lineColor: D.primary,
                  lineWidth: 5,
                  lineJoin: 'round',
                  lineCap: 'round',
                  lineOpacity: 0.8,
                }}
              />
            </Mapbox.ShapeSource>
          )}

          {/* Marqueurs */}
          {from && (
            <Mapbox.PointAnnotation id="pickup" coordinate={[from.longitude, from.latitude]}>
              <View style={styles.marker}><Text style={{ fontSize: 28 }}>📍</Text></View>
            </Mapbox.PointAnnotation>
          )}
          {to && (
            <Mapbox.PointAnnotation id="dropoff" coordinate={[to.longitude, to.latitude]}>
              <View style={styles.marker}><Text style={{ fontSize: 28 }}>🏁</Text></View>
            </Mapbox.PointAnnotation>
          )}
        </Mapbox.MapView>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: D.bg, justifyContent: 'center', alignItems: 'center' }]}>
          <Typography variant="bodyMedium" style={{ marginTop: 16, color: D.text }}>
            {isWeb ? "Carte indisponible sur Web" : "Carte non disponible"}
          </Typography>
        </View>
      )}

      {/* Bouton Retour */}
      <TouchableOpacity style={styles.floatingBackBtn} onPress={() => navigation.goBack()}>
        <BlurBox intensity={90} tint="dark" style={StyleSheet.absoluteFill} />
        <ArrowLeft size={24} color="#FFF" />
      </TouchableOpacity>

      {/* 2. LE PANNEAU FLOTTANT */}
      <Animated.View style={[styles.bottomPanel, { height: panelHeight }]}>
        <View style={[styles.backgroundLayer, { backgroundColor: D.surface }]}>
          <Image
            source={require('../../Image/full_page_zellige_background_image.png')}
            style={{ ...StyleSheet.absoluteFillObject, opacity: D.zelligeOpacity }}
            contentFit="cover"
          />
        </View>

        <View style={styles.panelHandle} />

        <View style={styles.panelContent}>
          {/* Inputs Groupés */}
          <View style={[styles.inputsWrapper, { backgroundColor: D.inputBg, borderColor: D.border }]}>
            <View style={styles.inputsInner}>
              <TouchableOpacity style={styles.fieldRow} activeOpacity={0.7} onPress={() => handleFieldFocus('from')}>
                <View style={styles.fieldIconContainer}>
                  <View style={[styles.fieldDot, { borderColor: D.primary }]}>
                    <View style={[styles.fieldDotInner, { backgroundColor: D.primary }]} />
                  </View>
                </View>
                <View style={styles.fieldTextContent}>
                  <Typography variant="micro" color={D.primary} style={styles.fieldLabel}>POINT DE DÉPART</Typography>
                  {activeField === 'from' ? (
                    <TextInput
                      style={[styles.fieldInput, { color: D.text }]}
                      placeholder="D'où partez-vous ?"
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      autoFocus
                      placeholderTextColor={D.muted}
                    />
                  ) : (
                    <Typography variant="bodyMedium" style={[styles.fieldValue, { color: from ? D.text : D.muted }]}>
                      {from ? from.name : "D'où partez-vous ?"}
                    </Typography>
                  )}
                </View>
              </TouchableOpacity>

              <View style={styles.fieldSeparatorLayer}>
                <View style={[styles.separatorLine, { backgroundColor: D.border }]} />
                <TouchableOpacity
                  style={styles.swapRoundBtn}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); const temp = from; setFrom(to); setTo(temp); }}
                >
                  <ArrowUpDown size={18} color="#FFF" strokeWidth={2.5} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.fieldRow} activeOpacity={0.7} onPress={() => handleFieldFocus('to')}>
                <View style={styles.fieldIconContainer}>
                  <MapPin size={22} color={D.primary} fill={D.primary + '20'} />
                </View>
                <View style={styles.fieldTextContent}>
                  <Typography variant="micro" color={D.primary} style={styles.fieldLabel}>DESTINATION</Typography>
                  {activeField === 'to' ? (
                    <TextInput
                      style={[styles.fieldInput, { color: D.text }]}
                      placeholder="Où allez-vous ?"
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      autoFocus
                      placeholderTextColor={D.muted}
                    />
                  ) : (
                    <Typography variant="bodyMedium" style={[styles.fieldValue, { color: to ? D.text : D.muted }]}>
                      {to ? to.name : "Où allez-vous ?"}
                    </Typography>
                  )}
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* CONTENU DYNAMIQUE */}
          {mode === 'collapsed' ? (
            <View style={styles.collapsedContent}>
              <View style={styles.optionsGrid}>
                <TouchableOpacity style={[styles.glassChip, { backgroundColor: D.inputBg, borderColor: D.border }]} onPress={() => setShowDatePicker(true)}>
                  <Calendar size={20} color={D.primary} />
                  <Typography variant="bodyMedium" style={[styles.chipText, { color: D.text }]}>{format(date, 'd MMM', { locale: fr })}</Typography>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.glassChip, { backgroundColor: D.inputBg, borderColor: D.border }]} onPress={() => setSeatsModalVisible(true)}>
                  <Users size={20} color={D.primary} />
                  <Typography variant="bodyMedium" style={[styles.chipText, { color: D.text }]}>{seats} pers.</Typography>
                </TouchableOpacity>
              </View>
              <Button
                title="Rechercher"
                onPress={handleSearch}
                disabled={!from || !to}
                leftIcon={<Search size={22} color="#FFF" strokeWidth={2.5} />}
                size="lg"
                style={{ marginTop: 20 }}
              />
            </View>
          ) : (
            <View style={{ flex: 1, marginTop: spacing.md }}>
              <View style={styles.listHeader}>
                <Typography variant="captionBold" color={D.muted}>RÉSULTATS</Typography>
                <TouchableOpacity onPress={handleCloseSearch} style={{ padding: 4 }}>
                  <Typography variant="captionBold" color={D.primary}>FERMER</Typography>
                </TouchableOpacity>
              </View>
              {isLoadingWilayas || isFetchingPlaces ? (
                <View style={{ marginTop: 50, alignItems: 'center' }}><Typography variant="bodyMedium" color={D.muted}>Chargement...</Typography></View>
              ) : (
                <FlatList
                  data={filteredWilayas}
                  keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
                  keyboardShouldPersistTaps="always"
                  showsVerticalScrollIndicator={false}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ paddingBottom: 20 }}
                  ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 30 }}><Typography variant="body" color={D.muted}>Aucun lieu trouvé</Typography></View>}
                  renderItem={({ item }) => (
                    <TouchableOpacity style={[styles.resultItem, { borderBottomColor: D.border }]} onPress={() => selectWilaya(item)}>
                      <View style={[styles.resultIcon, { backgroundColor: item._isCurrentLocation ? D.primary + '15' : D.inputBg }]}>
                        {item._isCurrentLocation ? (
                          <Navigation size={18} color={D.primary} fill={D.primary} />
                        ) : (
                          <MapPin size={18} color={D.muted} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Typography variant="bodyMedium" style={{ fontWeight: '600', color: item._isCurrentLocation ? D.primary : D.text }}>
                          {item.name || item.name_fr}
                        </Typography>
                        <Typography variant="micro" color={D.muted}>{item.subtitle || `Wilaya ${item.code}`}</Typography>
                      </View>
                      <ChevronRight size={16} color={D.border} />
                    </TouchableOpacity>
                  )}
                />
              )}
            </View>
          )}
        </View>
      </Animated.View>

      {/* MODALS */}
      {showDatePicker && !isWeb && (
        <DateTimePicker value={date} mode="date" display="default" onChange={onDateChange} minimumDate={new Date()} />
      )}

      <Modal visible={seatsModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.popupCard, { backgroundColor: D.surface }]}>
            <Typography variant="sectionTitle" style={{ marginBottom: 20, color: D.text }}>Passagers</Typography>
            <View style={styles.counterRow}>
              <TouchableOpacity onPress={() => setSeats(Math.max(1, seats - 1))} style={[styles.roundBtn, { backgroundColor: D.inputBg, borderColor: D.border }]}>
                <Minus size={20} color={D.text} />
              </TouchableOpacity>
              <Typography variant="hero" color={D.primary} style={{ marginHorizontal: 30 }}>{seats}</Typography>
              <TouchableOpacity onPress={() => setSeats(Math.min(8, seats + 1))} style={[styles.roundBtn, { backgroundColor: D.inputBg, borderColor: D.border }]}>
                <Plus size={20} color={D.text} />
              </TouchableOpacity>
            </View>
            <Button title="Valider" onPress={() => setSeatsModalVisible(false)} style={{ marginTop: 30, width: '100%' }} />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const getStyles = (D: any, isDark: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: D.bg },
  floatingBackBtn: {
    position: 'absolute', top: 50, left: 20,
    width: 44, height: 44, borderRadius: 22, overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center', zIndex: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', ...shadows.md
  },
  marker: { alignItems: 'center', justifyContent: 'center' },
  bottomPanel: {
    position: 'absolute', bottom: 120, left: 16, right: 16,
    borderRadius: 40,
    backgroundColor: 'transparent',
    ...shadows.xl,
    borderWidth: 1.5, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.8)',
    zIndex: 99,
  },
  backgroundLayer: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 40,
    overflow: 'hidden',
  },
  panelHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: D.border,
    alignSelf: 'center', marginTop: 12
  },
  panelContent: { flex: 1, padding: 22, paddingTop: 20, paddingBottom: 30 },
  inputsWrapper: {
    borderRadius: 24,
    padding: 8,
    borderWidth: 1,
  },
  inputsInner: { gap: 0 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12 },
  fieldIconContainer: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  fieldDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  fieldDotInner: { width: 6, height: 6, borderRadius: 3 },
  fieldTextContent: { flex: 1, marginLeft: 12 },
  fieldLabel: { fontWeight: '900', opacity: 0.5, letterSpacing: 1, marginBottom: 2 },
  fieldInput: { fontSize: 17, fontWeight: '700', padding: 0 },
  fieldValue: { fontSize: 17, fontWeight: '700' },
  fieldSeparatorLayer: { height: 1, marginHorizontal: 40, position: 'relative', marginVertical: 4 },
  separatorLine: { height: 1, width: '100%', opacity: 0.4 },
  swapRoundBtn: {
    position: 'absolute', right: -28, top: -20,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: D.primary,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: D.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6,
    elevation: 4
  },
  resultItem: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    borderBottomWidth: 1,
  },
  resultIcon: {
    width: 40, height: 40, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginRight: 14
  },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  collapsedContent: { flex: 1, marginTop: 16 },
  optionsGrid: { flexDirection: 'row', gap: 12 },
  glassChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 14, borderRadius: 16,
    borderWidth: 1,
  },
  chipText: { marginLeft: 10, fontWeight: '800', fontSize: 15 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  popupCard: {
    width: '100%',
    padding: 30,
    borderRadius: 32,
    alignItems: 'center',
    ...shadows.xl,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 10
  },
  roundBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
  }
});

export default SearchScreen;
