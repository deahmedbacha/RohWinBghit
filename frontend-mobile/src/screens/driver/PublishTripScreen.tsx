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
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    ArrowRight,
    MapPin,
    Car,
    Users,
    Settings2,
    ChevronRight,
    Check,
    Calendar,
    Clock,
    CircleDollarSign,
    Search,
    X,
    ShieldCheck,
    Info,
    Minus,
    Plus,
    Zap,
    ChevronDown
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox';
import BlurBox from '../../components/common/BlurBox';
import { Image } from 'expo-image';
import http from '../../services/http';
import { useUserStore } from '../../store/userStore';


import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { Container } from '../../components/common/Container';
import { LoadingState } from '../../components/common/States';
import { tripsApi, wilayasApi, vehiclesApi } from '../../services/api';
import { FareService } from '../../services/fare.service';
import { useWaypoints } from '../../hooks/useWaypoints';
import { searchCities, AlgerianCity } from '../../data/algerianCities';

const { width } = Dimensions.get('window');

const D = {
    primary: '#46C96B',
    dark: '#32A855',
    dim: 'rgba(70,201,107,0.12)',
    light: '#D0F2DA',
    fade: 'rgba(70,201,107,0.08)',
    bg: '#F9FFF9',
    sand: '#F0FAF3',
    sandDark: '#D0F2DA',
    ink: '#232323',
    inkMid: '#4A4A4A',
    inkFaint: '#8E8E8E',
    white: '#FFFFFF',
    success: '#2E7D52',
    successDim: 'rgba(46,125,82,0.10)',
    border: 'rgba(28,28,28,0.07)',
    shadow: 'rgba(28,28,28,0.08)',
};

