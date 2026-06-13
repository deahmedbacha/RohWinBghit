/**
 * PublishTripScreen.tsx — Premium 4-step trip publishing flow
 *
 * UI/UX Pro Max: Fully themed dark mode, Reanimated transitions,
 * animated step indicator, glassmorphism cards, premium interactions.
 *
 * ⚠️ All API calls, form validation, useWaypoints hook, and mutations
 *    are preserved exactly as-is from the original implementation.
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
    StyleSheet, View, TouchableOpacity, Dimensions,
    FlatList, Switch, Modal, Platform, Alert, ScrollView,
    ActivityIndicator, Keyboard, LayoutAnimation, BackHandler,
} from 'react-native';
import {
    BottomSheetFlatList, BottomSheetTextInput,
    BottomSheetBackdrop, BottomSheetModal,
} from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft, ArrowRight, MapPin, Car, Users, Check,
    Calendar, Clock, Search, X, ShieldCheck, Info,
    Minus, Plus, ChevronDown, Navigation, Settings,
    ArrowUpDown, GripVertical, Cigarette, PawPrint,
    Briefcase, Music, MessageCircle, Percent, AlertTriangle,
    CircleDollarSign, Sparkles,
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
import { FareService, FARE_CONFIG } from '../../services/fare.service';
import { useWaypoints } from '../../hooks/useWaypoints';
import { useDriverEligibility } from '../../hooks/useDriverEligibility';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import Animated, {
    useSharedValue, useAnimatedStyle, withTiming,
    withRepeat, withSequence, withSpring, withDelay,
    interpolate, Easing, runOnJS, FadeIn, FadeOut,
    SlideInRight, SlideOutLeft,
} from 'react-native-reanimated';

const { width } = Dimensions.get('window');
const API_BASE = http.defaults.baseURL?.replace('/api', '') ?? '';

// ═══════════════════════════════════════════════════════════════════════════════
//  SUB-COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

// ── Animated Step Indicator ──────────────────────────────────────────────────

const STEP_META = [
    { label: 'Route', Icon: MapPin },
    { label: 'Véhicule', Icon: Car },
    { label: 'Options', Icon: Settings },
    { label: 'Récap', Icon: Check },
];

function StepIndicator({ step, colors, isDark }: { step: number; colors: any; isDark: boolean }) {
    const pulse = useSharedValue(1);

    useEffect(() => {
        pulse.value = withRepeat(
            withSequence(
                withTiming(1.15, { duration: 800, easing: Easing.out(Easing.ease) }),
                withTiming(1, { duration: 800, easing: Easing.in(Easing.ease) }),
            ), -1, false,
        );
    }, [step]);

    return (
        <View style={si.wrapper}>
            <View style={si.row}>
                {STEP_META.map((meta, i) => {
                    const stepNum = i + 1;
                    const isCompleted = step > stepNum;
                    const isCurrent = step === stepNum;
                    const isUpcoming = step < stepNum;
                    const CircleIcon = meta.Icon;

                    const currentStyle = useAnimatedStyle(() => ({
                        transform: [{ scale: isCurrent ? pulse.value : 1 }],
                    }));

                    return (
                        <React.Fragment key={i}>
                            {i > 0 && (
                                <View style={[si.line, {
                                    backgroundColor: isCompleted || isCurrent ? colors.primary : colors.border,
                                }]} />
                            )}
                            <View style={si.stepCol}>
                                <Animated.View style={[
                                    si.circle,
                                    {
                                        backgroundColor: isCompleted ? colors.primary
                                            : isCurrent ? colors.primary
                                                : isDark ? colors.surfaceElevated : colors.lightGray,
                                        borderColor: isCompleted || isCurrent ? colors.primary : colors.border,
                                    },
                                    isCurrent && currentStyle,
                                ]}>
                                    {isCompleted ? (
                                        <Check size={14} color="#FFF" strokeWidth={3} />
                                    ) : (
                                        <CircleIcon size={14} color={isCurrent ? '#FFF' : colors.textMuted} />
                                    )}
                                </Animated.View>
                                <Typography
                                    variant="micro"
                                    color={isCurrent ? colors.primary : isCompleted ? colors.textSecondary : colors.textMuted}
                                    style={{ marginTop: 4, fontWeight: isCurrent ? '800' : '600', fontSize: 9, letterSpacing: 0.3 }}
                                >
                                    {meta.label}
                                </Typography>
                            </View>
                        </React.Fragment>
                    );
                })}
            </View>
        </View>
    );
}

const si = StyleSheet.create({
    wrapper: { alignItems: 'center', paddingTop: 4 },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%' },
    stepCol: { alignItems: 'center', width: 52 },
    circle: {
        width: 32, height: 32, borderRadius: 16,
        justifyContent: 'center', alignItems: 'center',
        borderWidth: 2,
    },
    line: { flex: 1, height: 2, borderRadius: 1, marginHorizontal: 4 },
});

// ── Animated Price Counter ──────────────────────────────────────────────────

function AnimatedPrice({ value, colors }: { value: number; colors: any }) {
    const animVal = useSharedValue(0);

    useEffect(() => {
        animVal.value = withTiming(value, { duration: 800, easing: Easing.out(Easing.cubic) });
    }, [value]);

    const [display, setDisplay] = useState(0);

    useEffect(() => {
        // Poll the animated value for display
        const id = setInterval(() => {
            // For simplicity, just tween in JS
        }, 16);
        // Since we can't read shared values in JS easily, just animate with a timeout
        let start = display;
        let end = value;
        let startTime = Date.now();
        let duration = 800;
        const animate = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // cubic ease out
            setDisplay(Math.round(start + (end - start) * eased));
            if (progress < 1) requestAnimationFrame(animate);
        };
        animate();
        return () => clearInterval(id);
    }, [value]);

    return (
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <Typography variant="hero" color={colors.primary} style={{ fontSize: 52, fontWeight: '900' }}>
                {display}
            </Typography>
            <Typography variant="h2" color={colors.primary} style={{ marginLeft: 8, fontWeight: '700' }}>DA</Typography>
        </View>
    );
}

// ── Seat Icons Row ──────────────────────────────────────────────────────────

function SeatIcons({ filled, total, colors }: { filled: number; total: number; colors: any }) {
    return (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 }}>
            {Array.from({ length: total }).map((_, i) => (
                <View key={i} style={{
                    width: 28, height: 28, borderRadius: 8,
                    backgroundColor: i < filled ? colors.primary : (colors.border + '40'),
                    justifyContent: 'center', alignItems: 'center',
                }}>
                    <Users size={14} color={i < filled ? '#FFF' : colors.textMuted} />
                </View>
            ))}
        </View>
    );
}

// ── Success Overlay ─────────────────────────────────────────────────────────

function SuccessOverlay({ visible, colors }: { visible: boolean; colors: any }) {
    const scale = useSharedValue(0);
    const opacity = useSharedValue(0);
    const checkScale = useSharedValue(0);

    useEffect(() => {
        if (visible) {
            opacity.value = withTiming(1, { duration: 300 });
            scale.value = withSpring(1, { damping: 12, stiffness: 100 });
            checkScale.value = withDelay(400, withSpring(1, { damping: 10, stiffness: 120 }));
        }
    }, [visible]);

    const bgStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));
    const circleStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));
    const checkStyle = useAnimatedStyle(() => ({
        transform: [{ scale: checkScale.value }],
        opacity: checkScale.value,
    }));

    if (!visible) return null;

    return (
        <Animated.View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', zIndex: 1000 }, bgStyle]}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)' }]} />
            <Animated.View style={[{
                width: 120, height: 120, borderRadius: 60,
                backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center',
            }, circleStyle]}>
                <Animated.View style={checkStyle}>
                    <Check size={56} color="#FFF" strokeWidth={3} />
                </Animated.View>
            </Animated.View>
            <Typography variant="h3" color="#FFF" style={{ marginTop: 24, fontWeight: '800' }}>
                Trajet publié !
            </Typography>
            <Typography variant="body" color="rgba(255,255,255,0.7)" style={{ marginTop: 8 }}>
                Votre trajet est maintenant visible
            </Typography>
        </Animated.View>
    );
}

// ═══════════════════════════════════════════════════════════════════════════════
//  MAIN SCREEN
// ═══════════════════════════════════════════════════════════════════════════════

const PublishTripScreenInner = () => {
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const queryClient = useQueryClient();
    const insets = useSafeAreaInsets();


    // Tab bar is hidden declaratively in DriverTabs.tsx via tabBarStyle: { display: 'none' }


    const [step, setStep] = useState(1);
    const [showSuccess, setShowSuccess] = useState(false);

    // ── Reanimated slide transition ──────────────────────────────────────────
    const slideX = useSharedValue(0);

    useEffect(() => {
        slideX.value = withTiming(-(step - 1) * width, { duration: 350, easing: Easing.out(Easing.cubic) });
    }, [step]);

    const slideStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: slideX.value }],
    }));

    // ══════════════════════════════════════════════════════════════════════════
    //  FORM STATE (unchanged from original)
    // ══════════════════════════════════════════════════════════════════════════

    const [formData, setFormData] = useState(() => {
        const pf = route.params?.prefill;
        return {
            from: pf ? { name: WILAYAS.find(w => parseInt(w.code) === pf.from_wilaya_code)?.name || `Wilaya ${pf.from_wilaya_code}`, wilayaCode: String(pf.from_wilaya_code).padStart(2, '0') } : null as any,
            to: pf ? { name: WILAYAS.find(w => parseInt(w.code) === pf.to_wilaya_code)?.name || `Wilaya ${pf.to_wilaya_code}`, wilayaCode: String(pf.to_wilaya_code).padStart(2, '0') } : null as any,
            date: pf ? new Date(pf.date) : new Date(),
            time: new Date(),
            seats: pf ? pf.seats : 4,
            price: '',
            vehicleId: null as string | null,
            smoking: false,
            pets: false,
            luggage: true,
            music: true,
            chatty: true,
            negotiable: false,
            driverTip: 0,
            tripRequestId: pf ? pf.id : null,
        }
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

    // ── BottomSheet ──────────────────────────────────────────────────────────
    const bottomSheetRef = useRef<BottomSheetModal>(null);
    const snapPoints = useMemo(() => ['100%'], []);
    const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
    const [sheetContent, setSheetContent] = useState<'from' | 'to' | 'waypoint' | null>(null);

    useEffect(() => {
        const backAction = () => {
            if (isBottomSheetOpen) { closeBottomSheet(); return true; }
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
        requestAnimationFrame(() => { bottomSheetRef.current?.present(); });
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
        onWaypointsChange: () => {},
    });

    // ── Queries (unchanged) ─────────────────────────────────────────────────
    const { data: wilayasData } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => { const res = await wilayasApi.getAll(); return res.data.data; },
    });

    const { data: vehiclesResponse } = useQuery({
        queryKey: ['driver-vehicles'],
        queryFn: async () => { const res = await vehiclesApi.getMyVehicles(); return res.data; },
    });

    // ── Enrich prefilled from/to with coordinates from wilayas API ───────
    useEffect(() => {
        if (!wilayasData || !route.params?.prefill) return;
        const pf = route.params.prefill;
        const fromW = wilayasData.find((w: any) => Number(w.code) === pf.from_wilaya_code);
        const toW = wilayasData.find((w: any) => Number(w.code) === pf.to_wilaya_code);
        if (fromW && toW && fromW.latitude && toW.latitude) {
            setFormData(prev => ({
                ...prev,
                from: {
                    ...prev.from,
                    name: fromW.name_fr || fromW.name || prev.from?.name,
                    wilayaCode: String(fromW.code).padStart(2, '0'),
                    latitude: Number(fromW.latitude),
                    longitude: Number(fromW.longitude),
                    lat: Number(fromW.latitude),
                    lng: Number(fromW.longitude),
                },
                to: {
                    ...prev.to,
                    name: toW.name_fr || toW.name || prev.to?.name,
                    wilayaCode: String(toW.code).padStart(2, '0'),
                    latitude: Number(toW.latitude),
                    longitude: Number(toW.longitude),
                    lat: Number(toW.latitude),
                    lng: Number(toW.longitude),
                },
            }));
        }
    }, [wilayasData]);

    const vehicles = Array.isArray(vehiclesResponse?.data)
        ? vehiclesResponse.data
        : (Array.isArray(vehiclesResponse) ? vehiclesResponse : []);

    useEffect(() => {
        if (!formData.vehicleId && vehicles?.length === 1) {
            setFormData(prev => ({ ...prev, vehicleId: vehicles[0].id }));
        }
    }, [vehicles, formData.vehicleId]);

    // ── Vehicle photos cache ────────────────────────────────────────────────
    const [vehiclePhotos, setVehiclePhotos] = useState<Record<string, string>>({});
    useEffect(() => {
        if (!vehicles?.length) return;
        vehicles.forEach((v: any) => {
            if (!vehiclePhotos[v.id]) {
                vehiclesApi?.getPhotos?.(v.id)?.then(r => {
                    const photos = r.data?.data ?? [];
                    if (photos.length > 0) {
                        const url = photos[0].url;
                        setVehiclePhotos(prev => ({
                            ...prev,
                            [v.id]: url?.startsWith('http') ? url : `${API_BASE}${url}`,
                        }));
                    }
                }).catch(() => {});
            }
        });
    }, [vehicles]);

    // ── Location (unchanged) ────────────────────────────────────────────────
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

    // ── Search (unchanged) ──────────────────────────────────────────────────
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
        const gps = currentLoc ? [{
            _isCurrentLocation: true, id: 'current-location',
            name: currentLocResolved?.name || 'Ma position actuelle',
            subtitle: currentLocResolved?.subtitle || 'Utiliser mes coordonnées GPS',
            coordinates: currentLoc,
        }] : [];
        if (query.length === 0) return gps;
        const currentWilayas = (wilayasData && wilayasData.length > 0) ? wilayasData : WILAYAS;
        const matchingWilayas = currentWilayas.filter((w: any) =>
            (w.name_fr && w.name_fr.toLowerCase().includes(query)) ||
            (w.name_ar && (w.name_ar.includes(query) || (w.nameAr && w.nameAr.includes(query)))) ||
            (w.code && w.code.toString().includes(query))
        ).map((w: any) => ({
            ...w, _isWilaya: true, id: `wilaya-${w.code}`,
            name: w.name_fr || w.name,
            subtitle: `Wilaya ${w.code}`,
            coordinates: w.longitude && w.latitude ? [Number(w.longitude), Number(w.latitude)] : null,
        })).sort((a: any, b: any) => a.name.localeCompare(b.name));
        const mapboxResults = (query.length > 0 && placesData) ? placesData.map((p: any) => ({
            _isPlace: true, id: p.id, name: p.place_name || p.text,
            subtitle: p.place_name, coordinates: p.center, context: p.context,
        })).filter((p: any) =>
            !matchingWilayas.some(w => p.name.toLowerCase().trim() === w.name.toLowerCase().trim())
        ) : [];
        return [...gps, ...matchingWilayas, ...mapboxResults];
    }, [wilayasData, searchQuery, placesData, currentLoc, currentLocResolved]);

    // ── Route calculation (unchanged) ───────────────────────────────────────
    useEffect(() => {
        const fromLat = formData.from?.latitude ?? formData.from?.lat;
        const fromLng = formData.from?.longitude ?? formData.from?.lng;
        const toLat = formData.to?.latitude ?? formData.to?.lat;
        const toLng = formData.to?.longitude ?? formData.to?.lng;
        if (fromLat != null && fromLng != null && toLat != null && toLng != null) {
            http.get('/rides/estimate', {
                params: {
                    pickupLat: fromLat, pickupLng: fromLng,
                    dropoffLat: toLat, dropoffLng: toLng,
                    waypoints: (waypoints || []).filter(wp => wp.latitude && wp.longitude).map(wp => ({ lat: wp.latitude, lng: wp.longitude })),
                },
            }).then(r => {
                const data = r.data?.data || r.data;
                const distanceM = data?.distanceM || data?.distance_meters;
                const durationS = data?.durationS || data?.duration_seconds;
                if (distanceM && durationS) setRouteInfo({ distanceM, durationS });
                const geo = data?.geometry;
                if (geo) {
                    setRouteGeometry({ ...geo, coordinates: [[Number(fromLng), Number(fromLat)], ...(geo.coordinates ?? []), [Number(toLng), Number(toLat)]] });
                }
            }).catch(() => {});
            if (cameraRef.current) {
                cameraRef.current.fitBounds(
                    [Math.max(Number(fromLng), Number(toLng)), Math.max(Number(fromLat), Number(toLat))],
                    [Math.min(Number(fromLng), Number(toLng)), Math.min(Number(fromLat), Number(toLat))],
                    [50, 50, 50, 50], 1000,
                );
            }
        }
    }, [formData.from, formData.to, waypoints]);

    const arrivalTime = useMemo(() => {
        if (!routeInfo?.durationS) return null;
        return new Date(formData.time.getTime() + routeInfo.durationS * 1000);
    }, [formData.time, routeInfo]);

    // ── Price recalculation (unchanged) ─────────────────────────────────────
    useEffect(() => {
        if (routeInfo) {
            const selectedVehicle = vehicles?.find((v: any) => v.id === formData.vehicleId);
            const condition = selectedVehicle?.condition || 'bon';
            const fareResult = FareService.calculateCarpoolFare({ distanceM: routeInfo.distanceM, driverTip: formData.driverTip, vehicleCondition: condition });
            const newPrice = fareResult.farePerSeatDa.toString();
            if (formData.price !== newPrice) setFormData(prev => ({ ...prev, price: newPrice }));
        }
    }, [routeInfo, formData.driverTip, formData.vehicleId, vehicles]);

    // ── Publish mutation (unchanged) ────────────────────────────────────────
    const publishMutation = useMutation({
        mutationFn: tripsApi.create,
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] });
            queryClient.invalidateQueries({ queryKey: ['driver-upcoming'] });
            queryClient.invalidateQueries({ queryKey: ['recent-trips'] });
            setShowSuccess(true);
            setTimeout(() => {
                navigation.navigate('DriverTrips');
                setTimeout(() => {
                    setShowSuccess(false);
                    setStep(1);
                    setFormData({ from: null, to: null, date: new Date(), time: new Date(), seats: 4, price: '', vehicleId: vehicles?.[0]?.id || null, smoking: false, pets: false, luggage: true, music: true, chatty: true, negotiable: false, driverTip: 0, tripRequestId: null });
                    resetWaypoints();
                    setRouteGeometry(null);
                    setRouteInfo(null);
                }, 500);
            }, 2000);
        },
        onError: (error: any) => {
            Alert.alert('Erreur', error.response?.data?.message || 'Une erreur est survenue.');
        },
    });

    // ── Navigation handlers (unchanged) ─────────────────────────────────────
    const handleNext = () => {
        if (step === 1 && (!formData.from || !formData.to)) { Alert.alert('Attention', 'Veuillez choisir le départ et la destination.'); return; }
        if (step === 2 && !formData.vehicleId) { Alert.alert('Attention', 'Veuillez sélectionner un véhicule.'); return; }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setStep(s => Math.min(s + 1, 4));
    };
    const handleBack = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (step === 1) navigation.goBack(); else setStep(s => s - 1);
    };

    // ── City selection handler (unchanged) ──────────────────────────────────
    const handleSelectCity = async (item: any) => {
        Keyboard.dismiss();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        let coords = item.coordinates;
        let name = item.name;
        let subtitle = item.subtitle;
        if (item._isCurrentLocation && (name === 'Ma position actuelle' || !coords || !item.subtitle)) {
            const feature = await reverseGeocode(coords[0], coords[1]);
            if (feature) { name = feature.place_name || feature.text || name; subtitle = feature.place_name || subtitle; item.context = feature.context; }
        }
        const fullAddress = [name, subtitle, item.place_name, item.text].filter(Boolean).join(', ').trim();
        let wilayaCode = item.code?.toString() || item.wilayaCode?.toString() || extractWilayaFromAddress(fullAddress);
        if (!wilayaCode && item.context) {
            const region = item.context.find((c: any) => c.id?.includes('region'));
            if (region) wilayaCode = extractWilayaFromAddress(region.text);
        }
        if (!wilayaCode) { Alert.alert('Lieu non reconnu', "Impossible d'identifier la wilaya pour ce lieu. Veuillez sélectionner une ville en Algérie.", [{ text: "D'accord" }]); return; }
        const finalItem = { ...item, name, subtitle, code: wilayaCode, wilayaCode, latitude: Number(coords?.[1]) || 36.75, longitude: Number(coords?.[0]) || 3.04 };
        if (selectionType === 'from') { setFormData(prev => ({ ...prev, from: finalItem })); }
        else if (selectionType === 'to') { setFormData(prev => ({ ...prev, to: finalItem })); }
        else if (selectionType === 'waypoint' && activeWaypointIndex !== null) {
            if (activeWaypointIndex >= waypoints.length) { addWaypoint({ cityName: finalItem.name, wilayaCode: finalItem.wilayaCode, latitude: finalItem.latitude, longitude: finalItem.longitude }); }
            else { updateWaypoint(activeWaypointIndex, { cityName: finalItem.name, wilayaCode: finalItem.wilayaCode, latitude: finalItem.latitude, longitude: finalItem.longitude }); }
        }
        closeBottomSheet();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };

    // ── Time picker (unchanged) ─────────────────────────────────────────────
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

    // ── Swap from/to ────────────────────────────────────────────────────────
    const handleSwapLocations = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setFormData(prev => ({ ...prev, from: prev.to, to: prev.from }));
    };

    // ── Publish handler (unchanged) ─────────────────────────────────────────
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
        if (fromWId === null || toWId === null) { Alert.alert('Lieu non reconnu', "Impossible d'identifier la wilaya pour le départ ou la destination."); return; }
        const payload: any = {
            fromWilayaId: fromWId, fromCity: formData.from?.name,
            fromAddress: formData.from?.subtitle || `${formData.from?.name}, Algérie`,
            toWilayaId: toWId, toCity: formData.to?.name,
            toAddress: formData.to?.subtitle || `${formData.to?.name}, Algérie`,
            departureDate: format(formData.date, 'yyyy-MM-dd'),
            departureTime: format(formData.time, 'HH:mm'),
            availableSeats: formData.seats,
            pricePerSeat: Math.max(1, parseInt(formData.price || '1', 10)),
            totalPrice: parseInt(formData.price || '0', 10) * formData.seats,
            vehicleId: formData.vehicleId || undefined,
            smokingAllowed: formData.smoking, petsAllowed: formData.pets, luggageAllowed: formData.luggage,
            distanceKm: routeInfo ? Math.max(1, Math.round(routeInfo.distanceM / 1000)) : undefined,
            durationMinutes: routeInfo ? Math.max(1, Math.round(routeInfo.durationS / 60)) : undefined,
            estimatedArrival: arrivalTime ? format(arrivalTime, 'yyyy-MM-dd HH:mm:ss') : undefined,
            tripRequestId: (formData as any).tripRequestId || undefined,
        };
        const fLat = Number(formData.from?.latitude); const fLng = Number(formData.from?.longitude);
        const tLat = Number(formData.to?.latitude); const tLng = Number(formData.to?.longitude);
        if (!isNaN(fLat) && !isNaN(fLng) && fLat !== 0) { payload.fromLatitude = fLat; payload.fromLongitude = fLng; }
        if (!isNaN(tLat) && !isNaN(tLng) && tLat !== 0) { payload.toLatitude = tLat; payload.toLongitude = tLng; }
        if (waypoints?.length > 0) {
            const valid = waypoints.filter(wp => wp.cityName?.trim() !== '' && wp.wilayaCode);
            if (valid.length > 0) {
                payload.waypoints = valid.map((wp, index) => ({
                    cityName: wp.cityName, wilayaCode: String(wp.wilayaCode).padStart(2, '0'),
                    stopOrder: index + 1, priceFromHere: !isNaN(Number(wp.priceFromHere)) ? Math.max(0, Number(wp.priceFromHere)) : 0,
                }));
            }
        }
        publishMutation.mutate(payload);
    };

    // ── Derived ─────────────────────────────────────────────────────────────
    const selectedVehicle = vehicles?.find((v: any) => v.id === formData.vehicleId);
    const maxSeats = selectedVehicle ? Math.max(1, (selectedVehicle.seats || 5) - 1) : 7;

    const canContinue = step === 1 ? !!(formData.from && formData.to)
        : step === 2 ? !!formData.vehicleId
            : step === 3 ? !!(formData.price && parseInt(formData.price) > 0)
                : true;

    const distKm = routeInfo ? Math.round(routeInfo.distanceM / 1000) : null;
    const durH = routeInfo ? Math.floor(routeInfo.durationS / 3600) : null;
    const durM = routeInfo ? Math.round((routeInfo.durationS % 3600) / 60) : null;

    // ══════════════════════════════════════════════════════════════════════════
    //  STEP RENDERS
    // ══════════════════════════════════════════════════════════════════════════

    const renderStep1 = () => (
        <ScrollView style={gs.stepPage} contentContainerStyle={[gs.scroll, { paddingTop: 32, paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
            <Typography variant="sectionTitle" style={{ fontWeight: '800', color: colors.textPrimary }}>Où allez-vous ?</Typography>
            <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: 20, marginTop: 4 }}>
                Définissez l'itinéraire et la date de votre voyage.
            </Typography>

            {/* ── Map ──────────────────────────────────────────────── */}
            <View style={[gs.mapWrap, { borderColor: colors.border, backgroundColor: isDark ? colors.surfaceElevated : '#F8F8F8' }]}>
                <Mapbox.MapView
                    style={StyleSheet.absoluteFill}
                    styleURL={isDark ? 'mapbox://styles/mapbox/dark-v11' : 'mapbox://styles/mapbox/navigation-day-v1'}
                    logoEnabled={false} attributionEnabled={false}
                >
                    <Mapbox.Camera ref={cameraRef} centerCoordinate={[3.0588, 36.7538]} zoomLevel={5} />
                    {formData.from?.latitude && (
                        <Mapbox.PointAnnotation id="from" coordinate={[Number(formData.from.longitude), Number(formData.from.latitude)]}>
                            <View style={[gs.markerCircle, { backgroundColor: colors.success + '25' }]}>
                                <View style={[gs.markerDot, { backgroundColor: colors.success }]} />
                            </View>
                        </Mapbox.PointAnnotation>
                    )}
                    {formData.to?.latitude && (
                        <Mapbox.PointAnnotation id="to" coordinate={[Number(formData.to.longitude), Number(formData.to.latitude)]}>
                            <View style={[gs.markerCircle, { backgroundColor: '#FF8C0025' }]}>
                                <View style={[gs.markerDot, { backgroundColor: '#FF8C00' }]} />
                            </View>
                        </Mapbox.PointAnnotation>
                    )}
                    {(waypoints || []).map((wp, i) => wp.latitude && wp.longitude && (
                        <Mapbox.PointAnnotation key={`wp-${i}`} id={`wp-${i}`} coordinate={[Number(wp.longitude), Number(wp.latitude)]}>
                            <View style={[gs.markerCircle, { backgroundColor: '#FF8C0020' }]}>
                                <View style={[gs.markerDotSm, { backgroundColor: '#FF8C00' }]} />
                            </View>
                        </Mapbox.PointAnnotation>
                    ))}
                    {routeGeometry && (
                        <Mapbox.ShapeSource id="route" shape={routeGeometry}>
                            <Mapbox.LineLayer id="routeLayer" style={{
                                lineColor: colors.primary, lineWidth: 4,
                                lineJoin: 'round', lineCap: 'round', lineOpacity: 0.85,
                            }} />
                        </Mapbox.ShapeSource>
                    )}
                </Mapbox.MapView>
                {/* Distance pill */}
                {distKm && (
                    <View style={[gs.distPill, { backgroundColor: isDark ? 'rgba(0,0,0,0.8)' : 'rgba(255,255,255,0.95)' }]}>
                        <Navigation size={12} color={colors.primary} />
                        <Typography variant="micro" color={colors.textPrimary} style={{ fontWeight: '800', marginLeft: 6 }}>
                            ~{distKm} km • {durH}h {durM?.toString().padStart(2, '0')}m
                        </Typography>
                    </View>
                )}
            </View>

            {/* ── Location Card ────────────────────────────────────── */}
            {(formData as any).tripRequestId && (
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.success + '20', padding: 12, borderRadius: 12, marginBottom: 12 }}>
                    <ShieldCheck size={18} color={colors.success} style={{ marginRight: 8 }} />
                    <Typography variant="bodyBold" color={colors.success}>Pré-rempli depuis la demande de trajet</Typography>
                </View>
            )}
            <View style={[gs.locCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {/* Departure */}
                <TouchableOpacity style={gs.locRow} onPress={() => openBottomSheet('from')} activeOpacity={0.7}>
                    <View style={[gs.locIcon, { backgroundColor: colors.success + '15' }]}>
                        <MapPin size={18} color={colors.success} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 14 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800', letterSpacing: 0.5 }}>DÉPART</Typography>
                        <Typography variant="bodyBold" color={colors.textPrimary} style={{ marginTop: 2 }} numberOfLines={1}>
                            {formData.from?.name || 'Sélectionner une ville'}
                        </Typography>
                    </View>
                    <ChevronDown size={18} color={colors.textMuted} />
                </TouchableOpacity>

                {/* Connector + Swap + Add stop */}
                <View style={gs.connectorArea}>
                    <View style={[gs.dashedLine, { borderColor: colors.border }]} />
                    {/* Swap button */}
                    <TouchableOpacity style={[gs.swapBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={handleSwapLocations}>
                        <ArrowUpDown size={16} color={colors.primary} />
                    </TouchableOpacity>
                    {/* Add stop */}
                    {waypoints.length < 5 && (
                        <TouchableOpacity
                            style={[gs.addStopPill, { borderColor: colors.border }]}
                            onPress={() => openBottomSheet('waypoint', waypoints.length)}
                        >
                            <Plus size={12} color={colors.textMuted} />
                            <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700', marginLeft: 4 }}>Ajouter un arrêt</Typography>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Waypoints */}
                {waypoints.map((wp, index) => (
                    <View key={index} style={[gs.stopRow, { borderColor: colors.border }]}>
                        <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => openBottomSheet('waypoint', index)}>
                            <View style={[gs.locIcon, { backgroundColor: '#FF8C00' + '15' }]}>
                                <MapPin size={16} color="#FF8C00" />
                            </View>
                            <View style={{ flex: 1, marginLeft: 14 }}>
                                <Typography variant="micro" color="#FF8C00" style={{ fontWeight: '800' }}>ARRÊT {index + 1}</Typography>
                                <Typography variant="bodyBold" color={colors.textPrimary} style={{ marginTop: 2 }}>{wp.cityName || 'Sélectionner'}</Typography>
                            </View>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); removeWaypoint(index); }} style={{ padding: 8 }}>
                            <X size={18} color={colors.textMuted} />
                        </TouchableOpacity>
                    </View>
                ))}

                {/* Destination */}
                <TouchableOpacity style={[gs.locRow, { borderTopWidth: 1, borderTopColor: colors.border + '50' }]} onPress={() => openBottomSheet('to')} activeOpacity={0.7}>
                    <View style={[gs.locIcon, { backgroundColor: '#FF8C00' + '15' }]}>
                        <MapPin size={18} color="#FF8C00" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 14 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800', letterSpacing: 0.5 }}>DESTINATION</Typography>
                        <Typography variant="bodyBold" color={colors.textPrimary} style={{ marginTop: 2 }} numberOfLines={1}>
                            {formData.to?.name || 'Sélectionner une ville'}
                        </Typography>
                    </View>
                    <ChevronDown size={18} color={colors.textMuted} />
                </TouchableOpacity>
            </View>

            {/* ── Date & Time Cards ────────────────────────────────── */}
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                <TouchableOpacity style={[gs.dtCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setShowDatePicker(true)} activeOpacity={0.7}>
                    <View style={[gs.dtIcon, { backgroundColor: colors.primary + '12' }]}><Calendar size={18} color={colors.primary} /></View>
                    <View style={{ marginLeft: 12 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>DATE</Typography>
                        <Typography variant="bodyBold" color={colors.textPrimary}>{format(formData.date, 'd MMM yyyy', { locale: fr })}</Typography>
                    </View>
                </TouchableOpacity>
                <TouchableOpacity style={[gs.dtCard, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setShowTimePicker(true)} activeOpacity={0.7}>
                    <View style={[gs.dtIcon, { backgroundColor: colors.primary + '12' }]}><Clock size={18} color={colors.primary} /></View>
                    <View style={{ marginLeft: 12, flex: 1 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>HEURE</Typography>
                        <Typography variant="bodyBold" color={colors.textPrimary}>{format(formData.time, 'HH:mm')}</Typography>
                    </View>
                </TouchableOpacity>
            </View>

            {/* Estimated arrival */}
            {arrivalTime && (
                <View style={[gs.arrivalLabel, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '25' }]}>
                    <Clock size={14} color={colors.primary} />
                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '700', marginLeft: 8 }}>
                        Heure d'arrivée estimée : {format(arrivalTime, 'HH:mm')}
                    </Typography>
                </View>
            )}
        </ScrollView>
    );

    const renderStep2 = () => (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[gs.scroll, { paddingTop: 32, paddingBottom: insets.bottom + 120 }]} style={gs.stepPage}>
            <Typography variant="sectionTitle" style={{ fontWeight: '800', color: colors.textPrimary }}>Votre véhicule</Typography>
            <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: 20, marginTop: 4 }}>
                Sélectionnez le véhicule pour ce trajet.
            </Typography>

            {/* Vehicle cards - landscape 16:9 */}
            <View style={{ marginBottom: 20 }}>
                {(vehicles ?? []).map((item: any) => {
                    const isSelected = formData.vehicleId === item.id;
                    const photoUrl = vehiclePhotos[item.id];
                    return (
                        <TouchableOpacity
                            key={item.id}
                            activeOpacity={0.85}
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setFormData({ ...formData, vehicleId: item.id }); }}
                            style={[gs.vCard, {
                                borderColor: isSelected ? colors.primary : colors.border,
                                borderWidth: isSelected ? 2.5 : 1,
                            }]}
                        >
                            {photoUrl ? (
                                <Image source={{ uri: photoUrl }} style={gs.vCardBg} contentFit="cover" />
                            ) : (
                                <LinearGradient colors={isDark ? ['#1a1a2e', '#16213e'] : ['#2E7D32', '#1B5E20']} style={gs.vCardBg}>
                                    <Car size={48} color="rgba(255,255,255,0.3)" />
                                </LinearGradient>
                            )}
                            <LinearGradient colors={['transparent', 'rgba(0,0,0,0.75)']} style={gs.vCardGradient} />
                            {/* Text overlay */}
                            <View style={gs.vCardTextOverlay}>
                                <Typography variant="h3" color="#FFF" style={{ fontWeight: '900' }}>{item.make || ''} {item.model}</Typography>
                                <Typography variant="micro" color="rgba(255,255,255,0.75)" style={{ fontWeight: '600' }}>{item.licensePlate || item.license_plate}</Typography>
                            </View>
                            {/* Seats badge */}
                            <View style={[gs.vCardSeatsBadge, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
                                <Users size={12} color="#FFF" />
                                <Typography variant="micro" color="#FFF" style={{ fontWeight: '800', marginLeft: 4 }}>{item.seats || 5}</Typography>
                            </View>
                            {/* Selected checkmark */}
                            {isSelected && (
                                <View style={[gs.vCardCheck, { backgroundColor: colors.primary }]}>
                                    <Check size={16} color="#FFF" strokeWidth={3} />
                                </View>
                            )}
                        </TouchableOpacity>
                    );
                })}
                {/* Add vehicle card */}
                <TouchableOpacity
                    style={[gs.vAddCard, { borderColor: colors.border }]}
                    onPress={() => navigation.navigate('AddVehicle')}
                    activeOpacity={0.7}
                >
                    <Plus size={28} color={colors.textMuted} />
                    <Typography variant="body" color={colors.textMuted} style={{ fontWeight: '700', marginTop: 8 }}>Ajouter un véhicule</Typography>
                </TouchableOpacity>
            </View>

            {/* Seats stepper */}
            <View style={[gs.seatsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800', letterSpacing: 0.5, textAlign: 'center' }}>
                    PLACES DISPONIBLES
                </Typography>
                <View style={gs.seatsRow}>
                    <TouchableOpacity
                        style={[gs.seatBtn, { backgroundColor: colors.primary }]}
                        onPress={() => { setFormData({ ...formData, seats: Math.max(1, formData.seats - 1) }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    >
                        <Minus size={22} color="#FFF" />
                    </TouchableOpacity>
                    <Typography variant="hero" color={colors.primary} style={{ fontSize: 48, fontWeight: '900', minWidth: 60, textAlign: 'center' }}>
                        {formData.seats}
                    </Typography>
                    <TouchableOpacity
                        style={[gs.seatBtn, { backgroundColor: colors.primary }]}
                        onPress={() => { setFormData({ ...formData, seats: Math.min(maxSeats, formData.seats + 1) }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    >
                        <Plus size={22} color="#FFF" />
                    </TouchableOpacity>
                </View>
                <Typography variant="micro" color={colors.textMuted} style={{ textAlign: 'center', marginTop: 4 }}>
                    places proposées aux passagers
                </Typography>
                <SeatIcons filled={formData.seats} total={maxSeats} colors={colors} />
            </View>
        </ScrollView>
    );

    const renderStep3 = () => {
        const TOGGLES = [
            { key: 'smoking', label: 'Fumeur autorisé', desc: 'Les passagers peuvent fumer durant le trajet', Icon: Cigarette, color: '#F97316' },
            { key: 'pets', label: 'Animaux acceptés', desc: 'Animaux de compagnie bienvenus', Icon: PawPrint, color: '#8B5CF6' },
            { key: 'luggage', label: 'Bagages acceptés', desc: 'Grands bagages et valises acceptés', Icon: Briefcase, color: '#3B82F6' },
            { key: 'music', label: 'Musique', desc: 'Musique jouée durant le trajet', Icon: Music, color: '#EC4899' },
            { key: 'chatty', label: 'Discussion', desc: 'Préférence pour discuter durant le trajet', Icon: MessageCircle, color: '#06B6D4' },
        ];

        return (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[gs.scroll, { paddingTop: 32, paddingBottom: insets.bottom + 120 }]} style={gs.stepPage}>
                <Typography variant="sectionTitle" style={{ fontWeight: '800', color: colors.textPrimary }}>Options & Prix</Typography>
                <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: 20, marginTop: 4 }}>
                    Configurez vos préférences et le tarif.
                </Typography>

                {/* Toggle rows */}
                {TOGGLES.map(t => (
                    <View key={t.key} style={[gs.toggleRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={[gs.toggleIcon, { backgroundColor: t.color + '15' }]}>
                            <t.Icon size={18} color={t.color} />
                        </View>
                        <View style={{ flex: 1, marginLeft: 14 }}>
                            <Typography variant="bodyBold" color={colors.textPrimary}>{t.label}</Typography>
                            <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2 }}>{t.desc}</Typography>
                        </View>
                        <Switch
                            value={(formData as any)[t.key]}
                            onValueChange={v => setFormData({ ...formData, [t.key]: v })}
                            trackColor={{ false: isDark ? colors.surfaceElevated : '#E0E0E0', true: colors.primary + '60' }}
                            thumbColor={(formData as any)[t.key] ? colors.primary : isDark ? '#555' : '#F5F5F5'}
                        />
                    </View>
                ))}

                {/* ── Price Section ──────────────────────────────────────── */}
                <View style={[gs.priceCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800', letterSpacing: 0.5 }}>
                            PRIX RECOMMANDÉ PAR PLACE
                        </Typography>
                        <TouchableOpacity style={{ marginLeft: 6 }} onPress={() => Alert.alert('Calcul du prix', `Le prix est calculé sur la base de : ${FARE_CONFIG.BASE_DA} DA de base + ${FARE_CONFIG.PER_KM_DA} DA/km, divisé par ${FARE_CONFIG.SEATS} places, avec un minimum de ${FARE_CONFIG.MIN_FARE_DA} DA.`)}>
                            <Info size={14} color={colors.textMuted} />
                        </TouchableOpacity>
                    </View>

                    <AnimatedPrice value={parseInt(formData.price || '0')} colors={colors} />

                    {isRecalculating && <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 12 }} />}

                    {routeInfo ? (
                        <View style={{ width: '100%', marginTop: 24 }}>
                            <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800', marginBottom: 16, textAlign: 'center' }}>
                                VOTRE COMMISSION
                            </Typography>

                            {/* Quick pills */}
                            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
                                {[0, 0.05, 0.10, 0.15, 0.20].map(val => {
                                    const result = FareService.calculateCarpoolFare({ distanceM: routeInfo.distanceM, driverTip: Math.min(val, 0.10) });
                                    const isSelected = formData.driverTip === val;
                                    return (
                                        <TouchableOpacity
                                            key={val}
                                            onPress={() => {
                                                setFormData({ ...formData, driverTip: val, price: result.farePerSeatDa.toString() });
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                            }}
                                            style={[gs.commPill, {
                                                backgroundColor: isSelected ? colors.primary : isDark ? colors.surfaceElevated : '#FFF',
                                                borderColor: isSelected ? colors.primary : colors.border,
                                            }]}
                                        >
                                            <Typography variant="captionBold" color={isSelected ? '#FFF' : colors.textSecondary}>+{Math.round(val * 100)}%</Typography>
                                            <Typography variant="micro" color={isSelected ? 'rgba(255,255,255,0.8)' : colors.textMuted} style={{ marginTop: 2 }}>{result.farePerSeatDa}</Typography>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {/* Waypoint prices */}
                            {waypoints.length > 0 && formData.price && !isRecalculating && (
                                <View style={[gs.wpPrices, { backgroundColor: isDark ? colors.surfaceElevated : '#FAFAFA', borderColor: colors.border }]}>
                                    <Typography variant="micro" color={colors.textMuted} style={{ marginBottom: 6 }}>Prix depuis les arrêts :</Typography>
                                    {waypoints.map((wp, i) => (
                                        <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                                            <Typography variant="caption" color={colors.textSecondary}>{wp.cityName || `Arrêt ${i + 1}`}</Typography>
                                            <Typography variant="captionBold" color={colors.textPrimary}>{wp.priceFromHere} DA</Typography>
                                        </View>
                                    ))}
                                </View>
                            )}

                            {/* Service fee note */}
                            <View style={[gs.feeNote, { backgroundColor: isDark ? colors.surfaceElevated : '#FFF8E1', borderColor: isDark ? colors.border : '#FFE082' }]}>
                                <Percent size={14} color={isDark ? colors.warning : '#F59E0B'} />
                                <Typography variant="micro" color={colors.textSecondary} style={{ flex: 1, marginLeft: 8 }}>
                                    RohWinBghit retient 15% de frais de service sur votre gain final.
                                </Typography>
                            </View>
                        </View>
                    ) : (
                        <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 10, textAlign: 'center', paddingHorizontal: 40 }}>
                            Sélectionnez d'abord une route pour voir le prix recommandé.
                        </Typography>
                    )}
                </View>

                {/* Prix négociable */}
                <View style={[gs.toggleRow, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 16 }]}>
                    <View style={[gs.toggleIcon, { backgroundColor: colors.primary + '15' }]}>
                        <CircleDollarSign size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 14 }}>
                        <Typography variant="bodyBold" color={colors.textPrimary}>Prix négociable</Typography>
                        <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2 }}>Les passagers peuvent proposer un prix</Typography>
                    </View>
                    <Switch
                        value={formData.negotiable}
                        onValueChange={v => setFormData({ ...formData, negotiable: v })}
                        trackColor={{ false: isDark ? colors.surfaceElevated : '#E0E0E0', true: colors.primary + '60' }}
                        thumbColor={formData.negotiable ? colors.primary : isDark ? '#555' : '#F5F5F5'}
                    />
                </View>
            </ScrollView>
        );
    };

    const renderStep4 = () => {
        const currentPrice = parseInt(formData.price || '0');
        const totalRevenueFull = currentPrice * formData.seats;
        const platformFeeFull = Math.round(totalRevenueFull * 0.15);
        const driverNetFull = totalRevenueFull - platformFeeFull;
        const totalRevenueMin = currentPrice * 1;
        const platformFeeMin = Math.round(totalRevenueMin * 0.15);
        const driverNetMin = totalRevenueMin - platformFeeMin;

        return (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[gs.scroll, { paddingTop: 32, paddingBottom: insets.bottom + 120 }]} style={gs.stepPage}>
                <Typography variant="sectionTitle" style={{ fontWeight: '800', color: colors.textPrimary }}>Récapitulatif</Typography>

                {/* ── Mini map ──────────────────────────────────────── */}
                <View style={[gs.miniMap, { borderColor: colors.border }]}>
                    <Mapbox.MapView
                        style={StyleSheet.absoluteFill}
                        styleURL={isDark ? 'mapbox://styles/mapbox/dark-v11' : 'mapbox://styles/mapbox/light-v11'}
                        logoEnabled={false} attributionEnabled={false}
                        scrollEnabled={false} pitchEnabled={false} rotateEnabled={false} zoomEnabled={false}
                    >
                        <Mapbox.Camera centerCoordinate={[3.05, 36.75]} zoomLevel={4.5} />
                        {formData.from?.latitude && (
                            <Mapbox.PointAnnotation id="r-from" coordinate={[Number(formData.from.longitude), Number(formData.from.latitude)]}>
                                <View style={[gs.markerDot, { backgroundColor: colors.success, width: 10, height: 10, borderRadius: 5 }]} />
                            </Mapbox.PointAnnotation>
                        )}
                        {formData.to?.latitude && (
                            <Mapbox.PointAnnotation id="r-to" coordinate={[Number(formData.to.longitude), Number(formData.to.latitude)]}>
                                <View style={[gs.markerDot, { backgroundColor: '#FF8C00', width: 10, height: 10, borderRadius: 5 }]} />
                            </Mapbox.PointAnnotation>
                        )}
                        {routeGeometry && (
                            <Mapbox.ShapeSource id="r-route" shape={routeGeometry}>
                                <Mapbox.LineLayer id="r-routeLayer" style={{ lineColor: colors.primary, lineWidth: 3, lineJoin: 'round', lineCap: 'round', lineOpacity: 0.8 }} />
                            </Mapbox.ShapeSource>
                        )}
                    </Mapbox.MapView>
                </View>

                {/* ── Route Timeline ─────────────────────────────────── */}
                <View style={[gs.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={gs.timeline}>
                        <View style={gs.tlRow}>
                            <View style={[gs.tlDot, { backgroundColor: colors.success }]} />
                            <Typography variant="bodyBold" color={colors.textPrimary} style={{ flex: 1, marginLeft: 14 }}>{formData.from?.name || '—'}</Typography>
                        </View>
                        {waypoints.map((wp, i) => (
                            <React.Fragment key={i}>
                                <View style={[gs.tlLine, { backgroundColor: colors.border }]} />
                                <View style={gs.tlRow}>
                                    <View style={[gs.tlDotSm, { backgroundColor: '#FF8C00' }]} />
                                    <Typography variant="body" color={colors.textSecondary} style={{ flex: 1, marginLeft: 14 }}>{wp.cityName}</Typography>
                                    <Typography variant="captionBold" color={colors.textPrimary}>{wp.priceFromHere} DA</Typography>
                                </View>
                            </React.Fragment>
                        ))}
                        <View style={[gs.tlLine, { backgroundColor: colors.border }]} />
                        <View style={gs.tlRow}>
                            <View style={[gs.tlDot, { backgroundColor: '#FF8C00' }]} />
                            <Typography variant="bodyBold" color={colors.textPrimary} style={{ flex: 1, marginLeft: 14 }}>{formData.to?.name || '—'}</Typography>
                        </View>
                    </View>

                    <View style={[gs.infoRow, { borderTopColor: colors.border }]}>
                        <Calendar size={16} color={colors.primary} />
                        <Typography variant="caption" color={colors.textSecondary} style={{ flex: 1, marginLeft: 10 }}>
                            {format(formData.date, 'eeee d MMMM', { locale: fr })} à {format(formData.time, 'HH:mm')}{arrivalTime ? ` → ~${format(arrivalTime, 'HH:mm')}` : ''}
                        </Typography>
                    </View>
                    <View style={[gs.infoRow, { borderTopColor: colors.border }]}>
                        <Car size={16} color={colors.primary} />
                        <Typography variant="caption" color={colors.textSecondary} style={{ flex: 1, marginLeft: 10 }}>
                            {selectedVehicle ? `${selectedVehicle.make || ''} ${selectedVehicle.model}` : '—'}
                        </Typography>
                    </View>
                    <View style={[gs.infoRow, { borderTopColor: colors.border }]}>
                        <Users size={16} color={colors.primary} />
                        <Typography variant="caption" color={colors.textSecondary} style={{ flex: 1, marginLeft: 10 }}>{formData.seats} places disponibles</Typography>
                    </View>
                </View>

                {/* ── Earnings Card ──────────────────────────────────── */}
                <Typography variant="sectionTitle" style={{ marginTop: 24, marginBottom: 12, fontWeight: '800', color: colors.textPrimary }}>Estimation financière</Typography>
                <LinearGradient
                    colors={isDark ? ['#0D3B22', '#0A2E1A'] : ['#E8F5E9', '#C8E6C9']}
                    style={[gs.earningsCard, { borderColor: isDark ? colors.primary + '30' : colors.primary + '20' }]}
                >
                    {/* Full breakdown */}
                    <View style={gs.earningsRow}>
                        <Typography variant="body" color={isDark ? 'rgba(255,255,255,0.7)' : colors.textSecondary}>Prix par place</Typography>
                        <Typography variant="bodyBold" color={isDark ? '#FFF' : colors.textPrimary}>{currentPrice} DA</Typography>
                    </View>
                    <View style={gs.earningsRow}>
                        <Typography variant="body" color={isDark ? 'rgba(255,255,255,0.7)' : colors.textSecondary}>× {formData.seats} places</Typography>
                        <Typography variant="bodyBold" color={isDark ? '#FFF' : colors.textPrimary}>{totalRevenueFull} DA</Typography>
                    </View>
                    <View style={gs.earningsRow}>
                        <Typography variant="body" color={isDark ? 'rgba(255,255,255,0.7)' : colors.textSecondary}>− Frais de service (15%)</Typography>
                        <Typography variant="bodyBold" color="#F44336">−{platformFeeFull} DA</Typography>
                    </View>
                    <View style={[gs.earningsDivider, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : colors.border }]} />

                    {/* Side by side gains */}
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                        <View style={[gs.gainBox, { backgroundColor: isDark ? 'rgba(46,139,74,0.2)' : 'rgba(46,139,74,0.1)', borderColor: colors.primary + '30' }]}>
                            <Typography variant="micro" color={colors.primary} style={{ fontWeight: '800' }}>GAIN SI COMPLET</Typography>
                            <Typography variant="h3" color={colors.primary} style={{ fontWeight: '900', marginTop: 4 }}>{Math.max(0, driverNetFull)} DA</Typography>
                            <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2 }}>{formData.seats} passagers</Typography>
                        </View>
                        <View style={[gs.gainBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', borderColor: colors.border }]}>
                            <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>GAIN MINIMUM</Typography>
                            <Typography variant="h3" color={colors.textPrimary} style={{ fontWeight: '900', marginTop: 4 }}>{Math.max(0, driverNetMin)} DA</Typography>
                            <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 2 }}>1 passager</Typography>
                        </View>
                    </View>
                </LinearGradient>

                {/* ── Checklist ──────────────────────────────────────── */}
                <View style={[gs.checklistCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={gs.checkItem}>
                        <View style={[gs.checkIcon, { backgroundColor: colors.success + '15' }]}><ShieldCheck size={16} color={colors.success} /></View>
                        <Typography variant="body" color={colors.textPrimary} style={{ flex: 1, marginLeft: 12 }}>Votre profil est vérifié</Typography>
                    </View>
                    <View style={gs.checkItem}>
                        <View style={[gs.checkIcon, { backgroundColor: colors.success + '15' }]}><Check size={16} color={colors.success} /></View>
                        <Typography variant="body" color={colors.textPrimary} style={{ flex: 1, marginLeft: 12 }}>Véhicule certifié</Typography>
                    </View>
                    <View style={gs.checkItem}>
                        <View style={[gs.checkIcon, { backgroundColor: '#F59E0B' + '15' }]}><AlertTriangle size={16} color="#F59E0B" /></View>
                        <Typography variant="body" color={colors.textSecondary} style={{ flex: 1, marginLeft: 12 }}>
                            Rappel : soyez ponctuel — votre note en dépend
                        </Typography>
                    </View>
                </View>
            </ScrollView>
        );
    };

    // ══════════════════════════════════════════════════════════════════════════
    //  RENDER
    // ══════════════════════════════════════════════════════════════════════════

    return (
        <View style={[gs.container, { backgroundColor: colors.background }]}>
            <SuccessOverlay visible={showSuccess} colors={colors} />

            {/* ── Header ──────────────────────────────────────────── */}
            <View style={[gs.headerWrap, { backgroundColor: colors.surface, borderBottomColor: colors.border, paddingTop: Math.max(insets.top + 10, Platform.OS === 'ios' ? 56 : 40) }]}>
                <View style={gs.headerTop}>
                    <TouchableOpacity onPress={handleBack} style={[gs.backBtn, { backgroundColor: isDark ? colors.surfaceElevated : '#F9F9F9', borderColor: colors.border }]}>
                        <ArrowLeft size={22} color={colors.primary} />
                    </TouchableOpacity>
                    <Typography variant="h3" style={{ fontWeight: '800', color: colors.textPrimary }}>Publier un trajet</Typography>
                    <View style={{ width: 40 }} />
                </View>
                <StepIndicator step={step} colors={colors} isDark={isDark} />
            </View>

            {/* ── Pages (Reanimated slide) ─────────────────────────── */}
            <Animated.View style={[gs.pagesContainer, slideStyle]}>
                {renderStep1()}
                {renderStep2()}
                {renderStep3()}
                {renderStep4()}
            </Animated.View>

            {/* ── Footer Button ────────────────────────────────────── */}
            {!isBottomSheetOpen && (
                <View style={[gs.footer, { bottom: insets.bottom + 16 }]}>
                    <TouchableOpacity
                        style={[gs.ctaBtn, {
                            backgroundColor: canContinue ? colors.primary : colors.border,
                            opacity: canContinue ? 1 : 0.6,
                        }]}
                        activeOpacity={0.8}
                        onPress={() => { if (step === 4) handlePublish(); else handleNext(); }}
                        disabled={!canContinue || publishMutation.isPending}
                    >
                        {publishMutation.isPending ? (
                            <ActivityIndicator size="small" color="#FFF" />
                        ) : (
                            <>
                                <Typography variant="bodyBold" color="#FFF" style={{ fontSize: 17 }}>
                                    {step === 4 ? 'Publier le trajet' : 'Continuer'}
                                </Typography>
                                <View style={gs.ctaIcon}>
                                    {step === 4 ? <Sparkles size={18} color="#FFF" /> : <ArrowRight size={18} color="#FFF" />}
                                </View>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            )}

            {/* ── Bottom Sheet (themed) ───────────────────────────── */}
            <BottomSheetModal
                ref={bottomSheetRef}
                index={0}
                snapPoints={snapPoints}
                topInset={insets.top}
                enablePanDownToClose
                animateOnMount
                backdropComponent={props => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} pressBehavior="close" />}
                handleIndicatorStyle={{ backgroundColor: colors.border }}
                backgroundStyle={{ borderRadius: 32, backgroundColor: colors.surface, overflow: 'hidden' }}
                keyboardBehavior="extend" keyboardBlurBehavior="restore"
                onDismiss={() => { setIsBottomSheetOpen(false); setSheetContent(null); setSearchQuery(''); }}
                onChange={(index) => { setIsBottomSheetOpen(index !== -1); if (index === -1) setSheetContent(null); }}
            >
                <View style={{ flex: 1 }}>
                    <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                        <Typography variant="h3" style={{ marginBottom: 16, color: colors.textPrimary }}>
                            {selectionType === 'from' ? 'Lieu de départ' : selectionType === 'to' ? 'Destination' : 'Ajouter un arrêt'}
                        </Typography>
                        <View style={[gs.searchBox, { backgroundColor: isDark ? colors.surfaceElevated : '#F5F5F5' }]}>
                            <Search size={20} color={colors.textMuted} />
                            <BottomSheetTextInput
                                placeholder="Ex: Tlemcen, Alger..."
                                placeholderTextColor={colors.textMuted}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                blurOnSubmit returnKeyType="search"
                                style={{ flex: 1, marginLeft: 12, fontSize: 16, color: colors.textPrimary, fontWeight: '600' }}
                            />
                            {isFetchingPlaces && <ActivityIndicator size="small" color={colors.primary} />}
                        </View>
                    </View>
                    <BottomSheetFlatList
                        data={filteredWilayas}
                        keyExtractor={(item, index) => item.id || index.toString()}
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 24, borderBottomWidth: 1, borderBottomColor: colors.border + '40' }}
                                onPress={() => handleSelectCity(item)}
                            >
                                <View style={{
                                    width: 44, height: 44, borderRadius: 12,
                                    backgroundColor: isDark ? colors.surfaceElevated : '#F5F5F5',
                                    justifyContent: 'center', alignItems: 'center',
                                }}>
                                    {item._isCurrentLocation ? (
                                        <Navigation size={20} color={colors.primary} />
                                    ) : (
                                        <MapPin size={20} color={item._isWilaya ? '#FF8C00' : colors.primary} />
                                    )}
                                </View>
                                <View style={{ flex: 1, marginLeft: 16 }}>
                                    <Typography variant="bodyBold" color={colors.textPrimary}>{item.name}</Typography>
                                    <Typography variant="micro" color={colors.textMuted}>{item.subtitle}</Typography>
                                </View>
                            </TouchableOpacity>
                        )}
                    />
                </View>
            </BottomSheetModal>

            {/* ── Date Picker Modal ───────────────────────────────── */}
            <Modal visible={showDatePicker} transparent animationType="slide">
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowDatePicker(false)}>
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                    </TouchableOpacity>
                    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 40 }}>
                        <Typography variant="cardTitle" style={{ marginBottom: 20, color: colors.textPrimary }}>Sélectionner la date</Typography>
                        <CalendarPicker selectedDate={formData.date} minDate={startOfToday()} onChange={(d) => { setFormData({ ...formData, date: d }); setShowDatePicker(false); }} />
                    </View>
                </View>
            </Modal>

            {/* ── Time Picker Modal ───────────────────────────────── */}
            <Modal visible={showTimePicker} transparent animationType="slide">
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowTimePicker(false)}>
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                    </TouchableOpacity>
                    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 40 }}>
                        <Typography variant="cardTitle" style={{ marginBottom: 20, color: colors.textPrimary }}>Sélectionner l'heure</Typography>
                        <TimePicker value={currentTimeValue} onChange={handleTimePickerChange} />
                        <Button label="Confirmer" onPress={() => setShowTimePicker(false)} style={{ marginTop: 24 }} />
                    </View>
                </View>
            </Modal>
        </View>
    );
};

