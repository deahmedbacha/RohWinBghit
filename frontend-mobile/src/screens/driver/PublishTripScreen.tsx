import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
    StyleSheet,
    View,
    TouchableOpacity,
    TextInput,
    Animated,
    Dimensions,
    FlatList,
    Switch,
    Modal,
    Platform,
    Alert,
    ScrollView,
    ActivityIndicator,
    Keyboard,
    Text,
    LayoutAnimation,
    BackHandler,
} from 'react-native';
import { BottomSheetFlatList, BottomSheetTextInput, BottomSheetBackdrop, BottomSheetView, BottomSheetModal } from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    ArrowRight,
    MapPin,
    Car,
    Users,
    Check,
    Calendar,
    Clock,
    Search,
    X,
    ShieldCheck,
    Info,
    Minus,
    Plus,
    ChevronDown,
    Navigation,
} from 'lucide-react-native';
import Mapbox, { MapboxCameraRef, reverseGeocode } from '../../services/mapbox';
import http from '../../services/http';
import * as Location from 'expo-location';
import { WILAYAS } from '../../constants/wilayas';
import { extractWilayaFromAddress } from '../../utils/extractWilaya';
import { useUserStore } from '../../store/userStore';
import { format, startOfToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { spacing, shadows, fontWeights } from '../../constants/theme';
import { Button, Typography, ListItem, Avatar } from '../../components/index';
import TimePicker from '../../components/datetime/TimePicker';
import CalendarPicker from '../../components/datetime/CalendarPicker';
import { useTheme } from '../../context/ThemeContext';
import { tripsApi, wilayasApi, vehiclesApi } from '../../services/api';
import { FareService } from '../../services/fare.service';
import { useWaypoints } from '../../hooks/useWaypoints';

const { width } = Dimensions.get('window');

function getStyles(D: any, isDark: boolean, insets: any) {
    const PRIMARY_GREEN = '#2E7D32';
    const SOFT_WHITE = '#FFFFFF';
    const LIGHT_GRAY = '#F5F5F5';

    return StyleSheet.create({
        container: { flex: 1, backgroundColor: LIGHT_GRAY },
        headerWrapper: {
            paddingTop: Platform.OS === 'ios' ? 60 : 20,
            zIndex: 100,
            backgroundColor: SOFT_WHITE, borderBottomWidth: 1, borderBottomColor: '#EEEEEE',
            paddingHorizontal: 20, paddingBottom: 16,
        },
        headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
        backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F9F9F9', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#EEEEEE' },
        stepIndicatorWrapper: { alignItems: 'center', marginTop: 4 },
        stepIndicator: { flexDirection: 'row', gap: 12, width: '100%', justifyContent: 'center', marginBottom: 8 },
        stepLine: { flex: 1, height: 4, backgroundColor: '#E0E0E0', borderRadius: 2 },
        stepLineCurrent: { backgroundColor: PRIMARY_GREEN, ...(shadows.sm as any) },
        pagesContainer: { flexDirection: 'row', width: width * 4, flex: 1, zIndex: 1 },
        stepPage: { width: width, flex: 1 },
        scrollContent: { padding: spacing.xl, paddingBottom: insets.bottom + 220 },
        inputGroup: { backgroundColor: SOFT_WHITE, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: '#EEEEEE', ...(shadows.md as any), marginBottom: spacing.lg },
        inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: SOFT_WHITE, padding: spacing.lg, borderRadius: 24, borderWidth: 1, borderColor: '#EEEEEE', ...(shadows.sm as any) },
        iconBox: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
        inputContent: { flex: 1, marginLeft: spacing.lg },
        connectorLine: {
            position: 'absolute', left: 41.5, top: 60, bottom: 60,
            width: 1, borderStyle: 'dashed', borderLeftWidth: 1, borderLeftColor: '#BDBDBD', zIndex: -1,
        },
        row: { flexDirection: 'row', gap: 12, marginTop: 12 },
        halfInput: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: spacing.lg, borderRadius: 20, backgroundColor: SOFT_WHITE, ...(shadows.sm as any) },
        miniIconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F5F5F5', justifyContent: 'center', alignItems: 'center' },
        mapPreview: { height: 260, borderRadius: 24, overflow: 'hidden', marginBottom: spacing.xl, ...(shadows.lg as any), borderWidth: 1, borderColor: '#EEEEEE', backgroundColor: SOFT_WHITE },
        marker: { padding: 5, backgroundColor: SOFT_WHITE, borderRadius: 8, ...(shadows.sm as any), alignItems: 'center', justifyContent: 'center' },
        mapOverlay: { position: 'absolute', top: 16, left: 16, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center', ...(shadows.sm as any) },
        vehicleCard: { width: 160, height: 150, backgroundColor: SOFT_WHITE, borderRadius: 20, padding: spacing.xl, marginRight: spacing.lg, ...(shadows.sm as any) },
        emptyVehicles: { height: 150, width: 160, borderWidth: 2, borderColor: '#EEEEEE', borderStyle: 'dashed', borderRadius: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' },
        vehicleCardActive: { backgroundColor: PRIMARY_GREEN },
        seatCounter: { backgroundColor: SOFT_WHITE, borderRadius: 20, padding: spacing.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xxl, ...(shadows.sm as any) },
        counterOps: { flexDirection: 'row', alignItems: 'center', gap: 20 },
        counterBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: LIGHT_GRAY, justifyContent: 'center', alignItems: 'center' },
        optionItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: SOFT_WHITE, padding: spacing.xl, borderRadius: 20, marginTop: 12, ...(shadows.sm as any) },
        priceSection: { alignItems: 'center', marginTop: spacing.xxl, padding: spacing.xl, backgroundColor: SOFT_WHITE, borderRadius: 24, ...(shadows.md as any) },
        priceInputWrapper: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
        summaryCard: { backgroundColor: SOFT_WHITE, borderRadius: 24, padding: spacing.xl, ...(shadows.md as any) },
        infoBanner: { flexDirection: 'row', backgroundColor: '#E8F5E9', padding: spacing.lg, borderRadius: 20, marginTop: spacing.xl, alignItems: 'center' },
        fixedFooter: { position: 'absolute', bottom: insets.bottom + 90, left: 0, right: 0, zIndex: 10, paddingHorizontal: spacing.xl },
        premiumButton: { width: '100%', height: 60, borderRadius: 30, ...(shadows.strong as any), backgroundColor: PRIMARY_GREEN, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
        premiumIconCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
        stopCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: SOFT_WHITE, padding: 16, borderRadius: 16, marginVertical: 6, ...(shadows.sm as any) },
        stopIconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF3E0', justifyContent: 'center', alignItems: 'center' },
        addStopBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, marginVertical: 4 },
        addStopText: { fontSize: 14, fontWeight: '600', color: '#9E9E9E', marginLeft: 8 },
        recalcBadge: { position: 'absolute', top: -12, right: 20, backgroundColor: PRIMARY_GREEN, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, flexDirection: 'row', alignItems: 'center', ...(shadows.sm as any) },
    });
}

