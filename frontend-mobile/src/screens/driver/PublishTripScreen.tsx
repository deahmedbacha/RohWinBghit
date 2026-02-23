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
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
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
    Info
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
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
                    <View key={i} style={[styles.stepLine, step >= i && styles.stepLineActive, step === i && styles.stepLineCurrent]} />
                ))}
            </View>
            <Typography variant="micro" color={colors.textSecondary} style={{ marginTop: 10, fontWeight: '800', letterSpacing: 1 }}>
                ÉTAPE {step} SUR 4
            </Typography>
        </View>
    );

    const renderStep1 = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle">Où allez-vous ?</Typography>
            <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: spacing.xl }}>
                Définissez l'itinéraire et la date de votre voyage.
            </Typography>

            <View style={styles.inputGroup}>
                <TouchableOpacity
                    style={styles.inputBox}
                    onPress={() => { setSelectionType('from'); setModalVisible(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                >
                    <View style={[styles.iconBox, { backgroundColor: colors.primary + '10' }]}>
                        <MapPin size={20} color={colors.primary} />
                    </View>
                    <View style={styles.inputContent}>
                        <Typography variant="caption" color={colors.textMuted}>DÉPART</Typography>
                        <Typography variant="bodyMedium" style={styles.inputText}>
                            {formData.from ? formData.from.name : 'Ville de départ'}
                        </Typography>
                    </View>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.inputBox}
                    onPress={() => { setSelectionType('to'); setModalVisible(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                >
                    <View style={[styles.iconBox, { backgroundColor: colors.danger + '10' }]}>
                        <MapPin size={20} color={colors.danger} />
                    </View>
                    <View style={styles.inputContent}>
                        <Typography variant="caption" color={colors.textMuted}>ARRIVÉE</Typography>
                        <Typography variant="bodyMedium" style={styles.inputText}>
                            {formData.to ? formData.to.name : 'Ville d\'arrivée'}
                        </Typography>
                    </View>
                </TouchableOpacity>
            </View>

            <View style={styles.row}>
                <TouchableOpacity style={styles.halfInput} onPress={() => setShowDatePicker(!isWeb)}>
                    <Calendar size={20} color={colors.primary} />
                    <Typography variant="bodyMedium" style={{ marginLeft: 8 }}>
                        {format(formData.date, 'd MMM yyyy', { locale: fr })}
                    </Typography>
                </TouchableOpacity>
                <TouchableOpacity style={styles.halfInput} onPress={() => setShowTimePicker(!isWeb)}>
                    <Clock size={20} color={colors.primary} />
                    <Typography variant="bodyMedium" style={{ marginLeft: 8 }}>
                        {format(formData.time, 'HH:mm')}
                    </Typography>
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

            <Button title="Continuer" onPress={handleNext} style={styles.footerBtn} />
        </View>
    );

    const renderStep2 = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle">Votre véhicule</Typography>
            <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: spacing.xl }}>
                Sélectionnez le véhicule et le nombre de places disponibles.
            </Typography>

            <FlatList
                data={vehicles}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item, index) => (item?.id || index).toString()}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        style={[styles.vehicleCard, formData.vehicleId === item.id && styles.vehicleCardActive]}
                        onPress={() => setFormData({ ...formData, vehicleId: item.id })}
                    >
                        <Car size={32} color={formData.vehicleId === item.id ? colors.primary : colors.textMuted} />
                        <Typography variant="bodyMedium" style={{ marginTop: 8 }}>{item.model}</Typography>
                        <Typography variant="caption" color={colors.textMuted}>{item.color}</Typography>
                        {formData.vehicleId === item.id && <View style={styles.checkBadge}><Check size={12} color={colors.textWhite} /></View>}
                    </TouchableOpacity>
                )}
                ListEmptyComponent={
                    <View style={styles.emptyVehicles}>
                        <Typography variant="caption">Aucun véhicule enregistré</Typography>
                    </View>
                }
            />

            <View style={styles.seatCounter}>
                <Typography variant="bodyMedium">Places disponibles</Typography>
                <View style={styles.counterOps}>
                    <TouchableOpacity onPress={() => setFormData({ ...formData, seats: Math.max(1, formData.seats - 1) })}>
                        <Typography variant="sectionTitle" color={colors.primary}>-</Typography>
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ marginHorizontal: 20 }}>{formData.seats}</Typography>
                    <TouchableOpacity onPress={() => setFormData({ ...formData, seats: Math.min(8, formData.seats + 1) })}>
                        <Typography variant="sectionTitle" color={colors.primary}>+</Typography>
                    </TouchableOpacity>
                </View>
            </View>

            <Button title="Continuer" onPress={handleNext} style={styles.footerBtn} />
        </View>
    );

    const renderStep3 = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle">Options & Prix</Typography>

            <View style={styles.optionsList}>
                <View style={styles.optionItem}>
                    <Typography variant="bodyMedium">Fumeur autorisé</Typography>
                    <Switch value={formData.smoking} onValueChange={v => setFormData({ ...formData, smoking: v })} />
                </View>
                <View style={styles.optionItem}>
                    <Typography variant="bodyMedium">Animaux acceptés</Typography>
                    <Switch value={formData.pets} onValueChange={v => setFormData({ ...formData, pets: v })} />
                </View>
                <View style={styles.optionItem}>
                    <Typography variant="bodyMedium">Bagages volumineux</Typography>
                    <Switch value={formData.luggage} onValueChange={v => setFormData({ ...formData, luggage: v })} />
                </View>
            </View>

            <View style={styles.priceSection}>
                <Typography variant="caption" color={colors.textSecondary}>Prix par place</Typography>
                <View style={styles.priceInputWrapper}>
                    <TextInput
                        style={styles.priceInput}
                        value={formData.price}
                        onChangeText={t => setFormData({ ...formData, price: t })}
                        placeholder="1200"
                        keyboardType="numeric"
                    />
                    <Typography variant="sectionTitle" color={colors.textMuted}>DZD</Typography>
                </View>
            </View>

            <Button title="Continuer" onPress={handleNext} style={styles.footerBtn} />
        </View>
    );

    const renderStep4 = () => (
        <View style={styles.stepPage}>
            <Typography variant="sectionTitle">Récapitulatif</Typography>

            <View style={styles.summaryCard}>
                <View style={styles.summarySection}>
                    <Typography variant="captionBold" color={colors.textMuted}>ITINÉRAIRE</Typography>
                    <Typography variant="bodyMedium">
                        {formData.from?.name || '—'} → {formData.to?.name || '—'}
                    </Typography>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summarySection}>
                    <Typography variant="captionBold" color={colors.textMuted}>DÉPART</Typography>
                    <Typography variant="bodyMedium">
                        {format(formData.date, 'eeee d MMMM', { locale: fr })} à {format(formData.time, 'HH:mm')}
                    </Typography>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                    <View style={{ flex: 1 }}>
                        <Typography variant="captionBold" color={colors.textMuted}>PLACES</Typography>
                        <Typography variant="bodyMedium">{formData.seats} places</Typography>
                    </View>
                    <View style={{ flex: 1 }}>
                        <Typography variant="captionBold" color={colors.textMuted}>PRIX</Typography>
                        <Typography variant="sectionTitle" color={colors.primary}>{formData.price || '0'} DZD</Typography>
                    </View>
                </View>
            </View>

            <Button
                title="Publier mon trajet"
                onPress={() => {
                    if (!formData.from || !formData.to) {
                        return; // Prevent triggering if no cities are selected
                    }
                    publishMutation.mutate({
                        fromWilayaId: parseInt(formData.from?.id || formData.from?.code),
                        fromCity: formData.from?.name,
                        toWilayaId: parseInt(formData.to?.id || formData.to?.code),
                        toCity: formData.to?.name,
                        departureDate: format(formData.date, 'yyyy-MM-dd'),
                        departureTime: format(formData.time, 'HH:mm'),
                        availableSeats: formData.seats,
                        pricePerSeat: parseInt(formData.price || '0'),
                        vehicleId: formData.vehicleId || undefined,
                        smokingAllowed: formData.smoking,
                        petsAllowed: formData.pets,
                        luggageAllowed: formData.luggage
                    });
                }}
                loading={publishMutation.isPending}
                style={styles.footerBtn}
            />
        </View>
    );

    return (
        <View style={styles.container}>
            <View style={styles.headerWrapper}>
                <BlurView intensity={Platform.OS === 'ios' ? 80 : 100} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.headerTop}>
                    <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
                        <ArrowLeft size={22} color={colors.textPrimary} strokeWidth={2.5} />
                    </TouchableOpacity>
                    <Typography variant="sectionTitle" style={{ fontWeight: '800' }}>Publier</Typography>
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

            {/* Wilaya Selector Modal */}
            <Modal visible={modalVisible} animationType="slide">
                <View style={styles.modalContainer}>
                    <View style={styles.modalHeader}>
                        <Typography variant="sectionTitle">
                            {selectionType === 'from' ? 'Lieu de départ' : 'Destination'}
                        </Typography>
                        <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                            <X size={24} color={colors.textPrimary} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.modalSearch}>
                        <Search size={20} color={colors.textMuted} />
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
                                <TouchableOpacity style={styles.wilayaItem} onPress={() => selectWilaya(item)}>
                                    <View style={styles.wilayaIcon}>
                                        <Typography variant="bodyMedium" color={colors.primary}>{item.code}</Typography>
                                    </View>
                                    <View style={styles.wilayaNames}>
                                        <Typography variant="bodyMedium">{item.name}</Typography>
                                        <Typography variant="caption" color={colors.textMuted}>{item.name_ar}</Typography>
                                    </View>
                                    <ChevronRight size={20} color={colors.border} />
                                </TouchableOpacity>
                            )}
                        />
                    )}
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.backgroundLight,
    },
    headerWrapper: {
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        zIndex: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: colors.border + '20',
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
        borderRadius: radius.md,
        backgroundColor: colors.backgroundLight,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
    },
    stepIndicatorWrapper: {
        flex: 1,
        alignItems: 'center',
        marginLeft: spacing.lg,
    },
    stepIndicator: {
        flexDirection: 'row',
        gap: 6,
        width: '100%',
    },
    stepLine: {
        flex: 1,
        height: 4,
        backgroundColor: colors.border,
        borderRadius: 2,
    },
    stepLineActive: {
        backgroundColor: colors.primary,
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
        padding: spacing.xl,
        flex: 1,
    },
    inputGroup: {
        gap: spacing.md,
        marginBottom: spacing.lg,
    },
    inputBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        paddingHorizontal: spacing.lg,
        height: 72,
        borderWidth: 1,
        borderColor: colors.border + '40',
        ...shadows.sm,
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: radius.md,
        justifyContent: 'center',
        alignItems: 'center',
    },
    inputContent: {
        flex: 1,
        marginLeft: spacing.lg,
    },
    textInput: {
        flex: 1,
        marginLeft: spacing.lg,
        fontSize: 16,
        color: colors.textPrimary,
    },
    inputText: {
        flex: 1,
        marginLeft: spacing.lg,
        color: colors.textPrimary,
    },
    row: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    halfInput: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.md,
        padding: spacing.lg,
        ...shadows.sm,
    },
    footerBtn: {
        marginTop: 'auto',
        marginBottom: 40,
    },
    vehicleCard: {
        width: 140,
        height: 120,
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginRight: spacing.lg,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: 'transparent',
        ...shadows.sm,
    },
    vehicleCardActive: {
        borderColor: colors.primary,
        backgroundColor: '#F0FDF4',
    },
    checkBadge: {
        position: 'absolute',
        top: 10,
        right: 10,
        backgroundColor: colors.primary,
        width: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyVehicles: {
        width: width - 40,
        height: 120,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.border,
        borderRadius: radius.xl,
        justifyContent: 'center',
        alignItems: 'center',
    },
    seatCounter: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xl,
        padding: spacing.xl,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.xxl,
        ...shadows.sm,
    },
    counterOps: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    optionsList: {
        gap: spacing.md,
        marginBottom: spacing.xxxl,
    },
    optionItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        padding: spacing.lg,
        borderRadius: radius.xl,
        ...shadows.sm,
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
        fontSize: 48,
        fontWeight: '800',
        color: colors.primary,
        marginRight: 10,
        textAlign: 'center',
    },
    summaryCard: {
        backgroundColor: colors.backgroundCard,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        ...shadows.md,
    },
    summarySection: {
        marginVertical: spacing.md,
    },
    summaryDivider: {
        height: 1,
        backgroundColor: '#F1F5F9',
    },
    summaryRow: {
        flexDirection: 'row',
        marginTop: spacing.md,
    },
    modalContainer: {
        flex: 1,
        backgroundColor: colors.backgroundCard,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xxl,
        paddingBottom: spacing.lg,
    },
    closeBtn: {
        padding: spacing.xs,
    },
    modalSearch: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F1F5F9',
        marginHorizontal: spacing.xl,
        paddingHorizontal: spacing.lg,
        height: 50,
        borderRadius: radius.lg,
        marginBottom: spacing.lg,
    },
    modalInput: {
        flex: 1,
        marginLeft: spacing.md,
        fontSize: 16,
        color: colors.textPrimary,
    },
    wilayaList: {
        paddingHorizontal: spacing.xl,
    },
    wilayaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    wilayaIcon: {
        width: 40,
        height: 40,
        borderRadius: radius.full,
        backgroundColor: '#F0FDF4',
        justifyContent: 'center',
        alignItems: 'center',
    },
    wilayaNames: {
        flex: 1,
        marginLeft: spacing.lg,
    },
});

export default PublishTripScreen;