// ═══════════════════════════════════════════════════════════════════════════════
//  STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const gs = StyleSheet.create({
    container: { flex: 1 },
    headerWrap: {
        zIndex: 100, borderBottomWidth: 1,
        paddingHorizontal: 20, paddingBottom: 16,
    },
    headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    backBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    pagesContainer: { flexDirection: 'row', width: width * 4, flex: 1, zIndex: 1 },
    stepPage: { width, flex: 1 },
    scroll: { padding: 20 },
    footer: { position: 'absolute', left: 20, right: 20, zIndex: 10 },
    ctaBtn: {
        width: '100%', height: 58, borderRadius: 29,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        ...shadows.lg,
    },
    ctaIcon: {
        width: 34, height: 34, borderRadius: 17,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center', alignItems: 'center', marginLeft: 12,
    },

    // ── Step 1 ────────────────────────────────────────────────
    mapWrap: { height: 220, borderRadius: 24, overflow: 'hidden', marginBottom: 20, borderWidth: 1 },
    markerCircle: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    markerDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2.5, borderColor: '#FFF' },
    markerDotSm: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: '#FFF' },
    distPill: {
        position: 'absolute', top: 14, right: 14,
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 20, ...shadows.sm,
    },
    locCard: { borderRadius: 24, overflow: 'hidden', borderWidth: 1 },
    locRow: { flexDirection: 'row', alignItems: 'center', padding: 18 },
    locIcon: { width: 42, height: 42, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    connectorArea: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: 18, gap: 12, paddingVertical: 2,
    },
    dashedLine: { flex: 1, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
    swapBtn: {
        width: 36, height: 36, borderRadius: 18,
        justifyContent: 'center', alignItems: 'center',
        borderWidth: 1.5, ...shadows.sm,
    },
    addStopPill: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed',
    },
    stopRow: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 18, paddingVertical: 12,
        borderTopWidth: 1,
    },
    dtCard: {
        flex: 1, flexDirection: 'row', alignItems: 'center',
        padding: 16, borderRadius: 20, borderWidth: 1,
    },
    dtIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    arrivalLabel: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, paddingVertical: 10,
        borderRadius: 14, marginTop: 12, borderWidth: 1,
    },

    // ── Step 2 ────────────────────────────────────────────────
    vCard: {
        width: '100%', height: 180, borderRadius: 24,
        overflow: 'hidden', marginBottom: 14, position: 'relative',
    },
    vCardBg: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
    vCardGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 100 },
    vCardTextOverlay: { position: 'absolute', bottom: 18, left: 20 },
    vCardSeatsBadge: {
        position: 'absolute', top: 14, left: 14,
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
    },
    vCardCheck: {
        position: 'absolute', top: 14, right: 14,
        width: 32, height: 32, borderRadius: 16,
        justifyContent: 'center', alignItems: 'center',
    },
    vAddCard: {
        width: '100%', height: 100, borderRadius: 24,
        borderWidth: 2, borderStyle: 'dashed',
        justifyContent: 'center', alignItems: 'center',
    },
    seatsCard: {
        borderRadius: 24, padding: 24, borderWidth: 1,
        alignItems: 'center',
    },
    seatsRow: {
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'center', gap: 24, marginTop: 16,
    },
    seatBtn: {
        width: 52, height: 52, borderRadius: 16,
        justifyContent: 'center', alignItems: 'center',
    },

    // ── Step 3 ────────────────────────────────────────────────
    toggleRow: {
        flexDirection: 'row', alignItems: 'center',
        padding: 18, borderRadius: 20, marginBottom: 10,
        borderWidth: 1,
    },
    toggleIcon: { width: 42, height: 42, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    priceCard: {
        borderRadius: 24, padding: 24, alignItems: 'center',
        borderWidth: 1, marginTop: 8,
    },
    commPill: {
        flex: 1, paddingVertical: 12, borderRadius: 14,
        borderWidth: 1.5, alignItems: 'center',
    },
    wpPrices: {
        marginTop: 20, padding: 16, borderRadius: 14, borderWidth: 1,
    },
    feeNote: {
        flexDirection: 'row', alignItems: 'center',
        marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1,
    },

    // ── Step 4 ────────────────────────────────────────────────
    miniMap: { height: 160, borderRadius: 20, overflow: 'hidden', marginBottom: 20, marginTop: 12, borderWidth: 1 },
    summaryCard: {
        borderRadius: 24, padding: 24, borderWidth: 1, marginBottom: 4,
    },
    timeline: { marginBottom: 16 },
    tlRow: { flexDirection: 'row', alignItems: 'center' },
    tlDot: { width: 12, height: 12, borderRadius: 6 },
    tlDotSm: { width: 8, height: 8, borderRadius: 4, marginLeft: 2 },
    tlLine: { width: 2, height: 18, marginLeft: 5, borderRadius: 1 },
    infoRow: {
        flexDirection: 'row', alignItems: 'center',
        paddingVertical: 12, borderTopWidth: 1,
    },
    earningsCard: {
        borderRadius: 24, padding: 24, borderWidth: 1,
    },
    earningsRow: {
        flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10,
    },
    earningsDivider: { height: 1, marginVertical: 14 },
    gainBox: {
        flex: 1, borderRadius: 16, padding: 16,
        alignItems: 'center', borderWidth: 1,
    },
    checklistCard: {
        borderRadius: 24, padding: 20, borderWidth: 1, marginTop: 20,
    },
    checkItem: {
        flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    },
    checkIcon: {
        width: 32, height: 32, borderRadius: 10,
        justifyContent: 'center', alignItems: 'center',
    },

    // ── Bottom Sheet ─────────────────────────────────────────
    searchBox: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: 16, paddingHorizontal: 16, height: 52,
    },
});

