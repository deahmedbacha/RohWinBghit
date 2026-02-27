import React, { useState, useRef, useEffect } from 'react';
import {
    StyleSheet,
    View,
    TextInput,
    TouchableOpacity,
    Animated,
    Dimensions,
    KeyboardAvoidingView,
    Platform,
    Alert,
    ScrollView,
    Text,
    BackHandler,
    Modal,
    FlatList,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { authApi, userApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { API_URL } from '../../constants/config';
import * as Haptics from 'expo-haptics';
import { User, Car, ChevronDown, Search, X } from 'lucide-react-native';
import { WILAYAS } from '../../constants/wilayas';

const { width, height } = Dimensions.get('window');

// ─── Composant OTP ───────────────────────────────────────────────────────────
const OtpInput = ({
    value,
    onChange,
}: {
    value: string;
    onChange: (v: string) => void;
}) => {
    const inputRef = useRef<TextInput>(null);
    const digits = value.padEnd(6, ' ').split('');

    return (
        <TouchableOpacity
            activeOpacity={1}
            onPress={() => inputRef.current?.focus()}
            style={styles.otpRow}
        >
            {digits.map((d, i) => (
                <View
                    key={i}
                    style={[
                        styles.otpBox,
                        i === value.length && styles.otpBoxActive,
                        d.trim() !== '' && styles.otpBoxFilled,
                    ]}
                >
                    <Text style={styles.otpDigit}>{d.trim()}</Text>
                    {i === value.length && <View style={styles.otpCursor} />}
                </View>
            ))}
            <TextInput
                ref={inputRef}
                value={value}
                onChangeText={(t) => onChange(t.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
                style={styles.otpHiddenInput}
                caretHidden
            />
        </TouchableOpacity>
    );
};

// ─── Composant Sexe ──────────────────────────────────────────────────────────
const GenderPicker = ({
    value,
    onChange,
}: {
    value: string;
    onChange: (v: string) => void;
}) => (
    <View style={styles.genderRow}>
        {[
            { key: 'male', ar: 'ذكر', fr: 'Homme' },
            { key: 'female', ar: 'أنثى', fr: 'Femme' },
        ].map((g) => (
            <TouchableOpacity
                key={g.key}
                style={[styles.genderBtn, value === g.key && styles.genderBtnActive]}
                onPress={() => onChange(g.key)}
                activeOpacity={0.8}
            >
                <Text style={[styles.genderAr, value === g.key && styles.genderTextActive]}>
                    {g.ar}
                </Text>
                <Text style={[styles.genderFr, value === g.key && { color: 'rgba(255,255,255,0.75)' }]}>
                    {g.fr}
                </Text>
            </TouchableOpacity>
        ))}
    </View>
);

// ─── Sélecteur Oui/Non ────────────────────────────────────────────────────────
const YesNoPicker = ({
    value,
    onChange,
}: {
    value: boolean;
    onChange: (v: boolean) => void;
}) => (
    <View style={styles.genderRow}>
        {[
            { key: true, ar: 'نعم', fr: 'Oui' },
            { key: false, ar: 'لا', fr: 'Non' },
        ].map((g) => (
            <TouchableOpacity
                key={String(g.key)}
                style={[styles.genderBtn, value === g.key && styles.genderBtnActive]}
                onPress={() => onChange(g.key)}
                activeOpacity={0.8}
            >
                <Text style={[styles.genderAr, value === g.key && styles.genderTextActive]}>
                    {g.ar}
                </Text>
                <Text style={[styles.genderFr, value === g.key && { color: 'rgba(255,255,255,0.75)' }]}>
                    {g.fr}
                </Text>
            </TouchableOpacity>
        ))}
    </View>
);

// ─── Composant Checkbox ──────────────────────────────────────────────────────
const Checkbox = ({
    label,
    value,
    onChange,
}: {
    label: string;
    value: boolean;
    onChange: (v: boolean) => void;
}) => (
    <TouchableOpacity
        style={styles.checkboxContainer}
        onPress={() => onChange(!value)}
        activeOpacity={0.7}
    >
        <View style={[styles.checkbox, value && styles.checkboxChecked]}>
            {value && <View style={styles.checkboxInner} />}
        </View>
        <Text style={styles.checkboxLabel}>{label}</Text>
    </TouchableOpacity>
);


// ─── Composant Wilaya Picker Modal ──────────────────────────────────────────
const WilayaPickerModal = ({
    visible,
    onClose,
    onSelect,
}: {
    visible: boolean;
    onClose: () => void;
    onSelect: (code: string) => void;
}) => {
    const [search, setSearch] = useState('');
    const filtered = WILAYAS.filter(w =>
        w.name.toLowerCase().includes(search.toLowerCase()) ||
        w.code.includes(search) ||
        w.name_ar.includes(search)
    );

    return (
        <Modal visible={visible} animationType="slide" transparent={false}>
            <View style={{ flex: 1, backgroundColor: '#FFF', paddingTop: Platform.OS === 'ios' ? 60 : 20 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 20 }}>
                    <Typography variant="h3" style={{ flex: 1 }}>Choisir une Wilaya</Typography>
                    <TouchableOpacity onPress={onClose} style={{ padding: 8 }}>
                        <X size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                </View>

                <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
                    <View style={styles.searchBar}>
                        <Search size={20} color={colors.textMuted} />
                        <TextInput
                            placeholder="Rechercher une wilaya..."
                            style={styles.searchInput}
                            value={search}
                            onChangeText={setSearch}
                        />
                    </View>
                </View>

                <FlatList
                    data={filtered}
                    keyExtractor={(item) => item.code}
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            style={styles.wilayaItem}
                            onPress={() => {
                                onSelect(item.code);
                                onClose();
                            }}
                        >
                            <View style={styles.wilayaBadge}>
                                <Text style={styles.wilayaBadgeText}>{item.code}</Text>
                            </View>
                            <View style={{ flex: 1, marginLeft: 15 }}>
                                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.textPrimary }}>{item.name}</Text>
                            </View>
                            <Text style={{ fontSize: 16, color: colors.textMuted }}>{item.name_ar}</Text>
                        </TouchableOpacity>
                    )}
                    contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
                />
            </View>
        </Modal>
    );
};