const PublishTripScreen = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const queryClient = useQueryClient();

    const [step, setStep] = useState(1);

    const D = useMemo(() => ({
        primary: '#2E7D32',
        dim: '#2E7D321F',
        bg: '#F5F5F5',
        card: '#FFFFFF',
        border: '#EEEEEE',
        ink: '#212121',
        inkMid: '#757575',
        inkFaint: '#9E9E9E',
        white: '#FFFFFF',
        itemBg: '#FFFFFF',
    }), [colors, isDark]);

    const insets = useSafeAreaInsets();
    const styles = useMemo(() => getStyles(D, isDark, insets), [D, isDark, insets]);

    const [formData, setFormData] = useState({
        from: null as any,
        to: null as any,
        date: new Date(),
        time: new Date(),
        seats: 4,
        price: '',
        vehicleId: null as string | null,
        smoking: false,
        pets: false,
        luggage: true,
        driverTip: 0,
    });

    const [routeGeometry, setRouteGeometry] = useState<any>(null);
    const [routeInfo, setRouteInfo] = useState<{ distanceM: number; durationS: number } | null>(null);
    const cameraRef = useRef<MapboxCameraRef>(null);

    const [selectionType, setSelectionType] = useState<'from' | 'to' | 'waypoint'>('from');
    const [activeWaypointIndex, setActiveWaypointIndex] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);
    const [placesData, setPlacesData] = useState<any[]>([]);
    const [isFetchingPlaces, setIsFetchingPlaces] = useState(false);
    const [currentLoc, setCurrentLoc] = useState<[number, number] | null>(null);
    const [currentLocResolved, setCurrentLocResolved] = useState<any>(null);

    // ✅ BottomSheet
    const bottomSheetRef = useRef<BottomSheetModal>(null);
    const snapPoints = useMemo(() => ['100%'], []);
    const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
    const [sheetContent, setSheetContent] = useState<'from' | 'to' | 'waypoint' | null>(null);
    
    useEffect(() => {
        const backAction = () => {
            if (isBottomSheetOpen) {
                closeBottomSheet();
                return true;
            }
            return false;
        };
        const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
        return () => backHandler.remove();
    }, [isBottomSheetOpen]);

    const openBottomSheet = (type: 'from' | 'to' | 'waypoint', index: number | null = null) => {
        setSelectionType(type);
        setActiveWaypointIndex(index);
        setSearchQuery('');
        setSheetContent(type);
        setIsBottomSheetOpen(true);
        requestAnimationFrame(() => {
            bottomSheetRef.current?.present();
        });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const closeBottomSheet = () => {
        Keyboard.dismiss();
        bottomSheetRef.current?.dismiss();
        setSheetContent(null);
        setSearchQuery('');
        setSelectionType('from');
        setActiveWaypointIndex(null);
    };

    const { waypoints, addWaypoint, updateWaypoint, removeWaypoint, resetWaypoints, isRecalculating } = useWaypoints({
        initialPrice: parseInt(formData.price || '0'),
        onWaypointsChange: () => { },
    });

    const slideAnim = useRef(new Animated.Value(0)).current;

    const { data: wilayasData, isLoading: wilayasLoading } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => { const res = await wilayasApi.getAll(); return res.data.data; },
    });

    const { data: vehiclesResponse } = useQuery({
        queryKey: ['driver-vehicles'],
        queryFn: async () => { const res = await vehiclesApi.getMyVehicles(); return res.data; },
    });
    
    const vehicles = Array.isArray(vehiclesResponse?.data)
        ? vehiclesResponse.data
        : (Array.isArray(vehiclesResponse) ? vehiclesResponse : []);

    useEffect(() => {
        if (!formData.vehicleId && vehicles && vehicles.length === 1) {
            setFormData(prev => ({ ...prev, vehicleId: vehicles[0].id }));
        }
    }, [vehicles, formData.vehicleId]);

    useEffect(() => {
        (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') return;
            const location = await Location.getCurrentPositionAsync({});
            const coords: [number, number] = [location.coords.longitude, location.coords.latitude];
            setCurrentLoc(coords);
            const feature = await reverseGeocode(coords[0], coords[1]);
            if (feature) {
                setCurrentLocResolved({ id: 'current-location', name: feature.place_name || feature.text || 'Ma position', subtitle: feature.place_name, coordinates: coords, _isCurrentLocation: true });
            }
        })();
    }, []);

    useEffect(() => {
        if (searchQuery.length > 0) {
            setIsFetchingPlaces(true);
            const timer = setTimeout(async () => {
                const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(searchQuery)}.json?country=dz&access_token=${process.env.EXPO_PUBLIC_MAPBOX_TOKEN}`;
                try {
                    const res = await fetch(url);
                    const data = await res.json();
                    setPlacesData(data.features || []);
                } catch (e) { console.error('Erreur Fetch Places :', e); }
                finally { setIsFetchingPlaces(false); }
            }, 300);
            return () => clearTimeout(timer);
        } else {
            setPlacesData([]);
            setIsFetchingPlaces(false);
        }
    }, [searchQuery]);

    const filteredWilayas = useMemo(() => {
        const query = searchQuery.toLowerCase().trim();

        // 1. Position GPS (Toujours en priorité n°1)
        const gps = currentLoc ? [{
            _isCurrentLocation: true,
            id: 'current-location',
            name: currentLocResolved?.name || 'Ma position actuelle',
            subtitle: currentLocResolved?.subtitle || 'Utiliser mes coordonnées GPS',
            coordinates: currentLoc,
        }] : [];

        // 🎯 ÉTAT INITIAL : "POSITION GPS SEULEMENT"
        // Si le champ est vide, on ne retourne QUE le bouton GPS
        if (query.length === 0) return gps;

        // 2. Wilayas locales (Haute priorité) - Filtrées dès la 1ère lettre
        const currentWilayas = (wilayasData && wilayasData.length > 0) ? wilayasData : WILAYAS;
        const matchingWilayas = currentWilayas.filter((w: any) =>
            (w.name_fr && w.name_fr.toLowerCase().includes(query)) ||
            (w.name_ar && (w.name_ar.includes(query) || (w.nameAr && w.nameAr.includes(query)))) ||
            (w.code && w.code.toString().includes(query))
        ).map((w: any) => ({
            ...w,
            _isWilaya: true,
            id: `wilaya-${w.code}`,
            name: w.name_fr || w.name,
            subtitle: `Wilaya ${w.code}`,
            coordinates: w.longitude && w.latitude ? [Number(w.longitude), Number(w.latitude)] : null
        })).sort((a: any, b: any) => a.name.localeCompare(b.name));

        // 3. Résultats Mapbox (Secondaire : lieux précis)
        // Activé dès la 1ère lettre pour une expérience ultra-réactive
        const mapboxResults = (query.length > 0 && placesData) ? placesData.map((p: any) => ({
            _isPlace: true,
            id: p.id,
            name: p.place_name || p.text,
            subtitle: p.place_name,
            coordinates: p.center, // [lng, lat]
            context: p.context
        })).filter((p: any) =>
            // Dédoublonnage : on masque l'item Mapbox s'il est strictement identique à une wilaya
            !matchingWilayas.some(w => p.name.toLowerCase().trim() === w.name.toLowerCase().trim())
        ) : [];

        // 🧠 Pattern de fusion finale : [GPS, WILAYAS, MAPBOX]
        return [...gps, ...matchingWilayas, ...mapboxResults];
    }, [wilayasData, searchQuery, placesData, currentLoc, currentLocResolved]);

    useEffect(() => {
        Animated.spring(slideAnim, { toValue: -(step - 1) * width, useNativeDriver: Platform.OS !== 'web', tension: 40, friction: 8 }).start();
    }, [step]);

    useEffect(() => {
        const fromLat = formData.from?.latitude ?? formData.from?.lat;
        const fromLng = formData.from?.longitude ?? formData.from?.lng;
        const toLat = formData.to?.latitude ?? formData.to?.lat;
        const toLng = formData.to?.longitude ?? formData.to?.lng;
        if (fromLat != null && fromLng != null && toLat != null && toLng != null) {
            http.get('/rides/estimate', {
                params: {
                    pickupLat: fromLat,
                    pickupLng: fromLng,
                    dropoffLat: toLat,
                    dropoffLng: toLng,
                    waypoints: (waypoints || []).filter(wp => wp.latitude && wp.longitude).map(wp => ({
                        lat: wp.latitude,
                        lng: wp.longitude
                    }))
                }
            }).then(r => {
                const data = r.data?.data || r.data;
                const distanceM = data?.distanceM || data?.distance_meters;
                const durationS = data?.durationS || data?.duration_seconds;
                if (distanceM && durationS) setRouteInfo({ distanceM, durationS });
                const geo = data?.geometry;
                if (geo) {
                    setRouteGeometry({ ...geo, coordinates: [[Number(fromLng), Number(fromLat)], ...(geo.coordinates ?? []), [Number(toLng), Number(toLat)]] });
                }
            }).catch(() => { });
            if (cameraRef.current) {
                const minLat = Math.min(Number(fromLat), Number(toLat));
                const maxLat = Math.max(Number(fromLat), Number(toLat));
                const minLng = Math.min(Number(fromLng), Number(toLng));
                const maxLng = Math.max(Number(fromLng), Number(toLng));
                cameraRef.current.fitBounds([maxLng, maxLat], [minLng, minLat], [50, 50, 50, 50], 1000);
            }
        }
    }, [formData.from, formData.to, waypoints]);

    const arrivalTime = useMemo(() => {
        if (!routeInfo || !routeInfo.durationS) return null;
        return new Date(formData.time.getTime() + routeInfo.durationS * 1000);
    }, [formData.time, routeInfo]);

    useEffect(() => {
        if (routeInfo) {
            const selectedVehicle = vehicles?.find((v: any) => v.id === formData.vehicleId);
            const condition = selectedVehicle?.condition || 'bon';
            const fareResult = FareService.calculateCarpoolFare({ distanceM: routeInfo.distanceM, driverTip: formData.driverTip, vehicleCondition: condition });
            const newPrice = fareResult.farePerSeatDa.toString();
            if (formData.price !== newPrice) setFormData(prev => ({ ...prev, price: newPrice }));
        }
    }, [routeInfo, formData.driverTip, formData.vehicleId, vehicles]);

    const publishMutation = useMutation({
        mutationFn: tripsApi.create,
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] });
            queryClient.invalidateQueries({ queryKey: ['driver-upcoming'] });
            queryClient.invalidateQueries({ queryKey: ['recent-trips'] });
            navigation.navigate('DriverTrips');
            setTimeout(() => {
                setStep(1);
                setFormData({ from: null as any, to: null as any, date: new Date(), time: new Date(), seats: 4, price: '', vehicleId: vehicles?.[0]?.id || null, smoking: false, pets: false, luggage: true, driverTip: 0 });
                resetWaypoints();
                setRouteGeometry(null);
                setRouteInfo(null);
            }, 500);
        },
        onError: (error: any) => {
            Alert.alert('Erreur', error.response?.data?.message || 'Une erreur est survenue.');
        },
    });

    const handleNext = () => {
        if (step === 1 && (!formData.from || !formData.to)) { Alert.alert('Attention', 'Veuillez choisir le départ et la destination.'); return; }
        if (step === 2 && !formData.vehicleId) { Alert.alert('Attention', 'Veuillez sélectionner un véhicule.'); return; }
        setStep(s => Math.min(s + 1, 4));
    };
    const handleBack = () => { if (step === 1) navigation.goBack(); else setStep(s => s - 1); };

    const handleSelectCity = async (item: any) => {
        Keyboard.dismiss();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        let coords = item.coordinates;
        let name = item.name;
        let subtitle = item.subtitle;

        // 1. Si GPS -> Résolution forcée de l'adresse par reverseGeocode
        if (item._isCurrentLocation && (name === 'Ma position actuelle' || !coords || !item.subtitle)) {
            const feature = await reverseGeocode(coords[0], coords[1]);
            if (feature) {
                name = feature.place_name || feature.text || name;
                subtitle = feature.place_name || subtitle;
                item.context = feature.context;
            }
        }

        // 2. Construction de l'adresse complète pour l'extraction
        const fullAddress = [name, subtitle, item.place_name, item.text]
            .filter(Boolean)
            .join(', ')
            .trim();

        // 3. Extraction intelligente de la Wilaya (Code 1-58)
        let wilayaCode = item.code?.toString() ||
            item.wilayaCode?.toString() ||
            extractWilayaFromAddress(fullAddress);

        // Fallback ultime dans le contexte Mapbox
        if (!wilayaCode && item.context) {
            const region = item.context.find((c: any) => c.id?.includes('region'));
            if (region) wilayaCode = extractWilayaFromAddress(region.text);
        }

        // 4. Validation de sécurité (Lieu non reconnu en Algérie)
        if (!wilayaCode) {
            Alert.alert(
                'Lieu non reconnu',
                "Impossible d'identifier la wilaya pour ce lieu. Veuillez sélectionner une ville en Algérie.",
                [{ text: 'D\'accord' }]
            );
            return;
        }

        // 5. Normalisation finale de l'objet lieu
        const finalItem = {
            ...item,
            name,
            subtitle,
            code: wilayaCode,
            wilayaCode,
            latitude: Number(coords?.[1]) || 36.75,
            longitude: Number(coords?.[0]) || 3.04,
        };

        // 6. Affectation selon le type de sélection
        if (selectionType === 'from') {
            setFormData(prev => ({ ...prev, from: finalItem }));
        } else if (selectionType === 'to') {
            setFormData(prev => ({ ...prev, to: finalItem }));
        } else if (selectionType === 'waypoint' && activeWaypointIndex !== null) {
            if (activeWaypointIndex >= waypoints.length) {
                addWaypoint({ cityName: finalItem.name, wilayaCode: finalItem.wilayaCode, latitude: finalItem.latitude, longitude: finalItem.longitude });
            } else {
                updateWaypoint(activeWaypointIndex, { cityName: finalItem.name, wilayaCode: finalItem.wilayaCode, latitude: finalItem.latitude, longitude: finalItem.longitude });
            }
        }

        closeBottomSheet();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };

    const handleTimePickerChange = (tv: any) => {
        const newD = new Date(formData.time);
        let h = tv.hours;
        if (tv.period === 'PM' && h !== 12) h += 12;
        if (tv.period === 'AM' && h === 12) h = 0;
        newD.setHours(h, tv.minutes, 0, 0);
        setFormData({ ...formData, time: newD });
    };

    const currentTimeValue = useMemo(() => {
        let h = formData.time.getHours();
        const m = formData.time.getMinutes();
        const period = h >= 12 ? 'PM' : 'AM';
        h = h % 12; if (h === 0) h = 12;
        return { hours: h, minutes: Math.round(m / 5) * 5, period: period as 'AM' | 'PM' };
    }, [formData.time]);

    const renderStepIndicator = () => (
        <View style={styles.stepIndicatorWrapper}>
            <View style={styles.stepIndicator}>
                {[1, 2, 3, 4].map((i) => (
                    <View key={i} style={[styles.stepLine, step >= i && styles.stepLineCurrent]} />
                ))}
            </View>
            <Typography variant="micro" color={D.inkMid} style={{ fontWeight: fontWeights.bold }}>ÉTAPE {step} SUR 4</Typography>
        </View>
    );

    const renderStep1 = () => (
        <ScrollView style={styles.stepPage} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Où allez-vous ?</Typography>
            <Typography variant="body" color={D.inkFaint} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Définissez l'itinéraire et la date de votre voyage.
            </Typography>

            <View style={styles.inputGroup}>
                {/* Map intégré dans la card */}
                <View style={[styles.mapPreview, { height: 180, marginBottom: 0, borderRadius: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 0, borderBottomWidth: 1 }]}>
                    <Mapbox.MapView
                        style={StyleSheet.absoluteFill}
                        styleURL={isDark ? 'mapbox://styles/mapbox/dark-v11' : 'mapbox://styles/mapbox/streets-v11'}
                        logoEnabled={false}
                        attributionEnabled={false}
                    >
                        <Mapbox.Camera ref={cameraRef} centerCoordinate={[3.0588, 36.7538]} zoomLevel={5} />
                        {formData.from?.latitude && (
                            <Mapbox.PointAnnotation id="from" coordinate={[Number(formData.from.longitude), Number(formData.from.latitude)]}>
                                <View style={styles.marker}><MapPin size={24} color={D.primary} /></View>
                            </Mapbox.PointAnnotation>
                        )}
                        {formData.to?.latitude && (
                            <Mapbox.PointAnnotation id="to" coordinate={[Number(formData.to.longitude), Number(formData.to.latitude)]}>
                                <View style={styles.marker}><MapPin size={24} color="#FF8C00" /></View>
                            </Mapbox.PointAnnotation>
                        )}
                        {(waypoints || []).map((wp, i) => wp.latitude && wp.longitude && (
                            <Mapbox.PointAnnotation key={`wp-${i}`} id={`wp-${i}`} coordinate={[Number(wp.longitude), Number(wp.latitude)]}>
                                <View style={styles.marker}><MapPin size={20} color="#FF8C00" /></View>
                            </Mapbox.PointAnnotation>
                        ))}
                        {routeGeometry && (
                            <Mapbox.ShapeSource id="route" shape={routeGeometry}>
                                <Mapbox.LineLayer id="routeLayer" style={{ lineColor: D.primary, lineWidth: 5, lineJoin: 'round', lineCap: 'round', lineOpacity: 0.8 }} />
                            </Mapbox.ShapeSource>
                        )}
                    </Mapbox.MapView>
                    <View style={styles.mapOverlay}>
                        <Typography variant="micro" color={D.primary} style={{ fontWeight: '800' }}>APERÇU DE L'ITINÉRAIRE</Typography>
                    </View>
                </View>

                <View style={{ position: 'relative' }}>
                    <View style={styles.connectorLine} />

                    {/* DÉPART */}
                    <TouchableOpacity
                        style={[styles.inputBox, { borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderLeftWidth: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' }]}
                        onPress={() => openBottomSheet('from')}
                    >
                        <View style={[styles.iconBox, { backgroundColor: '#E8F5E9' }]}><MapPin size={20} color={D.primary} /></View>
                        <View style={styles.inputContent}>
                            <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>VILLE DE DÉPART</Typography>
                            <Typography variant="bodyBold" style={{ marginTop: 2 }}>{formData.from ? formData.from.name : 'Sélectionner une ville'}</Typography>
                        </View>
                        <ChevronDown size={20} color={D.border} />
                    </TouchableOpacity>

                    {/* ARRÊTS */}
                    {waypoints.map((wp, index) => (
                        <View key={index} style={styles.stopCard}>
                            <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => openBottomSheet('waypoint', index)}>
                                <View style={styles.stopIconBox}><MapPin size={20} color="#FF8C00" /></View>
                                <View style={styles.inputContent}>
                                    <Typography variant="micro" color="#FF8C00" style={{ fontWeight: '700' }}>ARRÊT {index + 1}</Typography>
                                    <Typography variant="bodyBold" style={{ marginTop: 2 }}>{wp.cityName || 'Sélectionner une ville'}</Typography>
                                </View>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); removeWaypoint(index); }} style={{ padding: 8 }}>
                                <X size={20} color="#9E9E9E" />
                            </TouchableOpacity>
                        </View>
                    ))}

                    {/* Bouton + Ajouter arrêt */}
                    {waypoints.length < 5 && (
                        <TouchableOpacity style={styles.addStopBtn} onPress={() => openBottomSheet('waypoint', waypoints.length)}>
                            <Plus size={16} color="#BDBDBD" />
                            <Text style={styles.addStopText}>Ajouter un arrêt</Text>
                        </TouchableOpacity>
                    )}

                    {/* DESTINATION */}
                    <TouchableOpacity
                        style={[styles.inputBox, { borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopWidth: waypoints.length > 0 ? 1 : 0, borderTopColor: '#F5F5F5' }]}
                        onPress={() => openBottomSheet('to')}
                    >
                        <View style={[styles.iconBox, { backgroundColor: '#FFF3E0' }]}><MapPin size={20} color="#FF8C00" /></View>
                        <View style={styles.inputContent}>
                            <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>DESTINATION</Typography>
                            <Typography variant="bodyBold" style={{ marginTop: 2 }}>{formData.to ? formData.to.name : 'Sélectionner une ville'}</Typography>
                        </View>
                        <ChevronDown size={20} color={D.border} />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.row}>
                <TouchableOpacity style={styles.halfInput} onPress={() => setShowDatePicker(true)} activeOpacity={0.7}>
                    <View style={styles.miniIconBox}><Calendar size={18} color={D.primary} /></View>
                    <View style={{ marginLeft: 12 }}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>DATE</Typography>
                        <Typography variant="captionBold">{format(formData.date, 'd MMM', { locale: fr })}</Typography>
                    </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.halfInput} onPress={() => setShowTimePicker(true)} activeOpacity={0.7}>
                    <View style={styles.miniIconBox}><Clock size={18} color={D.primary} /></View>
                    <View style={{ marginLeft: 12, flex: 1 }}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>HEURE</Typography>
                        <Typography variant="captionBold">{format(formData.time, 'HH:mm')}</Typography>
                        {arrivalTime && <Typography variant="micro" color={D.inkMid}>~{format(arrivalTime, 'HH:mm')}</Typography>}
                    </View>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );

    const renderStep2 = () => (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} style={styles.stepPage}>
            <Typography variant="sectionTitle">Votre véhicule</Typography>
            <View style={{ height: 180, marginTop: 16 }}>
                <FlatList
                    data={vehicles ?? []}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(item, index) => (item?.id || index).toString()}
                    renderItem={({ item }) => (
                        <TouchableOpacity style={[styles.vehicleCard, formData.vehicleId === item.id && styles.vehicleCardActive]} onPress={() => setFormData({ ...formData, vehicleId: item.id })}>
                            <Avatar name={item.model} size="md" />
                            <Typography variant="bodyBold" style={{ marginTop: 12 }} color={formData.vehicleId === item.id ? '#FFF' : D.ink}>{item.model}</Typography>
                            <Typography variant="micro" color={formData.vehicleId === item.id ? 'rgba(255,255,255,0.7)' : D.inkFaint}>{item.licensePlate || item.license_plate}</Typography>
                        </TouchableOpacity>
                    )}
                    ListFooterComponent={<TouchableOpacity style={styles.emptyVehicles} onPress={() => navigation.navigate('AddVehicle')}><Plus size={32} color="#DDD" /></TouchableOpacity>}
                />
            </View>
            <View style={styles.seatCounter}>
                <View><Typography variant="bodyBold">Places disponibles</Typography><Typography variant="micro" color={D.inkFaint}>Nombre de passagers</Typography></View>
                <View style={styles.counterOps}>
                    <TouchableOpacity style={styles.counterBtn} onPress={() => setFormData({ ...formData, seats: Math.max(1, formData.seats - 1) })}><Typography style={{ fontSize: 20, color: D.primary }}>-</Typography></TouchableOpacity>
                    <Typography variant="h2" style={{ width: 32, textAlign: 'center' }}>{formData.seats}</Typography>
                    <TouchableOpacity style={styles.counterBtn} onPress={() => setFormData({ ...formData, seats: Math.min(8, formData.seats + 1) })}><Typography style={{ fontSize: 20, color: D.primary }}>+</Typography></TouchableOpacity>
                </View>
            </View>
        </ScrollView>
    );

    const renderStep3 = () => (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} style={styles.stepPage}>
            <Typography variant="sectionTitle">Options & Prix</Typography>

            <View style={styles.optionItem}>
                <View><Typography variant="bodyBold">Fumeur autorisé</Typography></View>
                <Switch value={formData.smoking} onValueChange={v => setFormData({ ...formData, smoking: v })} trackColor={{ false: '#E0E0E0', true: D.primary }} />
            </View>
            <View style={styles.optionItem}>
                <View><Typography variant="bodyBold">Animaux acceptés</Typography></View>
                <Switch value={formData.pets} onValueChange={v => setFormData({ ...formData, pets: v })} trackColor={{ false: '#E0E0E0', true: D.primary }} />
            </View>
            <View style={styles.optionItem}>
                <View><Typography variant="bodyBold">Bagages acceptés</Typography></View>
                <Switch value={formData.luggage} onValueChange={v => setFormData({ ...formData, luggage: v })} trackColor={{ false: '#E0E0E0', true: D.primary }} />
            </View>

            <View style={styles.priceSection}>
                <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: fontWeights.bold }}>PRIX RECOMMANDÉ PAR PLACE</Typography>
                <View style={styles.priceInputWrapper}>
                    <Typography variant="hero" color={D.primary} style={{ fontSize: 52 }}>{formData.price || '0'}</Typography>
                    <Typography variant="h2" color={D.primary} style={{ marginLeft: 8 }}>DA</Typography>
                </View>

                {isRecalculating && <ActivityIndicator size="small" color={D.primary} style={{ marginTop: 12 }} />}

                {routeInfo ? (
                    <View style={{ marginTop: 24, width: '100%', marginBottom: 10 }}>
                        <Typography variant="micro" color={D.inkMid} style={{ fontWeight: fontWeights.bold, marginBottom: 16, textAlign: 'center' }}>
                            CHOISIR VOTRE COMMISSION
                        </Typography>
                        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
                            {[0, 0.05, 0.10].map(val => {
                                const result = FareService.calculateCarpoolFare({ distanceM: routeInfo.distanceM, driverTip: val });
                                const isSelected = formData.driverTip === val;
                                return (
                                    <TouchableOpacity
                                        key={val}
                                        onPress={() => { setFormData({ ...formData, driverTip: val, price: result.farePerSeatDa.toString() }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
                                        style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: isSelected ? D.primary : '#FFFFFF', borderWidth: 1.5, borderColor: isSelected ? D.primary : '#EEEEEE', alignItems: 'center' }}
                                    >
                                        <Typography variant="captionBold" color={isSelected ? '#FFFFFF' : D.inkMid}>+{Math.round(val * 100)}%</Typography>
                                        <Typography variant="micro" color={isSelected ? 'rgba(255,255,255,0.8)' : D.inkFaint} style={{ marginTop: 2 }}>{result.farePerSeatDa} DA</Typography>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Prix arrêts */}
                        {waypoints.length > 0 && formData.price && !isRecalculating && (
                            <View style={{ marginTop: 20, padding: 16, backgroundColor: '#FAFAFA', borderRadius: 12, borderWidth: 1, borderColor: '#F0F0F0' }}>
                                <Typography variant="micro" color={D.inkFaint} style={{ marginBottom: 6 }}>Prix depuis les arrêts :</Typography>
                                {waypoints.map((wp, i) => (
                                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                                        <Typography variant="caption" color={D.inkMid}>{wp.cityName || `Arrêt ${i + 1}`}</Typography>
                                        <Typography variant="captionBold" color={D.ink}>{wp.priceFromHere} DA</Typography>
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>
                ) : (
                    <Typography variant="micro" color={D.inkFaint} style={{ marginTop: 10, textAlign: 'center', paddingHorizontal: 40 }}>
                        Sélectionnez d'abord un départ et une destination pour voir le prix recommandé.
                    </Typography>
                )}
            </View>
        </ScrollView>
    );

    const renderStep4 = () => {
        const currentPrice = parseInt(formData.price || '0');
        const totalRevenue = currentPrice * formData.seats;
        const platformFee = Math.round(totalRevenue * 0.15);
        const driverNet = totalRevenue - platformFee;

        return (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} style={styles.stepPage}>
                <Typography variant="sectionTitle">Récapitulatif</Typography>
                <View style={styles.summaryCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
                        <Typography variant="bodyBold" style={{ flex: 1 }}>{formData.from?.name}</Typography>
                        <ArrowRight size={18} color={D.primary} style={{ marginHorizontal: 16 }} />
                        <Typography variant="bodyBold" style={{ flex: 1, textAlign: 'right' }}>{formData.to?.name}</Typography>
                    </View>

                    {waypoints.length > 0 && (
                        <View style={{ marginBottom: 20 }}>
                            <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: fontWeights.bold, marginBottom: 8 }}>ARRÊTS</Typography>
                            {waypoints.map((wp, index) => (
                                <View key={index} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF8C00', marginRight: 8 }} />
                                    <Typography variant="body" color={D.inkMid} style={{ flex: 1 }}>{wp.cityName}</Typography>
                                    <Typography variant="bodyBold" color={D.inkMid}>{wp.priceFromHere} DA</Typography>
                                </View>
                            ))}
                        </View>
                    )}

                    <ListItem
                        title="Date & Heure"
                        subtitle={`${format(formData.date, 'eeee d MMMM', { locale: fr })} à ${format(formData.time, 'HH:mm')}${arrivalTime ? ` → ~${format(arrivalTime, 'HH:mm')}` : ''}`}
                        left={<Calendar size={20} color={D.primary} />}
                        borderBottom={false}
                    />
                    <ListItem title="Places proposées" subtitle={`${formData.seats} places disponibles`} left={<Users size={20} color={D.primary} />} borderBottom={false} />
                </View>

                <Typography variant="sectionTitle" style={{ marginTop: 24, marginBottom: 12 }}>Estimation financière</Typography>
                <View style={[styles.summaryCard, { backgroundColor: '#F9FBE7' }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                        <Typography variant="body" color={D.inkMid}>Revenus bruts estimés</Typography>
                        <Typography variant="bodyBold">{totalRevenue} DA</Typography>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                        <Typography variant="body" color={D.inkMid}>Frais de service (15%)</Typography>
                        <Typography variant="bodyBold" color="#F44336">-{platformFee} DA</Typography>
                    </View>
                    <View style={{ height: 1, backgroundColor: '#E0E0E0', marginVertical: 12 }} />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Typography variant="bodyBold" color={D.primary}>Gain net estimé</Typography>
                        <Typography variant="h3" color={D.primary}>{Math.max(0, driverNet)} DA</Typography>
                    </View>
                </View>

                <View style={[styles.infoBanner, { marginTop: 24 }]}>
                    <ShieldCheck size={20} color={D.primary} />
                    <Typography variant="micro" style={{ marginLeft: 10, flex: 1 }}>Votre trajet sera publié instantanément après validation.</Typography>
                </View>
            </ScrollView>
        );
    };

    const handlePublish = () => {
        if (!formData.from || !formData.to) { Alert.alert('Attention', 'Veuillez sélectionner une ville de départ et une destination.'); return; }
        if (!formData.price || parseInt(formData.price) <= 0) { Alert.alert('Attention', 'Veuillez indiquer un prix valide supérieur à 0 DA.'); return; }
        if (!formData.vehicleId) { Alert.alert('Attention', 'Veuillez sélectionner un véhicule pour ce trajet.'); setStep(2); return; }

        const getWilayaId = (loc: any) => {
            let idRaw = loc?.code || loc?.wilayaCode || loc?.id;
            if (typeof idRaw === 'string' && idRaw.startsWith('wilaya-')) idRaw = idRaw.replace('wilaya-', '');
            const id = parseInt(idRaw);
            return isNaN(id) ? null : id;
        };

        const fromWId = getWilayaId(formData.from);
        const toWId = getWilayaId(formData.to);

        if (fromWId === null || toWId === null) {
            Alert.alert('Lieu non reconnu', 'Impossible d\'identifier la wilaya pour le départ ou la destination. Veuillez resélectionner une ville.');
            return;
        }

        const payload: any = {
            fromWilayaId: fromWId,
            fromCity: formData.from?.name,
            fromAddress: formData.from?.subtitle || `${formData.from?.name}, Algérie`,
            toWilayaId: toWId,
            toCity: formData.to?.name,
            toAddress: formData.to?.subtitle || `${formData.to?.name}, Algérie`,
            departureDate: format(formData.date, 'yyyy-MM-dd'),
            departureTime: format(formData.time, 'HH:mm'),
            availableSeats: formData.seats,
            pricePerSeat: Math.max(1, parseInt(formData.price || '1', 10)),
            totalPrice: parseInt(formData.price || '0', 10) * formData.seats,
            vehicleId: formData.vehicleId || undefined,
            smokingAllowed: formData.smoking,
            petsAllowed: formData.pets,
            luggageAllowed: formData.luggage,
            distanceKm: routeInfo ? Math.max(1, Math.round(routeInfo.distanceM / 1000)) : undefined,
            durationMinutes: routeInfo ? Math.max(1, Math.round(routeInfo.durationS / 60)) : undefined,
            estimatedArrival: arrivalTime ? format(arrivalTime, 'yyyy-MM-dd HH:mm:ss') : undefined,
        };

        const fLat = Number(formData.from?.latitude);
        const fLng = Number(formData.from?.longitude);
        const tLat = Number(formData.to?.latitude);
        const tLng = Number(formData.to?.longitude);
        if (!isNaN(fLat) && !isNaN(fLng) && fLat !== 0) { payload.fromLatitude = fLat; payload.fromLongitude = fLng; }
        if (!isNaN(tLat) && !isNaN(tLng) && tLat !== 0) { payload.toLatitude = tLat; payload.toLongitude = tLng; }

        if (waypoints && waypoints.length > 0) {
            const valid = waypoints.filter(wp => wp.cityName && wp.cityName.trim() !== '' && wp.wilayaCode);
            if (valid.length > 0) {
                payload.waypoints = valid.map((wp, index) => ({
                    cityName: wp.cityName,
                    wilayaCode: String(wp.wilayaCode).padStart(2, '0'),
                    stopOrder: index + 1, // ✅ Requis par le backend Zod!
                    priceFromHere: !isNaN(Number(wp.priceFromHere)) ? Math.max(0, Number(wp.priceFromHere)) : 0
                }));
            }
        }
        publishMutation.mutate(payload);
    };

    return (
        <View style={styles.container}>
            <View style={styles.headerWrapper}>
                <View style={styles.headerTop}>
                    <TouchableOpacity onPress={handleBack} style={styles.backBtn}><ArrowLeft size={22} color={D.primary} /></TouchableOpacity>
                    <Typography variant="h3" style={{ fontWeight: fontWeights.bold }}>Publier un trajet</Typography>
                    <View style={{ width: 40 }} />
                </View>
                {renderStepIndicator()}
            </View>

            <Animated.View style={[styles.pagesContainer, { transform: [{ translateX: slideAnim }] }]}>
                {renderStep1()}
                {renderStep2()}
                {renderStep3()}
                {renderStep4()}
            </Animated.View>

            {!isBottomSheetOpen && (
                <View style={styles.fixedFooter}>
                    <TouchableOpacity style={styles.premiumButton} activeOpacity={0.8} onPress={() => { if (step === 4) handlePublish(); else handleNext(); }}>
                        <Typography variant="bodyBold" color="#FFF" style={{ fontSize: 18 }}>{step === 4 ? 'Publier le trajet' : 'Continuer'}</Typography>
                        {publishMutation.isPending && <ActivityIndicator size="small" color="#FFF" style={{ marginLeft: 12 }} />}
                        {!publishMutation.isPending && <View style={styles.premiumIconCircle}><ArrowRight size={18} color="#FFF" /></View>}
                    </TouchableOpacity>
                </View>
            )}

            <BottomSheetModal
                ref={bottomSheetRef}
                index={0}
                snapPoints={snapPoints}
                topInset={insets.top}
                enablePanDownToClose
                animateOnMount={true}
                backdropComponent={props => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} pressBehavior="close" />}
                handleIndicatorStyle={{ backgroundColor: '#E0E0E0' }}
                backgroundStyle={{
                    borderRadius: 32,
                    backgroundColor: '#FFFFFF',
                    overflow: 'hidden'
                }}
                keyboardBehavior="extend"
                keyboardBlurBehavior="restore"
                onDismiss={() => {
                    setIsBottomSheetOpen(false);
                    setSheetContent(null);
                    setSearchQuery('');
                }}
                onChange={(index) => {
                    setIsBottomSheetOpen(index !== -1);
                    if (index === -1) setSheetContent(null);
                }}
            >
                <View style={{ flex: 1 }}>
                    {/* 1. ✅ HEADER (Définit sa place naturellement) */}
                    <View
                        style={{
                            paddingHorizontal: 20,
                            paddingTop: 16,
                            paddingBottom: 16,
                            backgroundColor: '#FFFFFF',
                            borderBottomWidth: 1,
                            borderBottomColor: '#F5F5F5',
                        }}
                    >
                        <Typography variant="h3" style={{ marginBottom: 16 }}>
                            {selectionType === 'from' ? 'Lieu de départ' : selectionType === 'to' ? 'Destination' : 'Ajouter un arrêt'}
                        </Typography>
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F5F5', borderRadius: 16, paddingHorizontal: 16, height: 52 }}>
                            <Search size={20} color="#9E9E9E" />
                            <BottomSheetTextInput
                                placeholder="Ex: Tlemcen, Alger..."
                                placeholderTextColor="#9E9E9E"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                blurOnSubmit
                                returnKeyType="search"
                                style={{ flex: 1, marginLeft: 12, fontSize: 16, color: '#212121', fontWeight: '600' }}
                            />
                            {isFetchingPlaces && <ActivityIndicator size="small" color={D.primary} />}
                        </View>
                    </View>

                    {/* 2. ✅ LISTE (Prend tout le reste de l'espace) */}
                    <BottomSheetFlatList
                        data={filteredWilayas}
                        keyExtractor={(item, index) => item.id || index.toString()}
                        style={{ flex: 1 }}
                        contentContainerStyle={{
                            paddingBottom: insets.bottom + 40,
                        }}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    paddingVertical: 16,
                                    paddingHorizontal: 24,
                                    borderBottomWidth: 1,
                                    borderBottomColor: '#F5F5F5'
                                }}
                                onPress={() => handleSelectCity(item)}
                            >
                                <View style={{
                                    width: 44,
                                    height: 44,
                                    borderRadius: 12,
                                    backgroundColor: '#F5F5F5',
                                    justifyContent: 'center',
                                    alignItems: 'center'
                                }}>
                                    <MapPin size={22} color={item._isWilaya ? '#FF8C00' : D.primary} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 16 }}>
                                    <Typography variant="bodyBold" color={D.ink}>{item.name}</Typography>
                                    <Typography variant="micro" color={D.inkFaint}>{item.subtitle}</Typography>
                                </View>
                            </TouchableOpacity>
                        )}
                    />
                </View>
            </BottomSheetModal>

            <Modal visible={showDatePicker} transparent animationType="slide">
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowDatePicker(false)}><View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} /></TouchableOpacity>
                    <View style={{ backgroundColor: '#FFF', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 40 }}>
                        <Typography variant="cardTitle" style={{ marginBottom: 20 }}>Sélectionner la date</Typography>
                        <CalendarPicker selectedDate={formData.date} minDate={startOfToday()} onChange={(d) => { setFormData({ ...formData, date: d }); setShowDatePicker(false); }} />
                    </View>
                </View>
            </Modal>
            <Modal visible={showTimePicker} transparent animationType="slide">
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowTimePicker(false)}><View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} /></TouchableOpacity>
                    <View style={{ backgroundColor: '#FFF', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 40 }}>
                        <Typography variant="cardTitle" style={{ marginBottom: 20 }}>Sélectionner l'heure</Typography>
                        <TimePicker value={currentTimeValue} onChange={handleTimePickerChange} />
                        <Button label="Confirmer" onPress={() => setShowTimePicker(false)} style={{ marginTop: 24 }} />
                    </View>
                </View>
            </Modal>
        </View>
    );
};

export default PublishTripScreen;