// ─────────────────────────────────────────────────────────────────
// ELIGIBILITY GATE — covers every navigation entry point to this
// screen: a driver without a verified identity AND a verified vehicle
// cannot publish (the server enforces the same rule on POST /trips)
// ─────────────────────────────────────────────────────────────────
const RequirementRow = ({ ok, label, actionLabel, onAction, colors }: {
    ok: boolean; label: string; actionLabel?: string; onAction?: () => void; colors: any;
}) => (
    <View style={gateStyles.reqRow}>
        <View style={[gateStyles.reqIcon, { backgroundColor: ok ? (colors.successLight ?? '#DCFCE7') : (colors.errorLight ?? '#FEE2E2') }]}>
            {ok ? <Check size={16} color={colors.success ?? '#22C55E'} /> : <X size={16} color={colors.error ?? '#EF4444'} />}
        </View>
        <View style={{ flex: 1 }}>
            <Typography variant="bodyMedium" color={colors.textPrimary}>{label}</Typography>
            {!ok && actionLabel && onAction && (
                <TouchableOpacity onPress={onAction} hitSlop={{ top: 6, bottom: 6 }}>
                    <Typography variant="caption" color={colors.primary} style={{ fontWeight: '700', marginTop: 2 }}>
                        {actionLabel} →
                    </Typography>
                </TouchableOpacity>
            )}
        </View>
    </View>
);

const PublishTripScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const eligibility = useDriverEligibility();

    if (eligibility.loading) {
        return (
            <View style={[gateStyles.center, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!eligibility.canPublish) {
        return (
            <View style={[gateStyles.container, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={[gateStyles.backBtn, { backgroundColor: colors.surface }]}>
                    <ArrowLeft size={22} color={colors.textPrimary} />
                </TouchableOpacity>

                <View style={gateStyles.body}>
                    <View style={[gateStyles.hero, { backgroundColor: colors.primary + '15' }]}>
                        <ShieldCheck size={44} color={colors.primary} />
                    </View>
                    <Typography variant="h3" align="center" style={{ marginBottom: 8 }}>
                        Publication verrouillée
                    </Typography>
                    <Typography variant="body" color={colors.textSecondary} align="center" style={{ marginBottom: 28, lineHeight: 21 }}>
                        Pour la sécurité des passagers, deux conditions sont requises avant de publier un trajet :
                    </Typography>

                    <View style={[gateStyles.reqCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <RequirementRow
                            ok={eligibility.identityVerified}
                            label="Identité vérifiée"
                            actionLabel="Vérifier mon identité"
                            onAction={() => navigation.navigate('Verification', { screen: 'VerificationIntro' })}
                            colors={colors}
                        />
                        <View style={[gateStyles.divider, { backgroundColor: colors.border }]} />
                        <RequirementRow
                            ok={eligibility.hasVerifiedVehicle}
                            label={eligibility.hasVehicle
                                ? 'Véhicule validé par un administrateur'
                                : 'Ajouter un véhicule (avec photos)'}
                            actionLabel={eligibility.hasVehicle ? 'Voir mes véhicules' : 'Ajouter mon véhicule'}
                            onAction={() => navigation.navigate(eligibility.hasVehicle ? 'DriverVehicles' : 'AddVehicle')}
                            colors={colors}
                        />
                    </View>

                    {eligibility.hasVehicle && !eligibility.hasVerifiedVehicle && (
                        <Typography variant="caption" color={colors.textMuted} align="center" style={{ marginTop: 16 }}>
                            Votre véhicule est en attente de validation — vous serez notifié dès qu'il sera approuvé.
                        </Typography>
                    )}
                </View>
            </View>
        );
    }

    return <PublishTripScreenInner />;
};

const gateStyles = StyleSheet.create({
    container: { flex: 1, paddingHorizontal: spacing.xl },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    backBtn: {
        width: 42, height: 42, borderRadius: 14,
        justifyContent: 'center', alignItems: 'center',
        ...shadows.sm,
    },
    body: { flex: 1, justifyContent: 'center', paddingBottom: 80 },
    hero: {
        width: 92, height: 92, borderRadius: 46, alignSelf: 'center',
        justifyContent: 'center', alignItems: 'center', marginBottom: 20,
    },
    reqCard: { borderRadius: 18, borderWidth: 1, padding: spacing.lg },
    reqRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    reqIcon: {
        width: 32, height: 32, borderRadius: 16,
        justifyContent: 'center', alignItems: 'center',
    },
    divider: { height: 1, marginVertical: 4 },
});

export default PublishTripScreen;