const PublishTripScreen = () => {
    const navigation = useNavigation<any>();
    const queryClient = useQueryClient();
    const { identityStatus, showVerificationModal } = useUserStore();
    const [step, setStep] = useState(1);

    // Form State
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
        driverTip: 0, // 0, 0.05, 0.10
    });

    const [routeGeometry, setRouteGeometry] = useState<any>(null);
    const [routeInfo, setRouteInfo] = useState<{ distanceM: number; durationS: number } | null>(null);
    const cameraRef = useRef<MapboxCameraRef>(null);

    const [modalVisible, setModalVisible] = useState(false);
    const [selectionType, setSelectionType] = useState<'from' | 'to' | 'waypoint'>('from');
    const [activeWaypointIndex, setActiveWaypointIndex] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);
    const [showWaypoints, setShowWaypoints] = useState(false); // Toggle for waypoints

    const {
        waypoints,
        addWaypoint,
        updateWaypoint,
        removeWaypoint,
        isRecalculating
    } = useWaypoints({
        initialPrice: parseInt(formData.price || '0'),
        onWaypointsChange: (wp) => {
            // Optional: Handle save event if needed
        }
    });

    const slideAnim = useRef(new Animated.Value(0)).current;

    const { data: wilayasData, isLoading: wilayasLoading } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => {
            const res = await wilayasApi.getAll();
            return res.data.data;
        },
    });

    const { data: vehicles } = useQuery({
        queryKey: ['my-vehicles'],
        queryFn: async () => {
            const res = await vehiclesApi.getMyVehicles();
            return res.data.data;
        },
    });

    // Auto-select vehicle if only one exists
    useEffect(() => {
        if (vehicles && vehicles.length === 1 && !formData.vehicleId) {
            setFormData(prev => ({ ...prev, vehicleId: vehicles[0].id }));
        }
    }, [vehicles]);

    const filteredWilayas = useMemo(() => {
        if (selectionType === 'waypoint') {
            return searchCities(searchQuery);
        }
        const base = wilayasData ?? [];
        return base.filter((w: any) =>
            w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            w.name_ar?.includes(searchQuery)
        );
    }, [wilayasData, searchQuery, selectionType]);

    useEffect(() => {
        Animated.spring(slideAnim, {
            toValue: -(step - 1) * width,
            useNativeDriver: Platform.OS !== 'web',
            tension: 40,
            friction: 8,
        }).start();
    }, [step]);

    // Fetch route for inter-city preview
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
                }
            })
                .then(r => {
                    const data = r.data?.data || r.data;
                    const geo = data?.geometry;
                    const distanceM = data?.distanceM || data?.distance_meters;
                    const durationS = data?.durationS || data?.duration_seconds;

                    if (distanceM && durationS) {
                        setRouteInfo({ distanceM, durationS });
                    }

                    if (geo) {
                        // Ensure the line touches markers
                        setRouteGeometry({
                            ...geo,
                            coordinates: [
                                [Number(fromLng), Number(fromLat)],
                                ...(geo.coordinates ?? []),
                                [Number(toLng), Number(toLat)]
                            ]
                        });
                    }
                })
                .catch(() => { });

            // Fit camera to bounds
            if (cameraRef.current) {
                const minLat = Math.min(Number(fromLat), Number(toLat));
                const maxLat = Math.max(Number(fromLat), Number(toLat));
                const minLng = Math.min(Number(fromLng), Number(toLng));
                const maxLng = Math.max(Number(fromLng), Number(toLng));

                cameraRef.current.fitBounds(
                    [maxLng, maxLat],
                    [minLng, minLat],
                    [50, 50, 50, 50],
                    1000
                );
            }
        } else {
            setRouteGeometry(null);
            if (fromLat && fromLng && cameraRef.current) {
                cameraRef.current.setCamera({
                    centerCoordinate: [Number(fromLng), Number(fromLat)],
                    zoomLevel: 12,
                    animationDuration: 1000
                });
            }
        }
    }, [formData.from, formData.to]);

    // Recalculate and apply price whenever route, tip OR vehicle changes
    useEffect(() => {
        if (routeInfo) {
            // Find selected vehicle to get its condition
            const selectedVehicle = vehicles?.find((v: any) => v.id === formData.vehicleId);
            const condition = selectedVehicle?.condition || 'bon';

            const fareResult = FareService.calculateCarpoolFare({
                distanceM: routeInfo.distanceM,
                driverTip: formData.driverTip,
                vehicleCondition: condition,
            });
            const newPrice = fareResult.farePerSeatDa.toString();
            if (formData.price !== newPrice) {
                setFormData(prev => ({ ...prev, price: newPrice }));
            }
        }
    }, [routeInfo, formData.driverTip, formData.vehicleId, vehicles]);

    // Calculate arrival time based on duration
    const arrivalTime = useMemo(() => {
        if (!routeInfo || !routeInfo.durationS) return null;
        return new Date(formData.time.getTime() + routeInfo.durationS * 1000);
    }, [formData.time, routeInfo]);

    const publishMutation = useMutation({
        mutationFn: tripsApi.create,
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] });
            queryClient.invalidateQueries({ queryKey: ['driver-upcoming'] });

            // Navigate first to see the change
            navigation.navigate('DriverTrips');

            // Reset state after a short delay so the user doesn't see the screen flip back to Step 1 during transition
            setTimeout(() => {
                setStep(1);
                setFormData({
                    from: null,
                    to: null,
                    date: new Date(),
                    time: new Date(),
                    seats: 4,
                    price: '',
                    vehicleId: vehicles && vehicles.length > 0 ? vehicles[0].id : null,
                    smoking: false,
                    pets: false,
                    luggage: true,
                    driverTip: 0,
                });
            }, 500);
        },
        onError: (error: any) => {
            console.warn('[PublishTrip Error]', error.response?.data || error.message);
            Alert.alert(
                'Erreur de publication',
                error.response?.data?.message || 'Une erreur est survenue lors de la création du trajet. Vérifiez vos informations.'
            );
        }
    });

    const handleNext = () => setStep(s => Math.min(s + 1, 4));
    const handleBack = () => {
        if (step === 1) navigation.goBack();
        else setStep(s => s - 1);
    };

    const selectWilaya = (item: any) => {
        if (selectionType === 'from') {
            setFormData({ ...formData, from: item });
        } else if (selectionType === 'to') {
            setFormData({ ...formData, to: item });
        } else if (selectionType === 'waypoint' && activeWaypointIndex !== null) {
            updateWaypoint(activeWaypointIndex, {
                cityName: item.name,
                wilayaCode: item.wilayaCode || item.code.toString()
            });
        }
        setModalVisible(false);
        setSearchQuery('');
        setActiveWaypointIndex(null);
    };

    const isWeb = Platform.OS === 'web';

    const onDateChange = (event: any, selectedDate?: Date) => {
        setShowDatePicker(Platform.OS === 'ios');
        if (selectedDate) setFormData({ ...formData, date: selectedDate });
    };

    const onTimeChange = (event: any, selectedTime?: Date) => {
        setShowTimePicker(Platform.OS === 'ios');
        if (selectedTime) setFormData({ ...formData, time: selectedTime });
    };

    const renderStepIndicator = () => (
        <View style={styles.stepIndicatorWrapper}>
            <View style={styles.stepIndicator}>
                {[1, 2, 3, 4].map(i => (
                    <View key={i} style={[styles.stepLine, step >= i && { backgroundColor: D.primary }, step === i && styles.stepLineCurrent]} />
                ))}
            </View>
            <Typography variant="micro" color={D.inkMid} style={{ marginTop: 12, fontWeight: '900', letterSpacing: 1.5 }}>
                ÉTAPE {step} SUR 4
            </Typography>
        </View>
    );

    const renderStep1 = () => (
        <ScrollView
            style={styles.stepPage}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
        >
            <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Où allez-vous ?</Typography>
            <Typography variant="body" color={D.inkFaint} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Définissez l'itinéraire et la date de votre voyage.
            </Typography>

            <View style={styles.inputGroup}>
                <View style={styles.mapPreview}>
                    {isMapboxAvailable() ? (
                        <Mapbox.MapView
                            style={StyleSheet.absoluteFill}
                            styleURL="mapbox://styles/mapbox/light-v11"
                            logoEnabled={false}
                            attributionEnabled={false}
                            scrollEnabled={false}
                            pitchEnabled={false}
                            rotateEnabled={false}
                        >
                            <Mapbox.Camera
                                ref={cameraRef}
                                centerCoordinate={[3.0588, 36.7538]}
                                zoomLevel={5}
                            />
                            {formData.from?.latitude && (
                                <Mapbox.PointAnnotation id="from" coordinate={[Number(formData.from.longitude), Number(formData.from.latitude)]}>
                                    <View style={styles.marker}><MapPin size={24} color={D.primary} /></View>
                                </Mapbox.PointAnnotation>
                            )}
                            {formData.to?.latitude && (
                                <Mapbox.PointAnnotation id="to" coordinate={[Number(formData.to.longitude), Number(formData.to.latitude)]}>
                                    <View style={styles.marker}><MapPin size={24} color={colors.warning} /></View>
                                </Mapbox.PointAnnotation>
                            )}
                            {routeGeometry && (
                                <Mapbox.ShapeSource id="route" shape={routeGeometry}>
                                    <Mapbox.LineLayer
                                        id="routeLayer"
                                        style={{
                                            lineColor: D.primary,
                                            lineWidth: 5,
                                            lineJoin: 'round',
                                            lineCap: 'round',
                                            lineOpacity: 0.8
                                        }}
                                    />
                                </Mapbox.ShapeSource>
                            )}
                        </Mapbox.MapView>
                    ) : (
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: D.ink }]} />
                    )}
                    <View style={styles.mapOverlay}>
                        <BlurBox intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                        <Typography variant="micro" color={D.white} style={{ fontWeight: '800' }}>APERÇU DE L'ITINÉRAIRE</Typography>
                    </View>
                </View>

                <TouchableOpacity
                    style={styles.inputBox}
                    onPress={() => { setSelectionType('from'); setModalVisible(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    activeOpacity={0.7}
                >
                    <View style={[styles.iconBox, { backgroundColor: D.dim }]}>
                        <MapPin size={20} color={D.primary} />
                    </View>
                    <View style={styles.inputContent}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>VILLE DE DÉPART</Typography>
                        <Typography variant="bodyBold" style={{ marginTop: 2 }}>
                            {formData.from ? formData.from.name : 'Sélectionner une ville'}
                        </Typography>
                    </View>
                    <ChevronDown size={20} color={D.border} />
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.inputBox}
                    onPress={() => { setSelectionType('to'); setModalVisible(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    activeOpacity={0.7}
                >
                    <View style={[styles.iconBox, { backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}>
                        <MapPin size={20} color={colors.warning} />
                    </View>
                    <View style={styles.inputContent}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>DESTINATION</Typography>
                        <Typography variant="bodyBold" style={{ marginTop: 2 }}>
                            {formData.to ? formData.to.name : 'Sélectionner une ville'}
                        </Typography>
                    </View>
                    <ChevronDown size={20} color={D.border} />
                </TouchableOpacity>
            </View>

            <View style={styles.row}>
                <TouchableOpacity style={styles.halfInput} onPress={() => { setShowDatePicker(!isWeb); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} activeOpacity={0.7}>
                    <View style={styles.miniIconBox}>
                        <Calendar size={16} color={D.primary} />
                    </View>
                    <View style={{ marginLeft: 12 }}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>DATE</Typography>
                        <Typography variant="captionBold">
                            {format(formData.date, 'd MMM yyyy', { locale: fr })}
                        </Typography>
                    </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.halfInput} onPress={() => { setShowTimePicker(!isWeb); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} activeOpacity={0.7}>
                    <View style={styles.miniIconBox}>
                        <Clock size={16} color={D.primary} />
                    </View>
                    <View style={{ marginLeft: 12, flex: 1 }}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '700' }}>HEURE</Typography>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Typography variant="captionBold">
                                {format(formData.time, 'HH:mm')}
                            </Typography>
                            {arrivalTime && (
                                <View style={{ backgroundColor: D.fade, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                                    <Typography variant="micro" color={D.primary} style={{ fontWeight: '800' }}>
                                        ~{format(arrivalTime, 'HH:mm')}
                                    </Typography>
                                </View>
                            )}
                        </View>
                    </View>
                </TouchableOpacity>
            </View>

            {/* Waypoints Switch & List */}
            <View style={{ marginTop: spacing.lg }}>
                <View style={styles.optionItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.miniIconBox, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}><MapPin size={16} color="#3B82F6" /></View>
                        <View style={{ marginLeft: 12 }}>
                            <Typography variant="bodyBold">Ajouter des arrêts</Typography>
                            <Typography variant="micro" color={D.inkFaint}>Passagers peuvent monter en route</Typography>
                        </View>
                    </View>
                    <Switch
                        value={showWaypoints}
                        onValueChange={v => {
                            setShowWaypoints(v);
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            if (v && waypoints.length === 0) {
                                addWaypoint({ cityName: '' });
                            }
                        }}
                        trackColor={{ false: '#E2E8F0', true: D.primary }}
                    />
                </View>

                {showWaypoints && (
                    <View style={styles.waypointsContainer}>
                        {waypoints.map((wp, index) => (
                            <View key={index} style={styles.waypointCard}>
                                <TouchableOpacity
                                    style={styles.wpInputBox}
                                    onPress={() => {
                                        setSelectionType('waypoint');
                                        setActiveWaypointIndex(index);
                                        setModalVisible(true);
                                    }}
                                >
                                    <View style={styles.wpIconLine}>
                                        <View style={[styles.dot, { backgroundColor: '#3B82F6' }]} />
                                        <View style={styles.dashedLine} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Typography variant="micro" color={D.inkFaint}>Arrêt {index + 1}</Typography>
                                        <Typography variant="bodyBold" style={{ marginTop: 2 }}>
                                            {wp.cityName || 'Sélectionner une ville'}
                                        </Typography>
                                    </View>
                                </TouchableOpacity>

                                {/* Delete btn */}
                                <TouchableOpacity
                                    style={styles.wpDeleteBtn}
                                    onPress={() => removeWaypoint(index)}
                                >
                                    <X size={16} color="#E74C3C" />
                                </TouchableOpacity>
                            </View>
                        ))}

                        {waypoints.length < 3 && (
                            <TouchableOpacity
                                style={styles.addWpBtn}
                                onPress={() => addWaypoint({ cityName: '' })}
                            >
                                <Plus size={16} color={D.primary} />
                                <Typography variant="caption" color={D.primary} style={{ marginLeft: 6, fontWeight: '600' }}>
                                    Ajouter un autre arrêt
                                </Typography>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </View>

            {/* Date Pickers */}
            {showDatePicker && !isWeb && (
                <DateTimePicker
                    value={formData.date}
                    mode="date"
                    display="default"
                    onChange={onDateChange}
                    minimumDate={new Date()}
                />
            )}

            {showTimePicker && !isWeb && (
                <DateTimePicker
                    value={formData.time}
                    mode="time"
                    display="default"
                    onChange={onTimeChange}
                />
            )}

        </ScrollView>
    );

    const renderStep2 = () => (
        <ScrollView
            style={styles.stepPage}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
        >
            <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Votre véhicule</Typography>
            <Typography variant="body" color={D.inkFaint} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Sélectionnez le véhicule et le nombre de places.
            </Typography>

            <View style={{ height: 160 }}>
                <FlatList
                    data={vehicles ?? []}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(item, index) => (item?.id || index).toString()}
                    contentContainerStyle={{ paddingVertical: 10 }}
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            activeOpacity={0.9}
                            style={[styles.vehicleCard, formData.vehicleId === item.id && styles.vehicleCardActive]}
                            onPress={() => { setFormData({ ...formData, vehicleId: item.id }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        >
                            <View style={[styles.vehicleIconCircle, formData.vehicleId === item.id && { backgroundColor: '#FFF' }]}>
                                <Car size={24} color={formData.vehicleId === item.id ? D.primary : D.inkFaint} />
                            </View>
                            <Typography variant="bodyBold" color={formData.vehicleId === item.id ? D.white : D.ink} style={{ marginTop: 12 }}>{item.model}</Typography>
                            <Typography variant="micro" color={formData.vehicleId === item.id ? 'rgba(255,255,255,0.7)' : D.inkFaint}>{item.licensePlate || item.license_plate}</Typography>
                            {formData.vehicleId === item.id && <View style={styles.checkBadge}><Check size={10} color={D.primary} /></View>}
                        </TouchableOpacity>
                    )}
                    ListFooterComponent={
                        vehicles && vehicles.length > 0 ? (
                            <TouchableOpacity
                                style={[styles.vehicleCard, { borderStyle: 'dashed', borderWidth: 2, borderColor: D.border, backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center' }]}
                                onPress={() => navigation.navigate('AddVehicle')}
                            >
                                <Plus size={32} color={D.border} />
                                <Typography variant="micro" color={D.inkFaint} style={{ marginTop: 8 }}>Nouveau</Typography>
                            </TouchableOpacity>
                        ) : null
                    }
                    ListEmptyComponent={
                        <TouchableOpacity
                            style={styles.emptyVehicles}
                            onPress={() => navigation.navigate('AddVehicle')}
                        >
                            <Plus size={32} color={D.border} />
                            <Typography variant="caption" color={D.inkFaint} style={{ marginTop: 8 }}>Ajouter un véhicule</Typography>
                        </TouchableOpacity>
                    }
                />
            </View>

            <View style={styles.seatCounter}>
                <View>
                    <Typography variant="bodyBold">Places disponibles</Typography>
                    <Typography variant="micro" color={D.inkFaint}>Sans compter le conducteur</Typography>
                </View>
                <View style={styles.counterOps}>
                    <TouchableOpacity
                        style={styles.counterBtn}
                        onPress={() => { setFormData({ ...formData, seats: Math.max(1, formData.seats - 1) }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    >
                        <Minus size={20} color={D.primary} />
                    </TouchableOpacity>
                    <View style={styles.seatValue}>
                        <Typography variant="h2" style={{ fontWeight: '900' }}>{formData.seats}</Typography>
                    </View>
                    <TouchableOpacity
                        style={styles.counterBtn}
                        onPress={() => { setFormData({ ...formData, seats: Math.min(8, formData.seats + 1) }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    >
                        <Plus size={20} color={D.primary} />
                    </TouchableOpacity>
                </View>
            </View>

        </ScrollView>
    );

    const renderStep3 = () => (
        <ScrollView
            style={styles.stepPage}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
        >
            <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Options & Prix</Typography>
            <Typography variant="body" color={D.inkFaint} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Quelles sont vos préférences de voyage ?
            </Typography>

            <View style={styles.optionsList}>
                <View style={styles.optionItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.miniIconBox, { backgroundColor: 'rgba(231, 76, 60, 0.1)' }]}><Info size={16} color="#E74C3C" /></View>
                        <Typography variant="bodyBold" style={{ marginLeft: 12 }}>Fumeur autorisé</Typography>
                    </View>
                    <Switch
                        value={formData.smoking}
                        onValueChange={v => { setFormData({ ...formData, smoking: v }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        trackColor={{ false: '#E2E8F0', true: D.primary }}
                    />
                </View>
                <View style={styles.optionItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.miniIconBox, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}><Info size={16} color="#3B82F6" /></View>
                        <Typography variant="bodyBold" style={{ marginLeft: 12 }}>Animaux acceptés</Typography>
                    </View>
                    <Switch
                        value={formData.pets}
                        onValueChange={v => { setFormData({ ...formData, pets: v }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        trackColor={{ false: '#E2E8F0', true: D.primary }}
                    />
                </View>
                <View style={styles.optionItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.miniIconBox, { backgroundColor: D.fade }]}><Info size={16} color={D.primary} /></View>
                        <Typography variant="bodyBold" style={{ marginLeft: 12 }}>Bagages acceptés</Typography>
                    </View>
                    <Switch
                        value={formData.luggage}
                        onValueChange={v => { setFormData({ ...formData, luggage: v }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        trackColor={{ false: '#E2E8F0', true: D.primary }}
                    />
                </View>
            </View>

            <View style={styles.priceSection}>
                <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '800' }}>PRIX PAR PLACE (TRAJET COMPLET)</Typography>
                <View style={[styles.priceInputWrapper, { pointerEvents: 'none' }]}>
                    <Typography
                        variant="hero"
                        color={D.primary}
                        style={{ fontSize: 52, fontWeight: '800', textAlign: 'center' }}
                    >
                        {formData.price || '0'}
                    </Typography>
                    <Typography variant="h2" color={D.primary} style={{ fontWeight: '900', marginLeft: 8, marginTop: 10 }}>DA</Typography>
                </View>

                {/* Recalculating Badge */}
                {isRecalculating && (
                    <View style={styles.recalcBadge}>
                        <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 6 }} />
                        <Typography variant="micro" color="#FFF" style={{ fontWeight: '700' }}>Prix recalculés...</Typography>
                    </View>
                )}

                {/* Waypoint Prices Preview */}
                {showWaypoints && waypoints.length > 0 && formData.price && !isRecalculating && (
                    <View style={styles.wpPricePreview}>
                        <Typography variant="micro" color={D.inkFaint} style={{ marginBottom: 6 }}>Prix depuis les arrêts :</Typography>
                        {waypoints.map((wp, i) => (
                            <View key={i} style={styles.wpPriceRow}>
                                <Typography variant="caption" color={D.inkMid}>{wp.cityName || `Arrêt ${i + 1}`}</Typography>
                                <Typography variant="captionBold" color={D.ink}>{wp.priceFromHere} DA</Typography>
                            </View>
                        ))}
                    </View>
                )}



                {routeInfo ? (() => {
                    const fareResult = FareService.calculateCarpoolFare({
                        distanceM: routeInfo.distanceM,
                        driverTip: formData.driverTip,
                    });

                    return (
                        <>


                            {/* Tip Selection - Now with direct application */}
                            <View style={{ marginTop: 24, width: '100%', marginBottom: 10 }}>
                                <Typography variant="micro" color={D.inkMid} style={{ fontWeight: '800', marginBottom: 16, textAlign: 'center', letterSpacing: 0.5 }}>CHOISIR VOTRE COMMISSION</Typography>
                                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
                                    {[0, 0.05, 0.10].map(val => {
                                        const result = FareService.calculateCarpoolFare({
                                            distanceM: routeInfo.distanceM,
                                            driverTip: val,
                                        });
                                        const isSelected = formData.driverTip === val;

                                        return (
                                            <TouchableOpacity
                                                key={val}
                                                onPress={() => {
                                                    setFormData({
                                                        ...formData,
                                                        driverTip: val,
                                                        price: result.farePerSeatDa.toString()
                                                    });
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                                }}
                                                style={{
                                                    flex: 1,
                                                    paddingVertical: 14,
                                                    borderRadius: 16,
                                                    backgroundColor: isSelected ? D.primary : D.white,
                                                    borderWidth: 1.5,
                                                    borderColor: isSelected ? D.primary : D.border,
                                                    alignItems: 'center',
                                                    ...shadows.sm
                                                }}
                                            >
                                                <Typography
                                                    variant="captionBold"
                                                    color={isSelected ? D.white : D.inkMid}
                                                >
                                                    +{Math.round(val * 100)}%
                                                </Typography>
                                                <Typography
                                                    variant="micro"
                                                    color={isSelected ? 'rgba(255,255,255,0.8)' : D.inkFaint}
                                                    style={{ marginTop: 2 }}
                                                >
                                                    {result.farePerSeatDa} DA
                                                </Typography>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>
                        </>
                    );
                })() : (
                    <Typography variant="micro" color={D.inkFaint} align="center" style={{ marginTop: 10, paddingHorizontal: 40 }}>
                        Nous recommandons un prix juste pour ce trajet basé sur la distance.
                    </Typography>
                )}
            </View>

        </ScrollView>
    );

    const renderStep4 = () => (
        <ScrollView
            style={styles.stepPage}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
        >
            <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Récapitulatif</Typography>
            <Typography variant="body" color={D.inkFaint} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Dernière vérification avant publication.
            </Typography>

            <View style={styles.summaryCard}>
                <BlurBox intensity={20} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.summarySection}>
                    <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '800' }}>ITINÉRAIRE</Typography>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                        <Typography variant="bodyBold">{formData.from?.name || '—'}</Typography>
                        <ArrowLeft size={16} color={D.primary} style={{ marginHorizontal: 10, transform: [{ rotate: '180deg' }] }} />
                        <Typography variant="bodyBold">{formData.to?.name || '—'}</Typography>
                    </View>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summarySection}>
                    <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '800' }}>DÉPART & ARRIVÉE</Typography>
                    <Typography variant="bodyBold" style={{ marginTop: 4, textTransform: 'capitalize' }}>
                        {format(formData.date, 'eeee d MMMM', { locale: fr })}
                    </Typography>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                        <Clock size={14} color={D.primary} style={{ marginRight: 6 }} />
                        <Typography variant="bodyBold">
                            {format(formData.time, 'HH:mm')}
                            {arrivalTime && (
                                <Typography color={D.inkFaint}> → Arrivée estimée à <Typography color={D.primary} style={{ fontWeight: '800' }}>{format(arrivalTime, 'HH:mm')}</Typography></Typography>
                            )}
                        </Typography>
                    </View>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summaryRow}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '800' }}>PLACES</Typography>
                        <Typography variant="bodyBold" style={{ marginTop: 4 }}>{formData.seats} places disponibles</Typography>
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '800' }}>PRIX PAR PASSAGER</Typography>
                        <Typography variant="h3" color={D.primary} style={{ fontWeight: '900', marginTop: 2 }}>{formData.price || '0'} DA</Typography>
                    </View>
                </View>

                {showWaypoints && waypoints.length > 0 && (
                    <View style={{ marginTop: spacing.md }}>
                        <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '800' }}>ARRÊTS PRÉVUS ({waypoints.length})</Typography>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                            {waypoints.map((wp, i) => (
                                <View key={i} style={styles.wpChip}>
                                    <Typography variant="micro" color={D.inkMid} style={{ fontWeight: '600' }}>{wp.cityName}</Typography>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {routeInfo && (
                    <>
                        <View style={styles.summaryDivider} />
                        <View style={{ marginTop: spacing.md }}>
                            <Typography variant="micro" color={D.inkFaint} style={{ fontWeight: '800', marginBottom: 8 }}>VOTRE GAIN ESTIMÉ</Typography>
                            {(() => {
                                const fareResult = FareService.calculateCarpoolFare({
                                    distanceM: routeInfo.distanceM,
                                    driverTip: formData.driverTip,
                                });

                                const currentPrice = parseInt(formData.price || '0');
                                const totalRevenue = currentPrice * formData.seats;
                                const platformFee = Math.round(totalRevenue * 0.15);
                                const driverGross = totalRevenue - platformFee;
                                const fuelCost = fareResult.fuelCostDa;
                                const driverNet = driverGross - fuelCost;

                                return (
                                    <View style={{ backgroundColor: 'rgba(70,201,107,0.05)', padding: 12, borderRadius: 12 }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                            <Typography variant="caption" color={D.inkMid}>Recette ({formData.seats} places)</Typography>
                                            <Typography variant="captionBold">{totalRevenue} DA</Typography>
                                        </View>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                            <Typography variant="caption" color={D.inkMid}>Commission RohWin (15%)</Typography>
                                            <Typography variant="captionBold" color="#E74C3C">-{platformFee} DA</Typography>
                                        </View>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                                            <Typography variant="caption" color={D.inkMid}>Coût carburant estimé</Typography>
                                            <Typography variant="captionBold" color="#E74C3C">-{fuelCost} DA</Typography>
                                        </View>
                                        <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.05)', marginVertical: 8 }} />
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Typography variant="bodyBold" color={D.ink}>Gain Net Chauffeur</Typography>
                                            <Typography variant="h3" color={D.primary} style={{ fontWeight: '900' }}>{Math.max(0, driverNet)} DA</Typography>
                                        </View>
                                    </View>
                                );
                            })()}
                        </View>
                    </>
                )}
            </View>

            <View style={styles.infoBanner}>
                <ShieldCheck size={20} color={D.primary} />
                <Typography variant="micro" color={D.ink} style={{ marginLeft: 10, flex: 1 }}>
                    Votre trajet sera visible par des milliers de passagers dès sa publication.
                </Typography>
            </View>

        </ScrollView>
    );

    return (
        <View style={styles.container}>
            {/* Zellige Background */}
            <Image
                source={require('../../Image/full_page_zellige_background_image.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                contentFit="cover"
            />

            <View style={styles.headerWrapper}>
                <BlurBox intensity={90} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.headerTop}>
                    <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
                        <ArrowLeft size={22} color={D.primary} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: '900' }}>Publier un trajet</Typography>
                    <View style={{ width: 44 }} />
                </View>
                {renderStepIndicator()}
            </View>

            <Animated.View style={[styles.pagesContainer, { transform: [{ translateX: slideAnim }] }]}>
                {renderStep1()}
                {renderStep2()}
                {renderStep3()}
                {renderStep4()}
            </Animated.View>

            {/* ── PREMIUM REDESIGNED FOOTER ── */}
            <View style={styles.fixedFooter}>
                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                        if (publishMutation.isPending) return;

                        if (step === 4) {
                            if (identityStatus !== 'verified') {
                                showVerificationModal();
                                return;
                            }

                            // Validations
                            if (!formData.from || !formData.to) {
                                Alert.alert('Attention', 'Veuillez sélectionner une ville de départ et une destination.');
                                return;
                            }
                            if (!formData.price || parseInt(formData.price) <= 0) {
                                Alert.alert('Attention', 'Veuillez indiquer un prix valide supérieur à 0 DA.');
                                return;
                            }
                            if (!formData.vehicleId) {
                                Alert.alert('Attention', 'Veuillez sélectionner un véhicule pour ce trajet.');
                                setStep(2); // Redirect to vehicle selection
                                return;
                            }

                            const payload: any = {
                                fromWilayaId: parseInt(formData.from?.code || formData.from?.id),
                                fromCity: formData.from?.name,
                                fromAddress: `${formData.from?.name}, Algérie`,
                                toWilayaId: parseInt(formData.to?.code || formData.to?.id),
                                toCity: formData.to?.name,
                                toAddress: `${formData.to?.name}, Algérie`,
                                departureDate: format(formData.date, 'yyyy-MM-dd'),
                                departureTime: format(formData.time, 'HH:mm'),
                                availableSeats: formData.seats,
                                pricePerSeat: parseInt(formData.price),
                                vehicleId: formData.vehicleId,
                                smokingAllowed: formData.smoking,
                                petsAllowed: formData.pets,
                                luggageAllowed: formData.luggage,
                                // Advanced route info
                                distanceKm: routeInfo ? Math.round(routeInfo.distanceM / 1000) : null,
                                durationMinutes: routeInfo ? Math.round(routeInfo.durationS / 60) : null,
                                estimatedArrival: arrivalTime ? format(arrivalTime, 'yyyy-MM-dd HH:mm:ss') : null
                            };

                            // Attach waypoints if configured
                            if (showWaypoints && waypoints.length > 0) {
                                payload.waypoints = waypoints.filter(wp => wp.cityName !== '').map(wp => ({
                                    ...wp,
                                    wilayaCode: wp.wilayaCode, // Keep original
                                }));
                            }

                            // Only add coordinates if they are valid numbers
                            const fLat = Number(formData.from?.latitude);
                            const fLng = Number(formData.from?.longitude);
                            const tLat = Number(formData.to?.latitude);
                            const tLng = Number(formData.to?.longitude);

                            if (!isNaN(fLat) && !isNaN(fLng)) {
                                payload.fromLatitude = fLat;
                                payload.fromLongitude = fLng;
                            }
                            if (!isNaN(tLat) && !isNaN(tLng)) {
                                payload.toLatitude = tLat;
                                payload.toLongitude = tLng;
                            }

                            publishMutation.mutate(payload);
                        } else {
                            // Step validations
                            if (step === 1 && (!formData.from || !formData.to)) {
                                Alert.alert('Attention', 'Veuillez choisir le départ et la destination.');
                                return;
                            }
                            handleNext();
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        }
                    }}
                    style={styles.premiumButton}
                >
                    <View style={styles.premiumContent}>
                        <Typography
                            variant="bodyBold"
                            color={D.primary}
                            style={{ fontSize: 18, fontWeight: '700', letterSpacing: -0.4 }}
                        >
                            {step === 4 ? "Publier le trajet" : "Continuer"}
                        </Typography>
                        <View style={[styles.premiumIconCircle, { backgroundColor: D.primary }]}>
                            <ArrowRight size={18} color="#FFFFFF" strokeWidth={3} />
                        </View>
                        {publishMutation.isPending && (
                            <ActivityIndicator size="small" color={D.primary} style={{ marginLeft: 10 }} />
                        )}
                    </View>
                </TouchableOpacity>
            </View>

            {/* Wilaya Selector Modal */}
            <Modal visible={modalVisible} animationType="slide" transparent>
                <BlurBox intensity={100} tint="light" style={StyleSheet.absoluteFill}>
                    <Image
                        source={require('../../Image/full_page_zellige_background_image.png')}
                        style={[StyleSheet.absoluteFill, { opacity: 0.05 }]}
                        contentFit="cover"
                    />
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>
                                {selectionType === 'from' ? 'Lieu de départ' : selectionType === 'to' ? 'Destination' : 'Ajouter un arrêt'}
                            </Typography>
                            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                                <X size={24} color={D.ink} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.modalSearch}>
                            <Search size={20} color={D.primary} />
                            <TextInput
                                style={styles.modalInput}
                                placeholder="Chercher une wilaya..."
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                autoFocus
                            />
                        </View>

                        {wilayasLoading && selectionType !== 'waypoint' ? (
                            <LoadingState />
                        ) : (
                            <FlatList
                                data={filteredWilayas ?? []}
                                keyExtractor={(item, index) => (item?.id || item?.code || index).toString()}
                                contentContainerStyle={styles.wilayaList}
                                renderItem={({ item }) => (
                                    <TouchableOpacity style={styles.wilayaItem} onPress={() => { selectWilaya(item); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
                                        {selectionType === 'waypoint' ? (
                                            <View style={[styles.wilayaIcon, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
                                                <Typography variant="bodyBold" color="#3B82F6">{item.wilayaCode}</Typography>
                                            </View>
                                        ) : (
                                            <View style={styles.wilayaIcon}>
                                                <Typography variant="bodyBold" color={D.primary}>{item.code}</Typography>
                                            </View>
                                        )}
                                        <View style={styles.wilayaNames}>
                                            <Typography variant="bodyBold">{item.name}</Typography>
                                            <Typography variant="micro" color={D.inkFaint}>{item.name_ar || item.wilayaName}</Typography>
                                        </View>
                                        <ChevronRight size={18} color={D.border} />
                                    </TouchableOpacity>
                                )}
                            />
                        )}
                    </View>
                </BlurBox>
            </Modal>
        </View >
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: D.bg,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: D.border,
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: D.white,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    stepIndicatorWrapper: {
        alignItems: 'center',
        marginTop: 4,
    },
    stepIndicator: {
        flexDirection: 'row',
        gap: 8,
        width: '100%',
    },
    stepLine: {
        flex: 1,
        height: 4,
        backgroundColor: 'rgba(0,0,0,0.05)',
        borderRadius: 2,
    },
    stepLineCurrent: {
        backgroundColor: D.primary,
        ...shadows.primary,
    },
    pagesContainer: {
        flexDirection: 'row',
        width: width * 4,
        flex: 1,
    },
    stepPage: {
        width: width,
        flex: 1,
    },
    scrollContent: {
        padding: spacing.xl,
        paddingBottom: 220,
    },
    fixedFooter: {
        position: 'absolute',
        bottom: 110, // Moved slightly down per user request
        left: spacing.xl,
        right: spacing.xl,
        zIndex: 100,
        alignItems: 'flex-end',
    },
    premiumButton: {
        borderRadius: radius.full,
        overflow: 'hidden',
    },
    premiumContent: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingLeft: 20,
        paddingRight: 0,
    },
    premiumIconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: D.primary,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 12,
        ...shadows.primary,
    },
    mainActionBtn: {
        // Shadow removed for a cleaner pill look
    },
    inputGroup: {
        gap: spacing.md,
        marginVertical: spacing.lg,
    },
    mapPreview: {
        height: 180,
        borderRadius: radius.xxl,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: D.border,
        marginBottom: spacing.xs,
    },
    mapOverlay: {
        position: 'absolute',
        top: 12,
        left: 12,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        overflow: 'hidden',
    },
    inputBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.white,
        borderRadius: radius.xxl,
        paddingHorizontal: spacing.lg,
        height: 76,
        borderWidth: 1,
        borderColor: D.border,
        ...shadows.md,
    },
    marker: {
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    inputContent: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    row: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    halfInput: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.white,
        borderRadius: radius.xl,
        padding: spacing.lg,
        ...shadows.md,
        height: 70,
        borderWidth: 1,
        borderColor: D.border,
    },
    miniIconBox: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: D.dim,
        justifyContent: 'center',
        alignItems: 'center',
    },
    vehicleCard: {
        width: 150,
        height: 140,
        backgroundColor: D.white,
        borderRadius: radius.xxl,
        padding: spacing.lg,
        marginRight: spacing.lg,
        borderWidth: 2,
        borderColor: 'transparent',
        ...shadows.lg,
    },
    vehicleCardActive: {
        backgroundColor: D.primary,
        borderColor: D.primary,
    },
    vehicleIconCircle: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: 'rgba(0,0,0,0.03)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkBadge: {
        position: 'absolute',
        top: 12,
        right: 12,
        backgroundColor: D.white,
        width: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyVehicles: {
        width: width - 40,
        height: 140,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: D.border,
        borderRadius: radius.xxl,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.01)',
    },
    seatCounter: {
        backgroundColor: D.white,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.xxl,
        ...shadows.lg,
        borderWidth: 1,
        borderColor: D.border,
    },
    counterOps: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 15,
    },
    counterBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: D.dim,
        justifyContent: 'center',
        alignItems: 'center',
    },
    seatValue: {
        width: 40,
        alignItems: 'center',
    },
    optionsList: {
        gap: spacing.md,
        marginBottom: spacing.xxl,
    },
    optionItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: D.white,
        padding: spacing.lg,
        borderRadius: radius.xl,
        ...shadows.md,
        borderWidth: 1,
        borderColor: D.border,
    },
    priceSection: {
        alignItems: 'center',
        marginTop: spacing.xl,
    },
    priceInputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: spacing.sm,
    },
    priceInput: {
        fontSize: 64,
        fontWeight: '900',
        color: D.primary,
        textAlign: 'center',
    },
    summaryCard: {
        backgroundColor: D.white,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.lg,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: D.border,
    },
    summarySection: {
        marginVertical: spacing.md,
    },
    summaryDivider: {
        height: 1,
        backgroundColor: 'rgba(0,0,0,0.05)',
        marginVertical: spacing.xs,
    },
    summaryRow: {
        flexDirection: 'row',
        marginTop: spacing.md,
    },
    infoBanner: {
        flexDirection: 'row',
        backgroundColor: D.fade,
        padding: spacing.lg,
        borderRadius: radius.xl,
        marginTop: spacing.xl,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: D.dim,
    },
    modalContainer: {
        flex: 1,
        marginTop: 60,
        backgroundColor: 'rgba(255,255,255,0.7)',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
        paddingBottom: spacing.lg,
    },
    closeBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(0,0,0,0.03)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalSearch: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.white,
        marginHorizontal: spacing.xl,
        paddingHorizontal: spacing.lg,
        height: 56,
        borderRadius: 16,
        marginBottom: spacing.lg,
        ...shadows.md,
    },
    modalInput: {
        flex: 1,
        marginLeft: spacing.md,
        fontSize: 16,
        color: D.ink,
        fontWeight: '600',
    },
    wilayaList: {
        paddingHorizontal: spacing.xl,
        paddingBottom: 40,
    },
    wilayaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.05)',
    },
    wilayaIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: D.dim,
        justifyContent: 'center',
        alignItems: 'center',
    },
    wilayaNames: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    waypointsContainer: {
        marginTop: spacing.md,
        gap: spacing.sm,
        paddingHorizontal: spacing.sm,
    },
    waypointCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: D.white,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: D.border,
        padding: spacing.md,
        ...shadows.sm,
    },
    wpInputBox: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    wpIconLine: {
        marginRight: spacing.md,
        alignItems: 'center',
    },
    dot: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    dashedLine: {
        width: 1,
        height: 20,
        borderLeftWidth: 1,
        borderColor: D.border,
        borderStyle: 'dashed',
        marginTop: 2,
    },
    wpDeleteBtn: {
        padding: spacing.sm,
        backgroundColor: 'rgba(231, 76, 60, 0.1)',
        borderRadius: radius.md,
    },
    addWpBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        marginTop: spacing.sm,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        backgroundColor: D.dim,
        borderRadius: radius.full,
    },
    recalcBadge: {
        position: 'absolute',
        top: -10,
        backgroundColor: '#3B82F6',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        ...shadows.sm,
    },
    wpPricePreview: {
        marginTop: spacing.md,
        backgroundColor: 'rgba(59, 130, 246, 0.05)',
        padding: spacing.md,
        borderRadius: radius.lg,
        width: '100%',
    },
    wpPriceRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 4,
    },
    wpChip: {
        backgroundColor: D.fade,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: D.dim,
    }
});

export default PublishTripScreen;
