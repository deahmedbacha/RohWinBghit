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
  Modal
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, MapViewDirections } from '../../components/common/MapView';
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

// 🔑 TA CLÉ GOOGLE MAPS ICI (Indispensable pour le tracé de la route)
const GOOGLE_MAPS_APIKEY = 'AIzaSyCGEBSpyaoyttiF6mbgtjF1d21JWw54vAg';

const { width, height } = Dimensions.get('window');

const COLLAPSED_HEIGHT = Platform.OS === 'ios' ? 400 : 400;
const EXPANDED_HEIGHT = height * 0.85;

const INITIAL_REGION = {
  latitude: 36.7525,
  longitude: 3.0420,
  latitudeDelta: 5.0,
  longitudeDelta: 5.0,
};

const SearchScreen = () => {
  const navigation = useNavigation<any>();
  const mapRef = useRef<any>(null);

  // --- States ---
  const [from, setFrom] = useState<any>(null);
  const [to, setTo] = useState<any>(null);
  const [date, setDate] = useState(new Date());
  const [seats, setSeats] = useState(1);

  // UI States
  const [mode, setMode] = useState<'collapsed' | 'expanded'>('collapsed');
  const [activeField, setActiveField] = useState<'from' | 'to' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Exact Place Search States (Google Places API)
  const [placesData, setPlacesData] = useState<any[]>([]);
  const [isFetchingPlaces, setIsFetchingPlaces] = useState(false);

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
      return res.data.data; // Assure-toi que chaque wilaya a { latitude, longitude }
    },
  });

  // --- Exact Places Fetcher ---
  useEffect(() => {
    if (searchQuery.length > 2) {
      setIsFetchingPlaces(true);
      const timer = setTimeout(async () => {
        const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(searchQuery)}&key=${GOOGLE_MAPS_APIKEY}&language=fr&components=country:dz`;
        try {
          const res = await fetch(url);
          const data = await res.json();

          if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
            console.error("Erreur Google Places :", data.error_message || data.status);
          }

          setPlacesData(data.predictions || []);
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
    if (!wilayasData) return [];
    if (!searchQuery) return wilayasData; // Affiche les wilayas par défaut

    // 1. Si on a des lieux exacts trouvés via Google
    if (placesData.length > 0) {
      return placesData.map(p => ({
        _isPlace: true,
        place_id: p.place_id,
        name: p.structured_formatting?.main_text || p.description,
        subtitle: p.structured_formatting?.secondary_text || 'Algérie',
      }));
    }

    // 2. Sinon, on limite aux wilayas qui matchent le nom
    const query = searchQuery.toLowerCase();
    return wilayasData.filter((w: any) =>
      (w.name && w.name.toLowerCase().includes(query)) ||
      (w.name_ar && w.name_ar.includes(query)) ||
      (w.code && w.code.toString().includes(query))
    );
  }, [wilayasData, searchQuery, placesData]);

  // --- Logic : Focus sur le trajet (Zoom) ---
  useEffect(() => {
    // Si on a les deux points, on zoom pour montrer le trajet
    if (from && to && mapRef.current) {
      mapRef.current.fitToCoordinates([
        { latitude: from.latitude, longitude: from.longitude },
        { latitude: to.latitude, longitude: to.longitude },
      ], {
        edgePadding: { top: 100, right: 50, bottom: 350, left: 50 }, // Bottom élevé pour ne pas cacher sous le panneau
        animated: true,
      });
    }
    // Si on a juste le départ, on zoom dessus
    else if (from && mapRef.current) {
      mapRef.current.animateToRegion({
        latitude: from.latitude,
        longitude: from.longitude,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      }, 1000);
    }
  }, [from, to]);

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

  const selectWilaya = (location: any) => {
    if (activeField === 'from') {
      setFrom(location);
      if (!to) setTimeout(() => handleFieldFocus('to'), 300); // Auto-jump
      else handleCloseSearch();
    } else {
      setTo(location);
      handleCloseSearch();
    }
  };

  // Traitement d'un clic sur la liste
  const handleSelectItem = async (item: any) => {
    if (item._isPlace) {
      // Récupération des Coordonnées GPS du lieu exact
      try {
        const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${item.place_id}&key=${GOOGLE_MAPS_APIKEY}&fields=geometry,address_component,name`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.result) {
          const { lat, lng } = data.result.geometry.location;
          let matchedWilaya = wilayasData?.[0]; // Fallback au cas-où

          // Trouver la wilaya parente pour que le backend (fromWilayaId) fonctionne !
          const adminComp = data.result.address_components?.find((c: any) => c.types.includes('administrative_area_level_1'));
          if (adminComp) {
            const wilayaName = adminComp.long_name.replace('Province', '').trim();
            const found = wilayasData?.find((w: any) => w.name.toLowerCase().includes(wilayaName.toLowerCase()) || wilayaName.toLowerCase().includes(w.name.toLowerCase()));
            if (found) matchedWilaya = found;
          }

          selectWilaya({
            ...matchedWilaya, // code wilaya inclus
            exact_name: item.name,
            name: item.name,
            latitude: lat,
            longitude: lng,
          });
        }
      } catch (e) { console.log("Place details error", e); }
    } else {
      // Standard Wilaya selection
      const location = {
        ...item,
        latitude: item.coordinates?.latitude || item.latitude || 36.75,
        longitude: item.coordinates?.longitude || item.longitude || 3.04
      };
      selectWilaya(location);
    }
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
      {!isWeb ? (
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={INITIAL_REGION}
          provider={PROVIDER_GOOGLE}
          customMapStyle={mapStyle} // Style gris épuré
        >
          {/* Marqueur DÉPART (Vert ou Primaire) */}
          {from && (
            <Marker
              coordinate={{ latitude: from.latitude, longitude: from.longitude }}
              title={from.name}
              identifier="origin"
            >
              <View style={[styles.markerPin, { backgroundColor: colors.primary }]}>
                <View style={styles.markerDot} />
              </View>
            </Marker>
          )}

          {/* Marqueur ARRIVÉE (Rouge ou Secondaire) */}
          {to && (
            <Marker
              coordinate={{ latitude: to.latitude, longitude: to.longitude }}
              title={to.name}
              identifier="destination"
            >
              <View style={[styles.markerPin, { backgroundColor: colors.secondary }]}>
                <MapPin size={12} color="#FFF" />
              </View>
            </Marker>
          )}

          {/* LE TRACÉ DE LA ROUTE (Ligne bleue GPS) */}
          {from && to && (
            <MapViewDirections
              origin={{ latitude: from.latitude, longitude: from.longitude }}
              destination={{ latitude: to.latitude, longitude: to.longitude }}
              apikey={GOOGLE_MAPS_APIKEY} // Nécessaire pour suivre la route
              strokeWidth={4}
              strokeColor={colors.primary}
              lineDashPattern={[0]}
              onError={(errorMessage) => {
                console.log("Erreur Directions API:", errorMessage);
              }}
            />
          )}
        </MapView>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' }]}>
          <MapPin size={48} color={colors.primary} />
          <Typography variant="bodyMedium" style={{ marginTop: 16 }}>Carte indisponible sur Web</Typography>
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
              <TouchableOpacity style={styles.searchButton3D} onPress={handleSearch} disabled={!from || !to}>
                <LinearGradient colors={[colors.primary, '#A33B53']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.searchGradient}>
                  <Search size={22} color="#FFF" strokeWidth={2.5} />
                  <Typography variant="body" style={styles.searchBtnText}>Rechercher</Typography>
                </LinearGradient>
              </TouchableOpacity>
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
                  keyExtractor={(item, index) => item.place_id || item.code?.toString() || index.toString()}
                  keyboardShouldPersistTaps="always"
                  showsVerticalScrollIndicator={false}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ paddingBottom: 20 }}
                  ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 30 }}><Typography variant="body" color={colors.textMuted}>Aucun lieu trouvé pour "{searchQuery}"</Typography></View>}
                  renderItem={({ item }) => (
                    <TouchableOpacity style={styles.resultItem} onPress={() => handleSelectItem(item)}>
                      <View style={styles.resultIcon}>{item._isPlace ? <Navigation size={18} color={colors.textSecondary} /> : <MapPin size={18} color={colors.textSecondary} />}</View>
                      <View style={{ flex: 1 }}>
                        <Typography variant="bodyMedium" style={{ fontWeight: '600' }}>{item.name || item.name_fr}</Typography>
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
  markerPin: {
    width: 32, height: 32, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 3, borderColor: '#FFF', ...shadows.md
  },
  markerDot: {
    width: 10, height: 10, borderRadius: 10, backgroundColor: '#FFF'
  },
  // PANNEAU
  bottomPanel: {
    position: 'absolute', bottom: 100, left: 16, right: 16,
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

  // SEARCH BUTTON
  searchButton3D: {
    marginTop: 20, borderRadius: 20,
    overflow: 'hidden',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 8,
  },
  searchGradient: {
    paddingVertical: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12
  },
  searchBtnText: { color: '#FFF', fontWeight: '900', fontSize: 18, letterSpacing: -0.5 },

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
