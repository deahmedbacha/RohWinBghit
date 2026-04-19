import React, { useState, useCallback, useMemo } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
    Platform,
    StatusBar,
    Modal,
    TextInput,
    KeyboardAvoidingView,
    FlatList
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    MapPin,
    Navigation,
    Calendar as CalendarIcon,
    Users,
    ChevronLeft,
    CheckCircle,
    Clock,
    AlignLeft,
    Search,
    X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';

import { 
    Typography, 
    Button, 
    Card, 
} from '../../components/index';
import http from '../../services/http';
import { tripsApi } from '../../services/trips.service';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { WILAYAS } from '../../constants/wilayas';

interface Wilaya {
    code: string;
    name: string;
    name_ar?: string;
}

const CreateTripRequestScreen = () => {
    const nav = useNavigation<any>();
    const route = useRoute();
    const insets = useSafeAreaInsets();
    const { colors: C, isDark } = useTheme();

    const params: any = route.params || {};

    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const [fromWilaya, setFromWilaya] = useState<Wilaya | null>(params.initialFrom || null);
    const [toWilaya, setToWilaya] = useState<Wilaya | null>(params.initialTo || null);
    
    // Default date is tomorrow
    const [date, setDate] = useState<Date>(params.initialDate ? new Date(params.initialDate) : new Date(Date.now() + 86400000));
    const [showDatePicker, setShowDatePicker] = useState(false);
    
    const [timePreference, setTimePreference] = useState<'Matin' | 'Après-midi' | 'Soir'>('Matin');
    const [seats, setSeats] = useState<number>(params.initialSeats || 1);
    const [note, setNote] = useState<string>('');

    // Picker state
    const [pickerVisible, setPickerVisible] = useState(false);
    const [pickerType, setPickerType] = useState<'from' | 'to'>('from');
    const [pickerSearch, setPickerSearch] = useState('');

    const formattedDate = date.toLocaleDateString('fr-DZ', {
        weekday: 'long', day: 'numeric', month: 'long',
    });

    const filteredWilayas = useMemo(() => {
        return WILAYAS.filter(w => 
            w.name.toLowerCase().includes(pickerSearch.toLowerCase()) || 
            w.code.includes(pickerSearch) || 
            (w.name_ar && w.name_ar.includes(pickerSearch))
        );
    }, [pickerSearch]);

    const openWilayaPicker = (type: 'from' | 'to') => {
        setPickerType(type);
        setPickerSearch('');
        setPickerVisible(true);
    };

    const selectWilaya = (wilaya: Wilaya) => {
        if (pickerType === 'from') setFromWilaya(wilaya);
        else setToWilaya(wilaya);
        setPickerVisible(false);
    };

    const handleSubmit = async () => {
        if (!fromWilaya || !toWilaya) {
            Alert.alert('Informations manquantes', 'Veuillez sélectionner la wilaya de départ et d\'arrivée.');
            return;
        }

        if (fromWilaya.code === toWilaya.code) {
            Alert.alert('Erreur', 'Le départ et l\'arrivée doivent être différents.');
            return;
        }

        setLoading(true);
        try {
            await tripsApi.createTripRequest({
                fromWilayaCode: parseInt(fromWilaya.code, 10),
                toWilayaCode: parseInt(toWilaya.code, 10),
                date: date.toISOString().split('T')[0],
                timePreference,
                seats,
                note: note.trim() || undefined,
            });
            setSuccess(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (err: any) {
            const msg = err?.response?.data?.message ?? 'Une erreur est survenue lors de la création de la demande.';
            Alert.alert('Erreur', msg);
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <View style={[styles.successRoot, { paddingTop: insets.top + 40, backgroundColor: C.background }]}>
                <View style={styles.successIcon}>
                    <CheckCircle size={80} color={C.success} strokeWidth={1.5} />
                </View>
                <Typography variant="h2" style={{ color: C.textPrimary, marginBottom: spacing.sm }}>Demande publiée !</Typography>
                <Typography variant="body" align="center" style={{ color: C.textSecondary, marginBottom: spacing.xl, paddingHorizontal: spacing.lg }}>
                    Votre demande a été envoyée ! Les conducteurs de votre région seront notifiés instantanément.
                </Typography>

                <View style={{ flex: 1 }} />
                
                <Button
                    label="Voir mes demandes"
                    onPress={() => {
                        nav.goBack();
                        setTimeout(() => {
                            nav.navigate('MyTripRequests'); 
                        }, 100);
                    }}
                    fullWidth
                    style={{ marginBottom: insets.bottom + 20 }}
                />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView 
            style={[styles.container, { backgroundColor: C.background }]} 
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

            <View style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: C.border }]}>
                <TouchableOpacity style={[styles.backBtn, { backgroundColor: C.surface }]} onPress={() => nav.goBack()}>
                    <ChevronLeft size={24} color={C.primary} />
                </TouchableOpacity>
                <Typography variant="h4" style={{ color: C.textPrimary }}>Créer une demande</Typography>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 100 }]} showsVerticalScrollIndicator={false}>
                
                <View style={styles.formSection}>
                    <Typography variant="label" style={{ color: C.textMuted, marginBottom: spacing.sm }}>ITINÉRAIRE</Typography>
                    <TouchableOpacity style={[styles.inputField, { backgroundColor: C.surface, borderColor: C.border }]} onPress={() => openWilayaPicker('from')}>
                        <MapPin size={20} color={C.primary} style={styles.inputIcon} />
                        <Typography variant="body" style={{ color: fromWilaya ? C.textPrimary : C.textMuted }}>
                            {fromWilaya ? `${fromWilaya.code} - ${fromWilaya.name}` : 'Wilaya de départ'}
                        </Typography>
                    </TouchableOpacity>

                    <TouchableOpacity style={[styles.inputField, { backgroundColor: C.surface, borderColor: C.border, marginTop: spacing.md }]} onPress={() => openWilayaPicker('to')}>
                        <Navigation size={20} color={C.primary} style={styles.inputIcon} />
                        <Typography variant="body" style={{ color: toWilaya ? C.textPrimary : C.textMuted }}>
                            {toWilaya ? `${toWilaya.code} - ${toWilaya.name}` : 'Wilaya de destination'}
                        </Typography>
                    </TouchableOpacity>
                </View>

                <View style={styles.formSection}>
                    <Typography variant="label" style={{ color: C.textMuted, marginBottom: spacing.sm }}>DATE & HEURE</Typography>
                    <TouchableOpacity style={[styles.inputField, { backgroundColor: C.surface, borderColor: C.border }]} onPress={() => setShowDatePicker(true)}>
                        <CalendarIcon size={20} color={C.primary} style={styles.inputIcon} />
                        <Typography variant="body" style={{ color: C.textPrimary }}>{formattedDate}</Typography>
                    </TouchableOpacity>

                    {showDatePicker && (
                        <DateTimePicker
                            value={date}
                            mode="date"
                            display="default"
                            minimumDate={new Date()}
                            onChange={(event, selectedDate) => {
                                setShowDatePicker(false);
                                if (selectedDate) setDate(selectedDate);
                            }}
                        />
                    )}

                    <View style={styles.preferencesRow}>
                        {['Matin', 'Après-midi', 'Soir'].map((pref) => (
                            <TouchableOpacity
                                key={pref}
                                style={[
                                    styles.prefChip,
                                    { backgroundColor: timePreference === pref ? C.primary : C.surface, borderColor: C.border }
                                ]}
                                onPress={() => setTimePreference(pref as any)}
                            >
                                <Typography variant="body" style={{ color: timePreference === pref ? '#FFF' : C.textPrimary }}>{pref}</Typography>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View style={styles.formSection}>
                    <Typography variant="label" style={{ color: C.textMuted, marginBottom: spacing.sm }}>PASSAGERS ({seats})</Typography>
                    <View style={styles.stepperContainer}>
                        <TouchableOpacity 
                            style={[styles.stepperBtn, { backgroundColor: C.surface }]}
                            onPress={() => setSeats(Math.max(1, seats - 1))}
                            disabled={seats <= 1}
                        >
                            <Typography variant="h3" style={{ color: seats <= 1 ? C.textMuted : C.primary }}>-</Typography>
                        </TouchableOpacity>
                        
                        <Users size={24} color={C.primary} />
                        
                        <TouchableOpacity 
                            style={[styles.stepperBtn, { backgroundColor: C.surface }]}
                            onPress={() => setSeats(Math.min(8, seats + 1))}
                            disabled={seats >= 8}
                        >
                            <Typography variant="h3" style={{ color: seats >= 8 ? C.textMuted : C.primary }}>+</Typography>
                        </TouchableOpacity>
                    </View>
                </View>

                <View style={styles.formSection}>
                    <Typography variant="label" style={{ color: C.textMuted, marginBottom: spacing.sm }}>NOTE POUR LE CONDUCTEUR (OPTIONNELLE)</Typography>
                    <View style={[styles.textAreaContainer, { backgroundColor: C.surface, borderColor: C.border }]}>
                        <AlignLeft size={20} color={C.textMuted} style={{ marginTop: 12, marginLeft: 12 }} />
                        <TextInput
                            style={[styles.textArea, { color: C.textPrimary }]}
                            placeholder="Ex: J'ai un gros bagage, je voyage avec un chat..."
                            placeholderTextColor={C.textMuted}
                            multiline
                            numberOfLines={4}
                            value={note}
                            onChangeText={setNote}
                            maxLength={500}
                        />
                    </View>
                </View>

            </ScrollView>

            <View style={[styles.footer, { bottom: insets.bottom || spacing.xl, backgroundColor: C.background }]}>
                <Button
                    label="Soumettre la demande"
                    onPress={handleSubmit}
                    loading={loading}
                    fullWidth
                    size="lg"
                />
            </View>

            {/* WILAYA PICKER MODAL */}
            <Modal visible={pickerVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPickerVisible(false)}>
                <View style={[styles.modalContainer, { backgroundColor: C.background, paddingTop: Platform.OS === 'ios' ? 20 : 0 }]}>
                    <View style={[styles.modalHeader, { borderBottomColor: C.border }]}>
                        <Typography variant="h4" style={{ color: C.textPrimary }}>
                            {pickerType === 'from' ? 'Départ' : 'Destination'}
                        </Typography>
                        <TouchableOpacity onPress={() => setPickerVisible(false)} style={styles.modalCloseBtn}>
                            <X size={24} color={C.textPrimary} />
                        </TouchableOpacity>
                    </View>
                    
                    <View style={[styles.searchContainer, { backgroundColor: C.surface }]}>
                        <Search size={20} color={C.textMuted} />
                        <TextInput
                            style={[styles.searchInput, { color: C.textPrimary }]}
                            placeholder="Rechercher une wilaya..."
                            placeholderTextColor={C.textMuted}
                            value={pickerSearch}
                            onChangeText={setPickerSearch}
                            autoFocus
                        />
                    </View>

                    <FlatList
                        data={filteredWilayas}
                        keyExtractor={(item) => item.code.toString()}
                        renderItem={({ item }) => (
                            <TouchableOpacity style={[styles.wilayaItem, { borderBottomColor: C.border }]} onPress={() => selectWilaya(item)}>
                                <Typography variant="h5" style={{ color: C.primary, width: 40, fontFamily: 'monospace' }}>{item.code}</Typography>
                                <Typography variant="bodyBold" style={{ color: C.textPrimary, flex: 1 }}>{item.name}</Typography>
                                {item.name_ar && <Typography variant="body" style={{ color: C.textSecondary }}>{item.name_ar}</Typography>}
                            </TouchableOpacity>
                        )}
                        keyboardShouldPersistTaps="handled"
                    />
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
        borderBottomWidth: 1,
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    scroll: {
        padding: spacing.xl,
    },
    formSection: {
        marginBottom: spacing.xl,
    },
    inputField: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderRadius: 16,
        borderWidth: 1,
    },
    inputIcon: {
        marginRight: spacing.md,
    },
    preferencesRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        marginTop: spacing.md,
    },
    prefChip: {
        flex: 1,
        paddingVertical: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
    },
    stepperContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        marginTop: spacing.sm,
    },
    stepperBtn: {
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    textAreaContainer: {
        flexDirection: 'row',
        borderRadius: 16,
        borderWidth: 1,
        height: 120,
    },
    textArea: {
        flex: 1,
        padding: spacing.md,
        paddingTop: 14,
        textAlignVertical: 'top',
        fontSize: 16,
    },
    footer: {
        position: 'absolute',
        left: 0,
        right: 0,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.md,
    },
    successRoot: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
    },
    successIcon: {
        marginBottom: spacing.xl,
    },
    modalContainer: {
        flex: 1,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.xl,
        borderBottomWidth: 1,
    },
    modalCloseBtn: {
        position: 'absolute',
        right: spacing.xl,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        margin: spacing.lg,
        paddingHorizontal: spacing.md,
        borderRadius: 12,
        height: 48,
    },
    searchInput: {
        flex: 1,
        marginLeft: spacing.sm,
        fontSize: 16,
    },
    wilayaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.xl,
        borderBottomWidth: 1,
    },
});

export default CreateTripRequestScreen;
