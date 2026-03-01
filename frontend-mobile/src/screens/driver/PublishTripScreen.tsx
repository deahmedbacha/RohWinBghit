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
    ChevronDown
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox';
import BlurBox from '../../components/common/BlurBox';
import { Image } from 'expo-image';
import http from '../../services/http';


import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, typography, shadows, gradients } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { Container } from '../../components/common/Container';
import { LoadingState } from '../../components/common/States';
import { tripsApi, wilayasApi, vehiclesApi } from '../../services/api';

const { width } = Dimensions.get('window');

const PublishTripScreen = () => {
    const navigation = useNavigation<any>();
    const queryClient = useQueryClient();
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
    });

    const [routeGeometry, setRouteGeometry] = useState<any>(null);
    const cameraRef = useRef<MapboxCameraRef>(null);

    const [modalVisible, setModalVisible] = useState(false);
    const [selectionType, setSelectionType] = useState<'from' | 'to'>('from');
    const [searchQuery, setSearchQuery] = useState('');
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);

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
        if (!wilayasData) return [];
        return wilayasData.filter((w: any) =>
            w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            w.name_ar?.includes(searchQuery)
        );
    }, [wilayasData, searchQuery]);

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
                .then(r => setRouteGeometry(r.data?.geometry || r.data?.data?.geometry))
                .catch(() => { });
        } else {
            setRouteGeometry(null);
        }
    }, [formData.from, formData.to]);

    const publishMutation = useMutation({
        mutationFn: tripsApi.create,
        onSuccess: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ['driver-trips'] });
            queryClient.invalidateQueries({ queryKey: ['driver-upcoming'] });
            navigation.navigate('Main', { screen: 'DriverTrips' });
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

    const selectWilaya = (wilaya: any) => {
        if (selectionType === 'from') setFormData({ ...formData, from: wilaya });
        else setFormData({ ...formData, to: wilaya });
        setModalVisible(false);
        setSearchQuery('');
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
                    <View key={i} style={[styles.stepLine, step >= i && { backgroundColor: colors.primary }, step === i && styles.stepLineCurrent]} />
                ))}
            </View>
            <Typography variant="micro" color={colors.textSecondary} style={{ marginTop: 12, fontWeight: '900', letterSpacing: 1.5 }}>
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
            <Typography variant="body" color={colors.textMuted} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Définissez l'itinéraire et la date de votre voyage.
            </Typography>

            <View style={styles.inputGroup}>
                <View style={styles.mapPreview}>
                    {isMapboxAvailable() ? (
                        <Mapbox.MapView
                            style={StyleSheet.absoluteFill}
                            styleURL="mapbox://styles/mapbox/streets-v12"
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
                                    <View style={styles.marker}><MapPin size={24} color={colors.primary} /></View>
                                </Mapbox.PointAnnotation>
                            )}
                            {formData.to?.latitude && (
                                <Mapbox.PointAnnotation id="to" coordinate={[Number(formData.to.longitude), Number(formData.to.latitude)]}>
                                    <View style={styles.marker}><MapPin size={24} color={colors.warning} /></View>
                                </Mapbox.PointAnnotation>
                            )}
                            {routeGeometry && (
                                <Mapbox.ShapeSource id="route" shape={routeGeometry}>
                                    <Mapbox.LineLayer id="routeLayer" style={{ lineColor: colors.primary, lineWidth: 3 }} />
                                </Mapbox.ShapeSource>
                            )}
                        </Mapbox.MapView>
                    ) : (
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.dark }]} />
                    )}
                    <View style={styles.mapOverlay}>
                        <BlurBox intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                        <Typography variant="micro" color={colors.textWhite} style={{ fontWeight: '800' }}>APERÇU DE L'ITINÉRAIRE</Typography>
                    </View>
                </View>

                <TouchableOpacity
                    style={styles.inputBox}
                    onPress={() => { setSelectionType('from'); setModalVisible(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    activeOpacity={0.7}
                >
                    <View style={[styles.iconBox, { backgroundColor: colors.primary + '10' }]}>
                        <MapPin size={20} color={colors.primary} />
                    </View>
                    <View style={styles.inputContent}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700' }}>VILLE DE DÉPART</Typography>
                        <Typography variant="bodyBold" style={{ marginTop: 2 }}>
                            {formData.from ? formData.from.name : 'Sélectionner une ville'}
                        </Typography>
                    </View>
                    <ChevronDown size={20} color={colors.border} />
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.inputBox}
                    onPress={() => { setSelectionType('to'); setModalVisible(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    activeOpacity={0.7}
                >
                    <View style={[styles.iconBox, { backgroundColor: colors.warning + '10' }]}>
                        <MapPin size={20} color={colors.warning} />
                    </View>
                    <View style={styles.inputContent}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700' }}>DESTINATION</Typography>
                        <Typography variant="bodyBold" style={{ marginTop: 2 }}>
                            {formData.to ? formData.to.name : 'Sélectionner une ville'}
                        </Typography>
                    </View>
                    <ChevronDown size={20} color={colors.border} />
                </TouchableOpacity>
            </View>

            <View style={styles.row}>
                <TouchableOpacity style={styles.halfInput} onPress={() => { setShowDatePicker(!isWeb); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} activeOpacity={0.7}>
                    <View style={styles.miniIconBox}>
                        <Calendar size={16} color={colors.primary} />
                    </View>
                    <View style={{ marginLeft: 12 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700' }}>DATE</Typography>
                        <Typography variant="captionBold">
                            {format(formData.date, 'd MMM yyyy', { locale: fr })}
                        </Typography>
                    </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.halfInput} onPress={() => { setShowTimePicker(!isWeb); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} activeOpacity={0.7}>
                    <View style={styles.miniIconBox}>
                        <Clock size={16} color={colors.primary} />
                    </View>
                    <View style={{ marginLeft: 12 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '700' }}>HEURE</Typography>
                        <Typography variant="captionBold">
                            {format(formData.time, 'HH:mm')}
                        </Typography>
                    </View>
                </TouchableOpacity>
            </View>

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
            <Typography variant="body" color={colors.textMuted} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Sélectionnez le véhicule et le nombre de places.
            </Typography>

            <View style={{ height: 160 }}>
                <FlatList
                    data={vehicles}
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
                                <Car size={24} color={formData.vehicleId === item.id ? colors.primary : colors.textMuted} />
                            </View>
                            <Typography variant="bodyBold" color={formData.vehicleId === item.id ? colors.textWhite : colors.textPrimary} style={{ marginTop: 12 }}>{item.model}</Typography>
                            <Typography variant="micro" color={formData.vehicleId === item.id ? 'rgba(255,255,255,0.7)' : colors.textMuted}>{item.licensePlate || item.license_plate}</Typography>
                            {formData.vehicleId === item.id && <View style={styles.checkBadge}><Check size={10} color={colors.primary} /></View>}
                        </TouchableOpacity>
                    )}
                    ListFooterComponent={
                        vehicles && vehicles.length > 0 ? (
                            <TouchableOpacity
                                style={[styles.vehicleCard, { borderStyle: 'dashed', borderWidth: 2, borderColor: colors.border, backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center' }]}
                                onPress={() => navigation.navigate('AddVehicle')}
                            >
                                <Plus size={32} color={colors.border} />
                                <Typography variant="micro" color={colors.textMuted} style={{ marginTop: 8 }}>Nouveau</Typography>
                            </TouchableOpacity>
                        ) : null
                    }
                    ListEmptyComponent={
                        <TouchableOpacity
                            style={styles.emptyVehicles}
                            onPress={() => navigation.navigate('AddVehicle')}
                        >
                            <Plus size={32} color={colors.border} />
                            <Typography variant="caption" color={colors.textMuted} style={{ marginTop: 8 }}>Ajouter un véhicule</Typography>
                        </TouchableOpacity>
                    }
                />
            </View>

            <View style={styles.seatCounter}>
                <View>
                    <Typography variant="bodyBold">Places disponibles</Typography>
                    <Typography variant="micro" color={colors.textMuted}>Sans compter le conducteur</Typography>
                </View>
                <View style={styles.counterOps}>
                    <TouchableOpacity
                        style={styles.counterBtn}
                        onPress={() => { setFormData({ ...formData, seats: Math.max(1, formData.seats - 1) }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    >
                        <Minus size={20} color={colors.primary} />
                    </TouchableOpacity>
                    <View style={styles.seatValue}>
                        <Typography variant="h2" style={{ fontWeight: '900' }}>{formData.seats}</Typography>
                    </View>
                    <TouchableOpacity
                        style={styles.counterBtn}
                        onPress={() => { setFormData({ ...formData, seats: Math.min(8, formData.seats + 1) }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    >
                        <Plus size={20} color={colors.primary} />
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
            <Typography variant="body" color={colors.textMuted} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Quelles sont vos préférences de voyage ?
            </Typography>

            <View style={styles.optionsList}>
                <View style={styles.optionItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.miniIconBox, { backgroundColor: colors.danger + '10' }]}><Info size={16} color={colors.danger} /></View>
                        <Typography variant="bodyBold" style={{ marginLeft: 12 }}>Fumeur autorisé</Typography>
                    </View>
                    <Switch
                        value={formData.smoking}
                        onValueChange={v => { setFormData({ ...formData, smoking: v }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        trackColor={{ false: '#E2E8F0', true: colors.primary }}
                    />
                </View>
                <View style={styles.optionItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.miniIconBox, { backgroundColor: colors.info + '10' }]}><Info size={16} color={colors.info} /></View>
                        <Typography variant="bodyBold" style={{ marginLeft: 12 }}>Animaux acceptés</Typography>
                    </View>
                    <Switch
                        value={formData.pets}
                        onValueChange={v => { setFormData({ ...formData, pets: v }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        trackColor={{ false: '#E2E8F0', true: colors.primary }}
                    />
                </View>
                <View style={styles.optionItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.miniIconBox, { backgroundColor: colors.success + '10' }]}><Info size={16} color={colors.success} /></View>
                        <Typography variant="bodyBold" style={{ marginLeft: 12 }}>Bagages acceptés</Typography>
                    </View>
                    <Switch
                        value={formData.luggage}
                        onValueChange={v => { setFormData({ ...formData, luggage: v }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        trackColor={{ false: '#E2E8F0', true: colors.primary }}
                    />
                </View>
            </View>

            <View style={styles.priceSection}>
                <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>PRIX PAR PLACE</Typography>
                <View style={styles.priceInputWrapper}>
                    <TextInput
                        style={styles.priceInput}
                        value={formData.price}
                        onChangeText={t => setFormData({ ...formData, price: t })}
                        placeholder="1200"
                        placeholderTextColor={colors.border}
                        keyboardType="numeric"
                    />
                    <Typography variant="h2" color={colors.primary} style={{ fontWeight: '900', marginLeft: 8 }}>DA</Typography>
                </View>
                <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 10, paddingHorizontal: 40 }}>
                    Nous recommandons un prix entre 800 DA et 1500 DA pour ce trajet.
                </Typography>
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
            <Typography variant="body" color={colors.textMuted} style={{ marginBottom: spacing.xl, marginTop: 4 }}>
                Dernière vérification avant publication.
            </Typography>

            <View style={styles.summaryCard}>
                <BlurBox intensity={20} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.summarySection}>
                    <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>ITINÉRAIRE</Typography>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                        <Typography variant="bodyBold">{formData.from?.name || '—'}</Typography>
                        <ArrowLeft size={16} color={colors.primary} style={{ marginHorizontal: 10, transform: [{ rotate: '180deg' }] }} />
                        <Typography variant="bodyBold">{formData.to?.name || '—'}</Typography>
                    </View>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summarySection}>
                    <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>DÉPART</Typography>
                    <Typography variant="bodyBold" style={{ marginTop: 4 }}>
                        {format(formData.date, 'eeee d MMMM', { locale: fr })} à {format(formData.time, 'HH:mm')}
                    </Typography>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summaryRow}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>PLACES</Typography>
                        <Typography variant="bodyBold" style={{ marginTop: 4 }}>{formData.seats} places disponibles</Typography>
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Typography variant="micro" color={colors.textMuted} style={{ fontWeight: '800' }}>PRIX TOTAL ESTIMÉ</Typography>
                        <Typography variant="h3" color={colors.primary} style={{ fontWeight: '900', marginTop: 2 }}>{parseInt(formData.price || '0') * formData.seats} DA</Typography>
                    </View>
                </View>
            </View>

            <View style={styles.infoBanner}>
                <ShieldCheck size={20} color={colors.success} />
                <Typography variant="micro" color={colors.textPrimary} style={{ marginLeft: 10, flex: 1 }}>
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
                        <ArrowLeft size={22} color={colors.primary} />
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

            {/* Fixed Premium Footer Button */}
            <View style={styles.fixedFooter}>
                <Button
                    title={step === 4 ? "Publier mon trajet" : "Continuer"}
                    loading={publishMutation.isPending}
                    onPress={() => {
                        if (step === 4) {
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
                                luggageAllowed: formData.luggage
                            };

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
                    size="lg"
                    leftIcon={step === 4 ? <Check size={22} color="#FFF" /> : undefined}
                    rightIcon={step < 4 ? <ArrowRight size={22} color="#FFF" /> : undefined}
                    style={styles.mainActionBtn}
                />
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
                                {selectionType === 'from' ? 'Lieu de départ' : 'Destination'}
                            </Typography>
                            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                                <X size={24} color={colors.textPrimary} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.modalSearch}>
                            <Search size={20} color={colors.primary} />
                            <TextInput
                                style={styles.modalInput}
                                placeholder="Chercher une wilaya..."
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                autoFocus
                            />
                        </View>

                        {wilayasLoading ? (
                            <LoadingState />
                        ) : (
                            <FlatList
                                data={filteredWilayas}
                                keyExtractor={(item, index) => (item?.id || item?.code || index).toString()}
                                contentContainerStyle={styles.wilayaList}
                                renderItem={({ item }) => (
                                    <TouchableOpacity style={styles.wilayaItem} onPress={() => { selectWilaya(item); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
                                        <View style={styles.wilayaIcon}>
                                            <Typography variant="bodyBold" color={colors.primary}>{item.code}</Typography>
                                        </View>
                                        <View style={styles.wilayaNames}>
                                            <Typography variant="bodyBold">{item.name}</Typography>
                                            <Typography variant="micro" color={colors.textMuted}>{item.name_ar}</Typography>
                                        </View>
                                        <ChevronRight size={18} color={colors.border} />
                                    </TouchableOpacity>
                                )}
                            />
                        )}
                    </View>
                </BlurBox>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.05)',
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
        backgroundColor: '#FFF',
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
        backgroundColor: colors.primary,
        ...shadows.bordeaux,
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
        paddingBottom: 180, // Augmenté pour laisser la place au bouton fixe et à la barre
    },
    fixedFooter: {
        position: 'absolute',
        bottom: 110, // Revenons à 110 pour être bien au-dessus de la barre
        left: spacing.xl,
        right: spacing.xl,
        zIndex: 100,
        backgroundColor: 'transparent', // Garanti sans fond
    },

    mainActionBtn: {
        // Ombre minimale pour éviter l'effet "halo gris"
        ...shadows.sm,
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
        borderColor: 'rgba(0,0,0,0.05)',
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
        backgroundColor: '#FFF',
        borderRadius: radius.xxl,
        paddingHorizontal: spacing.lg,
        height: 76,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.03)',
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
        backgroundColor: '#FFF',
        borderRadius: radius.xl,
        padding: spacing.lg,
        ...shadows.md,
        height: 70,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.02)',
    },
    miniIconBox: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: colors.primary + '08',
        justifyContent: 'center',
        alignItems: 'center',
    },
    footerBtn: {
        marginTop: 'auto',
        marginBottom: Platform.OS === 'ios' ? 40 : 20,
    },
    vehicleCard: {
        width: 150,
        height: 140,
        backgroundColor: '#FFF',
        borderRadius: radius.xxl,
        padding: spacing.lg,
        marginRight: spacing.lg,
        borderWidth: 2,
        borderColor: 'transparent',
        ...shadows.lg,
    },
    vehicleCardActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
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
        backgroundColor: '#FFF',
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
        borderColor: colors.border,
        borderRadius: radius.xxl,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.01)',
    },
    seatCounter: {
        backgroundColor: '#FFF',
        borderRadius: radius.xxl,
        padding: spacing.xl,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.xxl,
        ...shadows.lg,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.02)',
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
        backgroundColor: colors.primary + '08',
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
        backgroundColor: '#FFF',
        padding: spacing.lg,
        borderRadius: radius.xl,
        ...shadows.md,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.01)',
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
        color: colors.primary,
        textAlign: 'center',
    },
    summaryCard: {
        backgroundColor: '#FFF',
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.lg,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.02)',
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
        backgroundColor: colors.success + '08',
        padding: spacing.lg,
        borderRadius: radius.xl,
        marginTop: spacing.xl,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.success + '10',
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
        backgroundColor: '#FFF',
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
        color: colors.textPrimary,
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
        backgroundColor: colors.primary + '08',
        justifyContent: 'center',
        alignItems: 'center',
    },
    wilayaNames: {
        flex: 1,
        marginLeft: spacing.lg,
    },
});

export default PublishTripScreen;
