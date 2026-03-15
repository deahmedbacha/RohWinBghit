import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  Text
} from 'react-native';
import Mapbox, { isMapboxAvailable, MapboxCameraRef, reverseGeocode } from '../../services/mapbox';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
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
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { wilayasApi } from '../../services/api';
import http from '../../services/http';
import { WILAYAS } from '../../constants/wilayas';

// On retire Google Maps API au profit de Mapbox Directions
// EXPO_PUBLIC_MAPBOX_TOKEN est utilisé pour les services

const { width, height } = Dimensions.get('window');

const COLLAPSED_HEIGHT = Platform.OS === 'ios' ? 400 : 400;
const EXPANDED_HEIGHT = height * 0.85;

const ALGIERS: [number, number] = [3.0865, 36.7372];

const SearchScreen = () => {
  const navigation = useNavigation<any>();
  const cameraRef = useRef<MapboxCameraRef>(null);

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

  // Exact Place Search States (Google Places API)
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

  // Get user location on mount
  useEffect(() => {
    ; (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') return
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      const coords: [number, number] = [loc.coords.longitude, loc.coords.latitude]
      setMapCenter(coords)
      setCurrentLoc(coords)
    })()
  }, [])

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
      }, 500); // 500ms debounce
      return () => clearTimeout(timer);
    } else {
      setPlacesData([]);
      setIsFetchingPlaces(false);
    }
  }, [searchQuery]);
  const filteredWilayas = useMemo(() => {
    if (isLoadingWilayas) return [];

    const results: any[] = [];

    // 0. Ajouter "Ma position actuelle" au début si pas de recherche longue
    if (searchQuery.length < 2 && currentLoc) {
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
      name: p.place_name || p.text,
      subtitle: p.place_name,
      coordinates: p.center, // [lng, lat]
    }));

    // 2. Filtre les Wilayas locales
    const query = searchQuery.toLowerCase();
    const locals = (wilayasData || []).filter((w: any) =>
      (w.name && w.name.toLowerCase().includes(query)) ||
      (w.name_fr && w.name_fr.toLowerCase().includes(query)) ||
      (w.name_ar && w.name_ar.includes(query)) ||
      (w.code && w.code.toString().includes(query))
    ).map((w: any) => ({
      ...w,
      _isWilaya: true,
      id: `wilaya-${w.code}`,
      name: w.name_fr || w.name,
      subtitle: `Wilaya ${w.code}`,
      coordinates: w.longitude && w.latitude ? [w.longitude, w.latitude] : null
    }));

    // Fusion des listes : on montre les wilayas d'abord si la recherche est courte,
    // sinon on montre les résultats Mapbox plus précis en haut.
    if (searchQuery.length < 3) {
      return [...results, ...locals];
    }

    return [...results, ...places, ...locals.filter(l => !places.some(p => p.name.toLowerCase() === l.name.toLowerCase()))];
  }, [wilayasData, searchQuery, placesData, isLoadingWilayas, currentLoc]);

  // --- Logic : Focus sur le trajet (Zoom) et tracé de la route ---
  useEffect(() => {
    // Si on change l'un des points, on reset la route précédente
    setRouteGeometry(null);

    if (!from || !to || !cameraRef.current) return;

    // 1. Fit camera to bounds
    const lats = [from.latitude, to.latitude];
    const lngs = [from.longitude, to.longitude];
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    cameraRef.current.fitBounds(
      [maxLng, maxLat], // NorthEast
      [minLng, minLat], // SouthWest
      Platform.OS === 'ios' ? [120, 40, 420, 40] : [100, 40, 400, 40], // Padding to avoid overlap with UI
      1000
    );

    // 2. Fetch Route Geometry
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

        // Unwrapping response data properly
        const data = res.data?.data || res.data;
        const geo = data?.geometry;

        if (geo && from && to) {
          // Injection des points précis de départ/arrivée pour connecter les marqueurs à la route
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

    // Si on clique sur un champ déjà rempli, on met son nom exact ou nom de wilaya dans la recherche
    if (field === 'from' && from) {
      setSearchQuery(from.exact_name || from.name || from.name_fr || '');
    } else if (field === 'to' && to) {
      setSearchQuery(to.exact_name || to.name || to.name_fr || '');
    } else {
      setSearchQuery('');
    }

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

  const selectWilaya = async (location: any) => {
    let coords = location.coordinates;
    let code = location.code;
    let name = location.name;
    let subtitle = location.subtitle;

    // Si c'est "Ma position actuelle", on résout l'adresse
    if (location._isCurrentLocation && currentLoc) {
      coords = currentLoc;
      const feature = await reverseGeocode(coords[0], coords[1]);
      if (feature) {
        name = feature.place_name || feature.text || name;
        subtitle = feature.place_name || subtitle;
        location.context = feature.context;
      }
    }

    // Détection de Wilaya via contexte Mapbox
    if (location.context && Array.isArray(location.context)) {
      const region = location.context.find((ctx: any) => ctx.id.startsWith('region'));
      if (region) {
        const regionName = region.text.toLowerCase();
        // Check local WILAYAS first, then fallback to wilayasData if needed
        const matched = (wilayasData || WILAYAS).find((w: any) =>
          (w.name_fr && w.name_fr.toLowerCase() === regionName) ||
          (w.name && w.name.toLowerCase() === regionName)
        );
        if (matched) code = matched.code;
      }
    }

    // Fallback par texte
    if (!code && (location._isPlace || location._isCurrentLocation)) {
      const searchTerms = [name, subtitle].filter(Boolean).join(' ').toLowerCase();
      const matched = (wilayasData || WILAYAS).find((w: any) => {
          const wNameFr = (w.name_fr || w.name || '').toLowerCase();
          const wNameAr = w.name_ar || '';
          return (wNameFr && searchTerms.includes(wNameFr)) || (wNameAr && searchTerms.includes(wNameAr));
      });
      if (matched) code = matched.code;
    }

    if (!code) code = 16; // Default to Algiers

    const finalItem = {
      ...location,
      name,
      subtitle,
      code,
      wilayaId: typeof code === 'string' ? parseInt(code) : code,
      latitude: coords?.[1] || 36.75,
      longitude: coords?.[0] || 3.04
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
  // Traitement d'un clic sur la liste
  const handleSelectItem = async (item: any) => {
    await selectWilaya(item);
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) setDate(selectedDate);
  };

  const isWeb = Platform.OS === 'web';

  const handleSearch = () => {
    navigation.navigate('SearchResults', {
      from,
      to,
      date: format(date, 'yyyy-MM-dd'),
      seats
    });
  };

  return (
    <View style={styles.container}>

      {/* 1. MAP AVEC ROUTE ET MARQUEURS */}
      {!isWeb && isMapboxAvailable() ? (
        <Mapbox.MapView
          style={StyleSheet.absoluteFill}
          styleURL="mapbox://styles/mapbox/streets-v12"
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
                  lineColor: colors.primary, // Vert (couleur de l'app)
                  lineWidth: 5,
                  lineJoin: 'round',
                  lineCap: 'round',
                  lineOpacity: 0.8,
                }}
              />
            </Mapbox.ShapeSource>
          )}

          {/* Marqueur DÉPART */}
          {from && (
            <Mapbox.PointAnnotation id="pickup" coordinate={[from.longitude, from.latitude]}>
              <View style={styles.marker}><Text style={{ fontSize: 28 }}>📍</Text></View>
            </Mapbox.PointAnnotation>
          )}

          {/* Marqueur ARRIVÉE */}
          {to && (
            <Mapbox.PointAnnotation id="dropoff" coordinate={[to.longitude, to.latitude]}>
              <View style={styles.marker}><Text style={{ fontSize: 28 }}>🏁</Text></View>
            </Mapbox.PointAnnotation>
          )}
        </Mapbox.MapView>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' }]}>
          <Typography variant="bodyMedium" style={{ marginTop: 16 }}>
            {isWeb ? "Carte indisponible sur Web" : "Carte non disponible (Lancez en mode natif)"}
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
        {/* 1. Couche de fond blanc avec clipping des bords */}
        <View style={styles.backgroundLayer}>
          {/* 2. Motif Zellige par-dessus le fond blanc */}
          <Image
            source={require('../../Image/full_page_zellige_background_image.png')}
            style={{ ...StyleSheet.absoluteFillObject, opacity: 0.08 }}
            contentFit="cover"
          />
        </View>

        <View style={styles.panelHandle} />

        <View style={styles.panelContent}>
          {/* Inputs Groupés - Design Premium */}
          <View style={styles.inputsWrapper}>
            <View style={styles.inputsInner}>
              <TouchableOpacity style={styles.fieldRow} activeOpacity={0.7} onPress={() => handleFieldFocus('from')}>
                <View style={styles.fieldIconContainer}>
                  <View style={[styles.fieldDot, { borderColor: colors.primary }]}>
                    <View style={[styles.fieldDotInner, { backgroundColor: colors.primary }]} />
                  </View>
                </View>
                <View style={styles.fieldTextContent}>
                  <Typography variant="micro" style={styles.fieldLabel}>POINT DE DÉPART</Typography>
                  {activeField === 'from' ? (
                    <TextInput style={styles.fieldInput} placeholder="Alger, Centre-Ville" value={searchQuery} onChangeText={setSearchQuery} autoFocus placeholderTextColor={colors.textMuted} />
                  ) : (
                    <Typography variant="bodyMedium" style={[styles.fieldValue, !from && { color: colors.textMuted }]}>{from ? from.name : "D'où partez-vous ?"}</Typography>
                  )}
                </View>
              </TouchableOpacity>

              <View style={styles.fieldSeparatorLayer}>
                <View style={styles.separatorLine} />
                <TouchableOpacity style={styles.swapRoundBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); const temp = from; setFrom(to); setTo(temp); }}>
                  <ArrowUpDown size={18} color="#FFF" strokeWidth={2.5} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.fieldRow} activeOpacity={0.7} onPress={() => handleFieldFocus('to')}>
                <View style={styles.fieldIconContainer}>
                  <MapPin size={22} color={colors.primary} fill={colors.primary + '20'} />
                </View>
                <View style={styles.fieldTextContent}>
                  <Typography variant="micro" style={styles.fieldLabel}>DESTINATION</Typography>
                  {activeField === 'to' ? (
                    <TextInput style={styles.fieldInput} placeholder="Où allez-vous ?" value={searchQuery} onChangeText={setSearchQuery} autoFocus placeholderTextColor={colors.textMuted} />
                  ) : (
                    <Typography variant="bodyMedium" style={[styles.fieldValue, !to && { color: colors.textMuted }]}>{to ? to.name : "Où allez-vous ?"}</Typography>
                  )}
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* CONTENU DYNAMIQUE */}
          {mode === 'collapsed' ? (
            <View style={styles.collapsedContent}>
              <View style={styles.optionsGrid}>
                <TouchableOpacity style={styles.glassChip} onPress={() => setShowDatePicker(true)}>
                  <Calendar size={20} color={colors.primary} />
                  <Typography variant="bodyMedium" style={styles.chipText}>{format(date, 'd MMM', { locale: fr })}</Typography>
                </TouchableOpacity>
                <TouchableOpacity style={styles.glassChip} onPress={() => setSeatsModalVisible(true)}>
                  <Users size={20} color={colors.primary} />
                  <Typography variant="bodyMedium" style={styles.chipText}>{seats} pers.</Typography>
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
                <Typography variant="captionBold" color={colors.textMuted}>RÉSULTATS</Typography>
                <TouchableOpacity onPress={handleCloseSearch} style={{ padding: 4 }}>
                  <Typography variant="captionBold" color={colors.primary}>FERMER</Typography>
                </TouchableOpacity>
              </View>
              {isLoadingWilayas || isFetchingPlaces ? (
                <View style={{ marginTop: 50, alignItems: 'center' }}><Typography variant="bodyMedium">Chargement...</Typography></View>
              ) : (
                <FlatList
                  data={filteredWilayas}
                  keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
                  keyboardShouldPersistTaps="always"
                  showsVerticalScrollIndicator={false}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ paddingBottom: 20 }}
                  ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 30 }}><Typography variant="body" color={colors.textMuted}>Aucun lieu trouvé pour "{searchQuery}"</Typography></View>}
                  renderItem={({ item }) => (
                    <TouchableOpacity style={styles.resultItem} onPress={() => handleSelectItem(item)}>
                      <View style={[styles.resultIcon, item._isCurrentLocation && { backgroundColor: colors.primary + '15' }]}>
                        {item._isCurrentLocation ? (
                          <Navigation size={18} color={colors.primary} fill={colors.primary} />
                        ) : item._isPlace ? (
                          <Navigation size={18} color={colors.textSecondary} />
                        ) : (
                          <MapPin size={18} color={colors.textSecondary} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Typography variant="bodyMedium" style={{ fontWeight: '600', color: item._isCurrentLocation ? colors.primary : colors.textPrimary }}>{item.name || item.name_fr}</Typography>
                        <Typography variant="micro" color={colors.textMuted}>{item.subtitle || `Wilaya ${item.code}`}</Typography>
                      </View>
                      <ChevronRight size={16} color={colors.border} />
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

      {showDatePicker && isWeb && (
        <Modal visible={showDatePicker} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.popupCard}>
              <Typography variant="cardTitle" style={{ marginBottom: spacing.lg }}>Sélectionner une date</Typography>
              <Typography variant="bodyMedium" color={colors.textSecondary} style={{ marginBottom: spacing.xl, textAlign: 'center' }}>
                Le sélecteur de date n'est pas disponible sur le Web.
              </Typography>
              <Button title="Ok" onPress={() => setShowDatePicker(false)} style={{ width: '100%' }} />
            </View>
          </View>
        </Modal>
      )}

      <Modal visible={seatsModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.popupCard}>
            <Typography variant="sectionTitle" style={{ marginBottom: 20 }}>Passagers</Typography>
            <View style={styles.counterRow}>
              <TouchableOpacity onPress={() => setSeats(Math.max(1, seats - 1))} style={styles.roundBtn}><Minus size={20} color="#000" /></TouchableOpacity>
              <Typography variant="hero" color={colors.primary} style={{ marginHorizontal: 30 }}>{seats}</Typography>
              <TouchableOpacity onPress={() => setSeats(Math.min(8, seats + 1))} style={styles.roundBtn}><Plus size={20} color="#000" /></TouchableOpacity>
            </View>
            <Button title="Valider" onPress={() => setSeatsModalVisible(false)} style={{ marginTop: 30, width: '100%' }} />
          </View>
        </View>
      </Modal>
    </View>
  );
};

// --- STYLES "GPS" ---
const mapStyle = [
  { "elementType": "geometry", "stylers": [{ "color": "#f5f5f5" }] },
  { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#ffffff" }] },
  { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#c9c9c9" }] },
  { "featureType": "poi", "stylers": [{ "visibility": "off" }] } // Cache les commerces pour cleaner la carte
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  floatingBackBtn: {
    position: 'absolute', top: 50, left: 20,
    width: 44, height: 44, borderRadius: 22, overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center', zIndex: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', ...shadows.md
  },
  // MARKERS PERSO
  marker: { alignItems: 'center', justifyContent: 'center' },
  // PANNEAU
  bottomPanel: {
    position: 'absolute', bottom: 120, left: 16, right: 16,
    borderRadius: 40,
    backgroundColor: 'transparent',
    ...shadows.xl,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)',
    zIndex: 99,
  },
  backgroundLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 40,
    overflow: 'hidden',
  },
  panelHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1',
    alignSelf: 'center', marginTop: 12
  },
  panelContent: { flex: 1, padding: 22, paddingTop: 20, paddingBottom: 30 },

  // INPUTS LOOK GPS (Mockup style)
  inputsWrapper: {
    backgroundColor: 'rgba(255, 255, 255, 0.45)', // Verre givré interne
    borderRadius: 24,
    padding: 8,
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  inputsInner: { gap: 0 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12 },
  fieldIconContainer: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  fieldDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  fieldDotInner: { width: 6, height: 6, borderRadius: 3 },
  fieldTextContent: { flex: 1, marginLeft: 12 },
  fieldLabel: { color: colors.primary, fontWeight: '900', opacity: 0.5, letterSpacing: 1, marginBottom: 2 },
  fieldInput: { fontSize: 17, fontWeight: '700', color: colors.textPrimary, padding: 0 },
  fieldValue: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },

  fieldSeparatorLayer: { height: 1, marginHorizontal: 40, position: 'relative', marginVertical: 4 },
  separatorLine: { height: 1, width: '100%', backgroundColor: colors.border, opacity: 0.4 },
  swapRoundBtn: {
    position: 'absolute', right: -28, top: -20,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.primary,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6,
    elevation: 4
  },

  // LISTE
  resultItem: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)'
  },
  resultIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F1F5F9',
    justifyContent: 'center', alignItems: 'center', marginRight: 14
  },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },

  // OPTIONS (Chips)
  collapsedContent: { flex: 1, marginTop: 16 },
  optionsGrid: { flexDirection: 'row', gap: 12 },
  glassChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.45)', paddingVertical: 14, borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.6)'
  },
  chipText: { marginLeft: 10, fontWeight: '800', color: '#334155', fontSize: 15 },


  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  popupCard: {
    width: '100%',
    backgroundColor: '#fff',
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
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  }
});

export default SearchScreen;