// ─── Écran Flow Unique (Wizard) ─────────────────────────────────────────────
const AuthFlowScreen = () => {
    const navigation = useNavigation<any>();
    const login = useAuthStore((s) => s.login);
    const updateUser = useAuthStore((s) => s.updateUser);

    // Initialise intelligemment selon l'état existant pour éviter les boucles au redémarrage/remount
    const user = useAuthStore((s) => s.user);

    const [step, setStep] = useState<'role' | 'phone' | 'otp' | 'profile'>(() => {
        if (user && (!user.firstName || user.firstName === 'Utilisateur')) return 'profile';
        return 'role';
    });

    // Instead of relying on user.role which often defaults to passenger in backend for new users, Let's maintain local state if it exists.
    const [selectedRole, setSelectedRole] = useState<'passenger' | 'driver' | 'admin' | null>(() => {
        // If we came directly to profile, we might want to respect what was chosen before.
        // For new users, we MUST NOT blindly trust user.role from DB if they are just setting it up.
        return null;
    });

    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('123456');
    const [isLoading, setIsLoading] = useState(false);
    const [isNewUser, setIsNewUser] = useState(false);
    const [countdown, setCountdown] = useState(60);
    const [canResend, setCanResend] = useState(false);
    const [isWilayaPickerVisible, setIsWilayaPickerVisible] = useState(false);
    const [registrationToken, setRegistrationToken] = useState<string | null>(null);

    // Profile Form
    const [profile, setProfile] = useState({
        firstName: '',
        lastName: '',
        gender: '',
        dateOfBirth: '',
        wilayaCode: '',
        hasCar: false,
        hasLicenseTwoYears: false
    });

    // Animations
    const fadeAnim = useRef(new Animated.Value(1)).current;
    const slideAnim = useRef(new Animated.Value(0)).current;

    // Handle Android hardware back button
    useEffect(() => {
        const backAction = () => {
            if (step === 'phone') {
                transitionTo('role');
                return true;
            }
            if (step === 'otp') {
                transitionTo('phone');
                return true;
            }
            // For profile step, if it's a new user, maybe back should do nothing 
            // to avoid state loss, but they have the "Reset" button anyway.
            if (step === 'profile') {
                return true; // Consume the event to avoid "GO_BACK" error
            }
            return false; // Exit app or default behavior
        };

        const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
        return () => backHandler.remove();
    }, [step]);

    // Countdown timer for OTP
    useEffect(() => {
        if (step !== 'otp') return;
        setCountdown(60);
        setCanResend(false);
        const t = setInterval(() => {
            setCountdown((c) => {
                if (c <= 1) { clearInterval(t); setCanResend(true); return 0; }
                return c - 1;
            });
        }, 1000);
        return () => clearInterval(t);
    }, [step]);

    // Handle smooth step transitions
    const transitionTo = (nextStep: 'role' | 'phone' | 'otp' | 'profile') => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 10, duration: 150, useNativeDriver: true }),
        ]).start(() => {
            setStep(nextStep);
            if (nextStep === 'otp') {
                setOtp('123456');
            }
            Animated.parallel([
                Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
                Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
            ]).start();
        });
    };

    // ── 1. Sélectionner Role ──────────────────────────────
    const handleRoleSelect = (role: 'passenger' | 'driver') => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setSelectedRole(role);
        transitionTo('phone');
    };

    // ── 2. Envoyer OTP ────────────────────────────────────
    const handleSendOtp = async () => {
        const cleaned = phone.replace(/[\s-]/g, '');
        if (cleaned.length !== 9) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Numéro invalide', 'Veuillez saisir exactement 9 chiffres (ex: 770123456)');
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsLoading(true);

        console.log(`[DEBUG] Calling sendOtp for: "${cleaned}"`);
        try {
            await authApi.sendOtp(cleaned, selectedRole || 'passenger');
            setCountdown(60);
            setCanResend(false);
            transitionTo('otp');
        } catch (error: any) {
            console.error('Send OTP Error:', error);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Erreur', error.response?.data?.message || error.message || 'Impossible d\'envoyer le code');
        } finally {
            setIsLoading(false);
        }
    };

    // ── 3. Vérifier OTP ───────────────────────────────────
    const handleVerifyOtp = async () => {
        if (otp.length !== 6 || isLoading) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsLoading(true);

        const cleanedPhone = phone.replace(/[\s-]/g, '');
        console.log(`[DEBUG] Calling verifyOtp at ${API_URL} for: "${cleanedPhone}" with code: "${otp}"`);

        try {
            const response = await authApi.verifyOtp(cleanedPhone, otp);
            const data = response.data.data;

            if (data.needsRegistration) {
                // NEW USER: User record does not exist yet in DB
                setRegistrationToken(data.registrationToken);
                setIsNewUser(true);
                transitionTo('profile');
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } else {
                // EXISTING USER: Login
                const { user, accessToken, refreshToken } = data;
                console.log('[DEBUG] Existing user data:', JSON.stringify(user, null, 2));
                console.log(`[DEBUG] Comparing Roles: DB=${user.role} | Selected=${selectedRole}`);

                // Security check
                if (selectedRole && user.role !== selectedRole) {
                    console.log(`[DEBUG] Role mismatch! Blocking login.`);
                    setIsLoading(false);
                    Alert.alert(
                        'Accès refusé',
                        `Ce numéro appartient à un compte ${user.role === 'driver' ? 'Chauffeur' : 'Passager'}.\n\nVeuillez retourner à l'accueil et choisir l'espace approprié.`
                    );
                    return;
                }

                console.log('[DEBUG] Role check passed. Calling login store action...');
                login(user, accessToken, refreshToken);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch (error: any) {
            console.error('Verify OTP Error:', error);
            console.log('[DEBUG] Error Response Data:', JSON.stringify(error.response?.data, null, 2));
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Erreur', error.response?.data?.message || 'Code incorrect');
            setOtp(''); // Clear on error
        } finally {
            setIsLoading(false);
        }
    };

    // Auto-submit OTP
    useEffect(() => {
        if (otp.length === 6 && step === 'otp' && !isLoading) {
            handleVerifyOtp();
        }
    }, [otp, step]);

    // ── 4. Compléter le Profil ────────────────────────────
    const handleCompleteProfile = async () => {
        if (!profile.firstName.trim() || !profile.lastName.trim()) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Champs requis', 'Veuillez renseigner votre nom et prénom');
            return;
        }

        // Validation simple pour Chauffeur
        if (selectedRole === 'driver') {
            if (!profile.wilayaCode.trim()) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                Alert.alert('Champs chauffeurs requis', 'Veuillez renseigner votre wilaya');
                return;
            }
        }

        setIsLoading(true);
        try {
            if (registrationToken) {
                // CRÉATION RÉELLE DU COMPTE (Nouveau Flux)
                const { data } = await authApi.completeRegistration({
                    registrationToken,
                    firstName: profile.firstName.trim(),
                    lastName: profile.lastName.trim(),
                    gender: profile.gender || undefined,
                    dateOfBirth: profile.dateOfBirth || undefined,
                    wilayaCode: profile.wilayaCode.trim() || undefined,
                    hasCar: profile.hasCar,
                    hasLicenseTwoYears: profile.hasLicenseTwoYears,
                });

                const { user, accessToken, refreshToken } = data.data;
                login(user, accessToken, refreshToken);
            } else {
                // MISE À JOUR (Utilisateur existant qui n'avait pas fini)
                const { data } = await userApi.updateProfile({
                    firstName: profile.firstName.trim(),
                    lastName: profile.lastName.trim(),
                    gender: profile.gender || undefined,
                    dateOfBirth: profile.dateOfBirth || undefined,
                    role: selectedRole || 'passenger',
                    wilayaCode: profile.wilayaCode.trim() || undefined,
                    hasCar: profile.hasCar,
                    hasLicenseTwoYears: profile.hasLicenseTwoYears,
                });

                updateUser(data.data.user);
            }
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            // AppNavigator will handle routing since user state is updated
        } catch (error: any) {
            console.error('Update Profile Error:', error);
            const msg = error.response?.data?.message || error.message || 'Erreur lors de la mise à jour du profil';
            Alert.alert('Erreur', msg);
        } finally {
            setIsLoading(false);
        }
    };

    // ─── RENDUS DES ETAPES ──────────────────────────────────────────────────────

    const renderRoleStep = () => (
        <View style={styles.stepContainer}>
            <Typography variant="h2" align="center" style={{ marginBottom: 30 }}>
                Choisissez votre espace
            </Typography>

            <TouchableOpacity
                style={styles.choiceBtn}
                onPress={() => handleRoleSelect('passenger')}
            >
                <View style={styles.roleIcon}>
                    <User size={32} color={colors.primary} />
                </View>
                <View style={styles.roleContent}>
                    <Typography variant="h3">Je voyage</Typography>
                    <Typography variant="caption" color={colors.textSecondary}>
                        Trouvez un trajet (Passager)
                    </Typography>
                </View>
            </TouchableOpacity>

            <TouchableOpacity
                style={styles.choiceBtn}
                onPress={() => handleRoleSelect('driver')}
            >
                <View style={styles.roleIcon}>
                    <Car size={32} color={colors.primary} />
                </View>
                <View style={styles.roleContent}>
                    <Typography variant="h3">Je conduis</Typography>
                    <Typography variant="caption" color={colors.textSecondary}>
                        Proposez un trajet (Chauffeur)
                    </Typography>
                </View>
            </TouchableOpacity>
        </View>
    );

    const renderPhoneStep = () => (
        <View style={styles.stepContainer}>
            <Typography variant="h2" align="center" style={{ marginBottom: 10 }}>
                Bienvenue
            </Typography>
            <Typography variant="body" color={colors.textSecondary} align="center" style={{ marginBottom: 30 }}>
                Entrez votre numéro pour continuer
            </Typography>

            <View style={styles.phoneRow}>
                <View style={styles.countryCode}>
                    <Text style={styles.flag}>🇩🇿</Text>
                    <Text style={styles.countryCodeText}>+213</Text>
                </View>
                <TextInput
                    style={styles.inputField}
                    placeholder="7 70 00 00 00"
                    value={phone}
                    onChangeText={(v) => setPhone(v.replace(/[^0-9]/g, '').slice(0, 9))}
                    keyboardType="phone-pad"
                    maxLength={9}
                    autoFocus={Platform.OS === 'ios'}
                    placeholderTextColor="#94A3B8"
                />
            </View>

            <Button
                title="Continuer"
                onPress={handleSendOtp}
                loading={isLoading}
                disabled={phone.length !== 9}
                style={{ marginTop: 20 }}
            />

            <TouchableOpacity onPress={() => transitionTo('role')} style={styles.linkButton}>
                <Text style={styles.linkText}>Changer l'espace sélectionné</Text>
            </TouchableOpacity>
        </View>
    );

    const renderOtpStep = () => (
        <View style={styles.stepContainer}>
            <Text style={{ fontSize: 44, textAlign: 'center', marginBottom: 10 }}>✉️</Text>
            <Typography variant="h2" align="center" style={{ marginBottom: 10 }}>
                Vérification
            </Typography>
            <Typography variant="body" color={colors.textSecondary} align="center" style={{ marginBottom: 30 }}>
                Code envoyé au +213 {phone}
            </Typography>

            <OtpInput value={otp} onChange={setOtp} />

            {isLoading && (
                <Text style={{ textAlign: 'center', color: colors.primary, marginTop: 10 }}>
                    Vérification en cours...
                </Text>
            )}

            <View style={{ alignItems: 'center', marginTop: 20 }}>
                {canResend ? (
                    <TouchableOpacity onPress={() => { setOtp(''); handleSendOtp(); }}>
                        <Text style={{ color: colors.primary, fontWeight: '600' }}>Renvoyer le code</Text>
                    </TouchableOpacity>
                ) : (
                    <Text style={{ color: colors.textSecondary }}>Renvoyer dans {countdown}s</Text>
                )}
            </View>

            <TouchableOpacity onPress={() => transitionTo('phone')} style={[styles.linkButton, { marginTop: 30 }]}>
                <Text style={styles.linkText}>Modifier le numéro</Text>
            </TouchableOpacity>
        </View>
    );

    const renderProfileStep = () => (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.stepContainer}>
                {selectedRole === 'driver' ? (
                    <>
                        <Typography variant="h2" style={{ marginBottom: 16, fontSize: 32, fontWeight: '900', color: '#000', lineHeight: 38 }}>
                            Inscrivez-vous sans vous déplacer
                        </Typography>
                        <Typography variant="body" color="#64748B" style={{ marginBottom: 35, lineHeight: 22, fontSize: 16 }}>
                            Conduire avec RohWinBghit, c'est gérer son activité de façon autonome et augmenter ses revenus grâce à l'application leader du marché.
                        </Typography>

                        <Text style={styles.inputLabel}>Nom</Text>
                        <TextInput
                            style={styles.inputFieldYassir}
                            placeholder="Saisissez votre nom"
                            placeholderTextColor="#94A3B8"
                            value={profile.lastName}
                            onChangeText={(v) => setProfile((p) => ({ ...p, lastName: v }))}
                        />

                        <Text style={[styles.inputLabel, { marginTop: 22 }]}>Prénom</Text>
                        <TextInput
                            style={styles.inputFieldYassir}
                            placeholder="Saisissez votre prénom"
                            placeholderTextColor="#94A3B8"
                            value={profile.firstName}
                            onChangeText={(v) => setProfile((p) => ({ ...p, firstName: v }))}
                        />

                        <View style={{ marginTop: 15 }}>
                            <Text style={styles.inputLabel}>Wilaya</Text>
                            <TouchableOpacity
                                style={styles.wilayaPickerYassir}
                                activeOpacity={0.7}
                                onPress={() => setIsWilayaPickerVisible(true)}
                            >
                                <Text style={{ flex: 1, fontSize: 15, color: profile.wilayaCode ? colors.textPrimary : '#94A3B8', fontWeight: '600' }}>
                                    {profile.wilayaCode ? `${profile.wilayaCode} - ${WILAYAS.find(w => w.code === profile.wilayaCode)?.name}` : "Choisir votre wilaya"}
                                </Text>
                                <ChevronDown size={18} color="#64748B" />
                            </TouchableOpacity>
                        </View>

                        <WilayaPickerModal
                            visible={isWilayaPickerVisible}
                            onClose={() => setIsWilayaPickerVisible(false)}
                            onSelect={(code) => setProfile(p => ({ ...p, wilayaCode: code }))}
                        />

                        <View style={{ marginTop: 25, gap: 15 }}>
                            <Checkbox
                                label="J'ai ma propre voiture"
                                value={profile.hasCar}
                                onChange={(v) => setProfile(p => ({ ...p, hasCar: v }))}
                            />
                            <Checkbox
                                label="J'ai un permis de conduire valide de plus de 2 ans"
                                value={profile.hasLicenseTwoYears}
                                onChange={(v) => setProfile(p => ({ ...p, hasLicenseTwoYears: v }))}
                            />
                        </View>
                    </>
                ) : (
                    <>
                        <Typography variant="h2" align="center" style={{ marginBottom: 10 }}>
                            Informations
                        </Typography>
                        <Typography variant="body" color={colors.textSecondary} align="center" style={{ marginBottom: 30 }}>
                            Dites-nous un peu plus sur vous
                        </Typography>

                        <TextInput
                            style={styles.inputField}
                            placeholder="Prénom"
                            placeholderTextColor="#94A3B8"
                            value={profile.firstName}
                            onChangeText={(v) => setProfile((p) => ({ ...p, firstName: v }))}
                        />

                        <TextInput
                            style={[styles.inputField, { marginTop: 15 }]}
                            placeholder="Nom de famille"
                            placeholderTextColor="#94A3B8"
                            value={profile.lastName}
                            onChangeText={(v) => setProfile((p) => ({ ...p, lastName: v }))}
                        />

                        <View style={{ marginTop: 15 }}>
                            <GenderPicker
                                value={profile.gender}
                                onChange={(v) => setProfile((p) => ({ ...p, gender: v }))}
                            />
                        </View>

                        <TextInput
                            style={[styles.inputField, { marginTop: 15 }]}
                            placeholder="Date de naissance (JJ/MM/AAAA) optionnel"
                            placeholderTextColor="#94A3B8"
                            value={profile.dateOfBirth}
                            onChangeText={(v) => {
                                const nums = v.replace(/\D/g, '');
                                let formatted = nums;
                                if (nums.length > 2) formatted = nums.slice(0, 2) + '/' + nums.slice(2);
                                if (nums.length > 4) formatted = nums.slice(0, 2) + '/' + nums.slice(2, 4) + '/' + nums.slice(4);
                                setProfile((p) => ({ ...p, dateOfBirth: formatted.slice(0, 10) }));
                            }}
                            keyboardType="numeric"
                            maxLength={10}
                        />
                    </>
                )}

                <Button
                    title={selectedRole === 'driver' ? "S'inscrire" : "Commencer l'aventure"}
                    onPress={handleCompleteProfile}
                    loading={isLoading}
                    style={{ marginTop: 40, borderRadius: 18 }}
                />

                {selectedRole === 'driver' && (
                    <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 20 }}>
                        En vous inscrivant à RohWinBghit vous acceptez <Text style={{ textDecorationLine: 'underline' }}>les conditions d'utilisations.</Text>
                    </Typography>
                )}

                <TouchableOpacity
                    onPress={() => {
                        useAuthStore.getState().logout();
                        setStep('role');
                        setSelectedRole(null);
                        setRegistrationToken(null);
                        setIsNewUser(false);
                        setProfile({
                            firstName: '',
                            lastName: '',
                            gender: '',
                            dateOfBirth: '',
                            wilayaCode: '',
                            hasCar: false,
                            hasLicenseTwoYears: false
                        });
                    }}
                    style={{ alignItems: 'center', marginTop: 20, paddingBottom: 30 }}
                >
                    <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: '600' }}>Annuler et revenir au début</Text>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );

    // ─── Rendu Principal ────────────────────────────────────────────────────────
    return (
        <View style={styles.container}>
            {/* Dynamic Header */}
            <LinearGradient
                colors={colors.primaryGradient as [string, string]}
                style={styles.heroWrapper}
            >
                <Typography variant="hero" color={colors.textWhite} align="center">
                    {step === 'role' ? 'RohWinBghit' : selectedRole === 'driver' ? '🚗 Espace Chauffeur' : '🧍 Espace Passager'}
                </Typography>
                <Typography variant="body" color={colors.textWhite} align="center" style={{ marginTop: 5, opacity: 0.9 }}>
                    {step === 'role' ? 'Voyagez ensemble, vivez mieux 🇩🇿' : 'Connexion sécurisée sans mot de passe'}
                </Typography>

                {/* Progress Dots (Optional visualization) */}
                {step !== 'role' && (
                    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 20, gap: 8 }}>
                        <View style={[styles.dot, step === 'phone' && styles.dotActive]} />
                        <View style={[styles.dot, step === 'otp' && styles.dotActive]} />
                        {isNewUser && <View style={[styles.dot, step === 'profile' && styles.dotActive]} />}
                    </View>
                )}
            </LinearGradient>

            {/* Main Card Content */}
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
                <View style={[styles.card, Platform.OS === 'android' && { elevation: 0 }]}>
                    <Animated.View style={[{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                        {step === 'role' && renderRoleStep()}
                        {step === 'phone' && renderPhoneStep()}
                        {step === 'otp' && renderOtpStep()}
                        {step === 'profile' && renderProfileStep()}
                    </Animated.View>
                </View>
            </KeyboardAvoidingView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundLight },
    heroWrapper: {
        paddingTop: 80,
        paddingBottom: 60,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
    },
    card: {
        flex: 1,
        marginTop: -30,
        backgroundColor: colors.backgroundCard,
        borderTopLeftRadius: radius.xxl,
        borderTopRightRadius: radius.xxl,
        ...shadows.lg,
    },
    stepContainer: {
        padding: spacing.xl,
        paddingTop: 30,
        flex: 1,
    },

    // Progress Dots
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
    dotActive: { width: 24, backgroundColor: '#FFF' },

    // Role Selection
    choiceBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 2,
        borderColor: colors.border,
        backgroundColor: '#F8FAFC',
        marginBottom: 15,
    },
    roleIcon: {
        width: 60,
        height: 60,
        borderRadius: radius.lg,
        backgroundColor: colors.backgroundCard,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.sm,
    },
    roleContent: { flex: 1, marginLeft: spacing.lg },

    // Inputs
    phoneRow: { flexDirection: 'row', gap: 10 },
    countryCode: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 56,
        paddingHorizontal: 12,
        borderWidth: 1.5,
        borderColor: colors.border,
        borderRadius: radius.lg,
        backgroundColor: '#F8FAFC',
        gap: 6,
    },
    flag: { fontSize: 18 },
    countryCodeText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
    inputField: {
        flex: 1,
        height: 56,
        borderWidth: 1.5,
        borderColor: colors.primary,
        borderRadius: radius.lg,
        paddingHorizontal: spacing.md,
        fontSize: 18,
        fontWeight: '600',
        color: colors.textPrimary,
    },

    // OTP
    otpRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
    otpBox: {
        width: 45,
        height: 56,
        borderWidth: 1.5,
        borderColor: '#CBD5E1',
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
    },
    otpBoxActive: { borderColor: colors.primary, borderWidth: 2, backgroundColor: '#FFF' },
    otpBoxFilled: { borderColor: colors.primary, backgroundColor: '#FFF' },
    otpDigit: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
    otpCursor: { position: 'absolute', width: 2, height: 24, backgroundColor: colors.primary },
    otpHiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },

    // Gender
    genderRow: { flexDirection: 'row', gap: 12 },
    genderBtn: {
        flex: 1,
        height: 56,
        borderWidth: 1.5,
        borderColor: '#E2E8F0',
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
    },
    genderBtnActive: { borderColor: colors.primary, backgroundColor: colors.primary },
    genderAr: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
    genderFr: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
    genderTextActive: { color: '#FFF' },

    // Shared
    linkButton: { alignItems: 'center', marginTop: 20 },
    linkText: { color: colors.textMuted, fontSize: 14, fontWeight: '500' },

    // Yassir Redesign
    inputLabel: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 8,
        marginLeft: 2,
    },
    inputFieldYassir: {
        height: 54,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        borderRadius: 14,
        paddingHorizontal: 16,
        fontSize: 16,
        color: colors.textPrimary,
        backgroundColor: '#FFF',
    },
    phoneRowYassir: {
        flexDirection: 'row',
        height: 54,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        borderRadius: 14,
        backgroundColor: '#FFF',
        alignItems: 'center',
        paddingHorizontal: 12,
    },
    countryCodeYassir: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderRightWidth: 1,
        borderRightColor: '#F1F5F9',
        paddingRight: 10,
    },
    phonePrefixYassir: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.textPrimary,
        marginLeft: 10,
    },
    wilayaPickerYassir: {
        height: 54,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        borderRadius: 14,
        backgroundColor: '#FFF',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
    },
    checkboxContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: '#CBD5E1',
        backgroundColor: '#FFF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkboxChecked: {
        borderColor: colors.primary,
        backgroundColor: colors.primary,
    },
    checkboxInner: {
        width: 10,
        height: 10,
        borderRadius: 2,
        backgroundColor: '#FFF',
    },
    checkboxLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: colors.textPrimary,
        flex: 1,
    },

    // Wilaya Modal Extras
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F1F5F9',
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 48,
        gap: 10,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: colors.textPrimary,
    },
    wilayaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    wilayaBadge: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: colors.primary + '15',
        justifyContent: 'center',
        alignItems: 'center',
    },
    wilayaBadgeText: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.primary,
    },
});

export default AuthFlowScreen;
