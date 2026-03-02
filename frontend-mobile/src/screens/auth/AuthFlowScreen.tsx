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
    Image,
    FlatList,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { authApi, userApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { API_URL } from '../../constants/config';
import * as Haptics from 'expo-haptics';
import {
    User,
    Car,
    ChevronDown,
    Search,
    X,
    ArrowRight,
    ArrowLeft,
    Smartphone,
    Info,
    Check,
    UserCircle,
    Navigation,
    UserCircle2,
    CheckCircle2
} from 'lucide-react-native';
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

    const [step, setStep] = useState<'onboarding' | 'role' | 'phone' | 'otp' | 'profile'>(() => {
        if (user && (!user.firstName || user.firstName === 'Utilisateur')) return 'profile';
        return 'onboarding';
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
    const transitionTo = (nextStep: 'onboarding' | 'role' | 'phone' | 'otp' | 'profile') => {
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

    const renderOnboardingStep = () => (
        <View style={styles.onboardingContainer}>
            <ExpoImage
                source={require('../../Image/background.png')}
                style={[StyleSheet.absoluteFill, { opacity: 0.1 }]}
                contentFit="cover"
            />

            <View style={styles.headerAction}>
                <TouchableOpacity onPress={() => transitionTo('role')}>
                    <Typography variant="bodyBold" color={colors.primary} style={{ opacity: 0.8, letterSpacing: 1.2 }}>PASSER</Typography>
                </TouchableOpacity>
            </View>

            <View style={styles.heroSection}>
                <LinearGradient
                    colors={['rgba(70, 201, 107, 0.1)', 'transparent']}
                    style={styles.heroGradient}
                />
                <View style={styles.carIllustrationContainer}>
                    <Animated.Image
                        source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA_F7YLdj7xBmt-H8UPA0XOOSgIMAHSMNi3GXxxWl83RHfSAHWwUUivUM_p5-I5iBHczAomhRMvFuJi-BwEZ_ndr84C-RIO6ZZ9o15ANHMfl6_TAZz5CCE1MyuzQUPgIbrdQzcWbISkhyHgNDIIuJul3fuqYW__lqJ7c9OV7I2KQcSlYhfvKw5tCDvYV5BW8tAjZnDrlEduAHprVfasY8mKmHxHdNwqH77PcBTjZxwLaAKKBcSozDrAR0TQBnSHTsMgt_cA5TKflYA' }}
                        style={styles.carIllustration}
                        resizeMode="contain"
                    />
                </View>
            </View>

            <View style={styles.onboardingContent}>
                <Typography variant="hero" align="center" style={{ fontSize: 36, lineHeight: 42 }}>Commandez un VTC</Typography>
                <Typography variant="body" color={colors.textSecondary} align="center" style={styles.onboardingDesc}>
                    Voyagez avec élégance et confort partout en Algérie avec nos chauffeurs partenaires.
                </Typography>

                <View style={styles.indicators}>
                    <View style={styles.indicatorActive} />
                    <View style={styles.indicatorDot} />
                    <View style={styles.indicatorDot} />
                </View>
            </View>

            <View style={styles.footerAction}>
                <TouchableOpacity
                    style={styles.primaryButton}
                    onPress={() => transitionTo('role')}
                >
                    <Typography variant="bodyBold" color="white" style={{ fontSize: 18 }}>Suivant</Typography>
                    <ArrowRight size={20} color="white" strokeWidth={2.5} />
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderRoleStep = () => (
        <View style={styles.roleContainer}>
            <View style={styles.stepHeader}>
                <TouchableOpacity onPress={() => transitionTo('onboarding')} style={styles.backBtn}>
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Typography variant="captionBold" color={colors.primary} style={{ letterSpacing: 2 }}>ROHWINBGHIT</Typography>
                <View style={{ width: 44 }} />
            </View>

            <View style={styles.roleTitleContainer}>
                <Typography variant="h2" align="center" style={{ fontSize: 32 }}>Choisissez votre rôle</Typography>
                <Typography variant="body" color={colors.textSecondary} align="center" style={{ marginTop: 8 }}>
                    Comment souhaitez-vous utiliser RohWinBghit aujourd'hui ?
                </Typography>
            </View>

            <View style={styles.roleGrid}>
                <TouchableOpacity
                    style={[styles.roleCard, selectedRole === 'passenger' && styles.roleCardActive]}
                    onPress={() => handleRoleSelect('passenger')}
                >
                    <View style={[styles.roleIconCircle, selectedRole === 'passenger' && { backgroundColor: 'rgba(70, 201, 107, 0.1)' }]}>
                        <UserCircle size={40} color={selectedRole === 'passenger' ? colors.primary : colors.textMuted} strokeWidth={1} />
                    </View>
                    <Typography variant="bodyBold" align="center" style={{ fontSize: 18 }}>Je suis Passager</Typography>
                    {selectedRole === 'passenger' && (
                        <View style={styles.selectionCheck}>
                            <Check size={14} color="white" strokeWidth={3} />
                        </View>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.roleCard, selectedRole === 'driver' && styles.roleCardActive]}
                    onPress={() => handleRoleSelect('driver')}
                >
                    <View style={[styles.roleIconCircle, selectedRole === 'driver' && { backgroundColor: 'rgba(70, 201, 107, 0.1)' }]}>
                        <Navigation size={40} color={selectedRole === 'driver' ? colors.primary : colors.textMuted} strokeWidth={1} />
                    </View>
                    <Typography variant="bodyBold" align="center" style={{ fontSize: 18 }}>Je suis Chauffeur</Typography>
                    {selectedRole === 'driver' && (
                        <View style={styles.selectionCheck}>
                            <Check size={14} color="white" strokeWidth={3} />
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            <View style={styles.footerAction}>
                <TouchableOpacity
                    style={[styles.primaryButton, !selectedRole && styles.primaryButtonDisabled]}
                    onPress={() => { if (selectedRole) transitionTo('phone'); }}
                    disabled={!selectedRole}
                >
                    <Typography variant="bodyBold" color="white" style={{ fontSize: 18 }}>Continuer</Typography>
                    <ArrowRight size={20} color="white" strokeWidth={2.5} />
                </TouchableOpacity>
                <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 16, paddingHorizontal: 40 }}>
                    Vous pourrez changer de rôle à tout moment depuis les paramètres.
                </Typography>
            </View>
        </View>
    );

    const renderPhoneStep = () => (
        <View style={styles.onboardingContainer}>
            <View style={styles.stepHeader}>
                <TouchableOpacity onPress={() => transitionTo('role')} style={styles.backBtn}>
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <View style={styles.progressLineContainer}>
                    <View style={[styles.progressLineActive, { width: '33.3%' }]} />
                    <View style={styles.progressLineBg} />
                    <View style={styles.progressLineBg} />
                </View>
                <View style={{ width: 44 }} />
            </View>

            <View style={styles.phoneTitleContainer}>
                <Typography variant="h2" style={{ fontSize: 32 }}>Quel est votre numéro ?</Typography>
                <Typography variant="body" color={colors.textSecondary} style={{ marginTop: 12, fontSize: 18, lineHeight: 26 }}>
                    Nous vous enverrons un code par SMS pour valider votre compte.
                </Typography>
            </View>

            <View style={styles.phoneInputSection}>
                <Typography variant="micro" style={{ letterSpacing: 2, color: colors.primary, fontWeight: '800', marginBottom: 8, marginLeft: 4 }}>NUMÉRO DE TÉLÉPHONE</Typography>
                <View style={styles.premiumInputWrapper}>
                    <View style={styles.flagWrapper}>
                        <ExpoImage
                            source={{ uri: 'https://flagcdn.com/w80/dz.png' }}
                            style={styles.flagIcon}
                            contentFit="cover"
                        />
                        <Typography variant="bodyBold" style={{ fontSize: 18, marginLeft: 4, color: colors.textPrimary }}>+213</Typography>
                        <View style={styles.dividerV} />
                    </View>
                    <TextInput
                        style={styles.premiumInput}
                        placeholder="5 60 12 34 56"
                        value={phone}
                        onChangeText={(v) => setPhone(v.replace(/[^0-9]/g, '').slice(0, 9))}
                        keyboardType="phone-pad"
                        maxLength={9}
                        autoFocus={Platform.OS === 'ios'}
                        placeholderTextColor="#94A3B8"
                    />
                    <Smartphone size={20} color={colors.textMuted} style={{ marginRight: 16 }} />
                </View>

                <View style={styles.infoBox}>
                    <Info size={18} color={colors.primary} style={{ marginTop: 2 }} />
                    <Typography variant="caption" color={colors.textSecondary} style={{ flex: 1, lineHeight: 18 }}>
                        Des frais de messagerie et de données peuvent s'appliquer. Vous recevrez un code à 6 chiffres.
                    </Typography>
                </View>
            </View>

            <View style={styles.footerAction}>
                <TouchableOpacity
                    style={[styles.primaryButton, phone.length !== 9 && styles.primaryButtonDisabled]}
                    onPress={handleSendOtp}
                    disabled={phone.length !== 9 || isLoading}
                >
                    <Typography variant="bodyBold" color="white" style={{ fontSize: 18 }}>{isLoading ? "Envoi..." : "Continuer"}</Typography>
                    {!isLoading && <ArrowRight size={20} color="white" strokeWidth={2.5} />}
                </TouchableOpacity>
                <Typography variant="micro" color={colors.textMuted} align="center" style={{ marginTop: 24, paddingHorizontal: 40, lineHeight: 18 }}>
                    En continuant, vous acceptez nos <Text style={{ textDecorationLine: 'underline', color: colors.textSecondary }}>Conditions d'utilisation</Text> et notre <Text style={{ textDecorationLine: 'underline', color: colors.textSecondary }}>Politique de confidentialité</Text>.
                </Typography>
            </View>
        </View>
    );

    const renderOtpStep = () => (
        <View style={styles.onboardingContainer}>
            <View style={styles.stepHeader}>
                <TouchableOpacity onPress={() => transitionTo('phone')} style={styles.backBtn}>
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <View style={styles.progressLineContainer}>
                    <View style={[styles.progressLineActive, { width: '66.6%' }]} />
                    <View style={styles.progressLineBg} />
                    <View style={styles.progressLineBg} />
                </View>
                <View style={{ width: 44 }} />
            </View>

            <View style={styles.phoneTitleContainer}>
                <Typography variant="h2" style={{ fontSize: 32 }}>Vérification</Typography>
                <Typography variant="body" color={colors.textSecondary} style={{ marginTop: 12, fontSize: 18, lineHeight: 26 }}>
                    Nous avons envoyé un code de vérification au <Typography variant="bodyBold">+213 {phone}</Typography>.
                </Typography>
            </View>

            <View style={styles.otpSection}>
                <OtpInput value={otp} onChange={setOtp} />
                <View style={{ alignItems: 'center', marginTop: 32 }}>
                    {canResend ? (
                        <TouchableOpacity onPress={() => { setOtp(''); handleSendOtp(); }}>
                            <Typography variant="bodyBold" color={colors.primary}>Renvoyer le code</Typography>
                        </TouchableOpacity>
                    ) : (
                        <Typography variant="caption" color={colors.textSecondary}>Renvoyer dans {countdown}s</Typography>
                    )}
                </View>
            </View>

            <View style={styles.footerAction}>
                <TouchableOpacity
                    style={[styles.primaryButton, otp.length !== 6 && styles.primaryButtonDisabled]}
                    onPress={handleVerifyOtp}
                    disabled={otp.length !== 6 || isLoading}
                >
                    <Typography variant="bodyBold" color="white" style={{ fontSize: 18 }}>{isLoading ? "Vérification..." : "Vérif-er"}</Typography>
                    {!isLoading && <ArrowRight size={20} color="white" strokeWidth={2.5} />}
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderProfileStep = () => (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
            <View style={styles.onboardingContainer}>
                <View style={styles.stepHeader}>
                    <TouchableOpacity onPress={() => { useAuthStore.getState().logout(); transitionTo('role'); }} style={styles.backBtn}>
                        <ArrowLeft size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                    <Typography variant="cardTitle" style={{ fontWeight: '800' }}>RohWinBghit</Typography>
                    <View style={{ width: 44 }} />
                </View>

                <View style={styles.phoneTitleContainer}>
                    <Typography variant="h2" style={{ fontSize: 32 }}>Presque arrivé !</Typography>
                    <Typography variant="body" color={colors.textSecondary} style={{ marginTop: 8, fontSize: 18 }}>
                        Dites-nous en plus sur vous pour personnaliser votre expérience.
                    </Typography>
                </View>

                <View style={styles.formSection}>
                    <View style={styles.inputGroup}>
                        <Typography variant="captionBold" style={{ marginLeft: 4, marginBottom: 8, color: colors.textSecondary }}>Prénom</Typography>
                        <TextInput
                            style={styles.premiumInputSmall}
                            placeholder="Ex: Mohamed"
                            placeholderTextColor="#94A3B8"
                            value={profile.firstName}
                            onChangeText={(v) => setProfile((p) => ({ ...p, firstName: v }))}
                        />
                    </View>
                    <View style={styles.inputGroup}>
                        <Typography variant="captionBold" style={{ marginLeft: 4, marginBottom: 8, color: colors.textSecondary }}>Nom</Typography>
                        <TextInput
                            style={styles.premiumInputSmall}
                            placeholder="Ex: Benali"
                            placeholderTextColor="#94A3B8"
                            value={profile.lastName}
                            onChangeText={(v) => setProfile((p) => ({ ...p, lastName: v }))}
                        />
                    </View>
                    <View style={styles.inputGroup}>
                        <Typography variant="captionBold" style={{ marginLeft: 4, marginBottom: 8, color: colors.textSecondary }}>Genre</Typography>
                        <View style={styles.segmentedControl}>
                            <TouchableOpacity style={[styles.segmentBtn, profile.gender === 'male' && styles.segmentBtnActive]} onPress={() => setProfile(p => ({ ...p, gender: 'male' }))}>
                                <Typography variant="bodyBold" color={profile.gender === 'male' ? colors.textPrimary : colors.textSecondary}>Homme</Typography>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.segmentBtn, profile.gender === 'female' && styles.segmentBtnActive]} onPress={() => setProfile(p => ({ ...p, gender: 'female' }))}>
                                <Typography variant="bodyBold" color={profile.gender === 'female' ? colors.textPrimary : colors.textSecondary}>Femme</Typography>
                            </TouchableOpacity>
                        </View>
                    </View>
                    <View style={styles.inputGroup}>
                        <Typography variant="captionBold" style={{ marginLeft: 4, marginBottom: 8, color: colors.textSecondary }}>Wilaya</Typography>
                        <TouchableOpacity style={styles.premiumInputSmall} activeOpacity={0.7} onPress={() => setIsWilayaPickerVisible(true)}>
                            <Text style={{ flex: 1, fontSize: 16, color: profile.wilayaCode ? colors.textPrimary : '#94A3B8', fontWeight: '500' }}>
                                {profile.wilayaCode ? `${profile.wilayaCode} - ${WILAYAS.find(w => w.code === profile.wilayaCode)?.name}` : "Sélectionnez votre Wilaya"}
                            </Text>
                            <ChevronDown size={20} color={colors.textMuted} />
                        </TouchableOpacity>
                    </View>
                    {selectedRole === 'driver' && (
                        <View style={{ marginTop: 10, gap: 12 }}>
                            <Checkbox label="J'ai ma propre voiture" value={profile.hasCar} onChange={(v) => setProfile(p => ({ ...p, hasCar: v }))} />
                            <Checkbox label="Permis de + de 2 ans" value={profile.hasLicenseTwoYears} onChange={(v) => setProfile(p => ({ ...p, hasLicenseTwoYears: v }))} />
                        </View>
                    )}
                </View>

                <WilayaPickerModal visible={isWilayaPickerVisible} onClose={() => setIsWilayaPickerVisible(false)} onSelect={(code) => setProfile(p => ({ ...p, wilayaCode: code }))} />

                <View style={styles.footerAction}>
                    <TouchableOpacity
                        style={[styles.primaryButton, (!profile.firstName || !profile.lastName) && styles.primaryButtonDisabled]}
                        onPress={handleCompleteProfile}
                        disabled={!profile.firstName || !profile.lastName || isLoading}
                    >
                        <Typography variant="bodyBold" color="white" style={{ fontSize: 18 }}>{isLoading ? "Enregistrement..." : "C'est parti"}</Typography>
                        {!isLoading && <ArrowRight size={20} color="white" strokeWidth={2.5} />}
                    </TouchableOpacity>
                </View>
            </View>
        </ScrollView>
    );

    // ─── Rendu Principal ────────────────────────────────────────────────────────
    return (
        <View style={styles.container}>
            <View style={{ flex: 1 }}>
                <Animated.View style={[{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                    {step === 'onboarding' && renderOnboardingStep()}
                    {step === 'role' && renderRoleStep()}
                    {step === 'phone' && renderPhoneStep()}
                    {step === 'otp' && renderOtpStep()}
                    {step === 'profile' && renderProfileStep()}
                </Animated.View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    onboardingContainer: { flex: 1, backgroundColor: colors.background, paddingBottom: 40 },
    zelligePattern: { ...StyleSheet.absoluteFillObject, opacity: 0.03, backgroundColor: colors.primary },
    headerAction: { paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingHorizontal: 24, alignItems: 'flex-end', zIndex: 10 },
    heroSection: { width: '100%', paddingHorizontal: 24, paddingVertical: 16, alignItems: 'center' },
    heroGradient: { ...StyleSheet.absoluteFillObject, top: 20, height: '80%', borderRadius: 32 },
    carIllustrationContainer: { width: '100%', aspectRatio: 1, backgroundColor: 'rgba(70, 201, 107, 0.02)', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(70, 201, 107, 0.05)', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
    carIllustration: { width: '90%', height: '90%' },
    onboardingContent: { paddingHorizontal: 32, marginTop: 24, alignItems: 'center' },
    onboardingDesc: { marginTop: 16, fontSize: 17, lineHeight: 26, maxWidth: 300 },
    indicators: { flexDirection: 'row', gap: 8, marginTop: 32, justifyContent: 'center' },
    indicatorActive: { width: 24, height: 6, borderRadius: 3, backgroundColor: colors.primary },
    indicatorDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(70, 201, 107, 0.2)' },
    footerAction: { paddingHorizontal: 24, marginTop: 'auto' },
    primaryButton: { backgroundColor: colors.primary, height: 64, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, ...shadows.lg, shadowColor: colors.primary, shadowOpacity: 0.3 },
    primaryButtonDisabled: { backgroundColor: '#E2E8F0', shadowOpacity: 0, elevation: 0 },
    roleContainer: { flex: 1, backgroundColor: colors.background, paddingBottom: 40 },
    stepHeader: { paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
    backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.03)', justifyContent: 'center', alignItems: 'center' },
    roleTitleContainer: { paddingHorizontal: 24, marginVertical: 20 },
    roleGrid: { flexDirection: 'row', paddingHorizontal: 24, gap: 16, marginTop: 20 },
    roleCard: { flex: 1, aspectRatio: 1, backgroundColor: 'white', borderRadius: 24, padding: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'transparent', ...shadows.md },
    roleCardActive: { borderColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.1 },
    roleIconCircle: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
    selectionCheck: { position: 'absolute', top: 12, right: 12, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
    phoneTitleContainer: { paddingHorizontal: 24, marginTop: 10 },
    progressLineContainer: { flex: 1, marginHorizontal: 30, height: 6, backgroundColor: '#F1F5F9', borderRadius: 3, flexDirection: 'row', overflow: 'hidden' },
    progressLineBg: { flex: 1 },
    progressLineActive: { position: 'absolute', top: 0, left: 0, height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
    phoneInputSection: { paddingHorizontal: 24, marginTop: 40 },
    premiumInputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderWidth: 2, borderColor: '#F1F5F9', borderRadius: 20, height: 72, ...shadows.sm },
    flagWrapper: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 8 },
    flagIcon: { width: 36, height: 24, borderRadius: 4, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden', backgroundColor: '#F8FAFC' },
    dividerV: { width: 1, height: 32, backgroundColor: '#F1F5F9', marginLeft: 8 },
    premiumInput: { flex: 1, height: '100%', fontSize: 22, fontWeight: '800', color: colors.textPrimary, paddingHorizontal: 16, letterSpacing: 2 },
    infoBox: { flexDirection: 'row', gap: 12, backgroundColor: 'rgba(70, 201, 107, 0.05)', padding: 16, borderRadius: 16, marginTop: 24, borderWidth: 1, borderColor: 'rgba(70, 201, 107, 0.1)' },
    otpSection: { paddingHorizontal: 24, marginTop: 40 },
    otpRow: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
    otpBox: { width: 50, height: 64, borderRadius: 12, backgroundColor: 'white', borderWidth: 2, borderColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center', ...shadows.sm },
    otpBoxActive: { borderColor: colors.primary },
    otpBoxFilled: { backgroundColor: 'white' },
    otpDigit: { fontSize: 24, fontWeight: '800', color: colors.textPrimary },
    otpHiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
    otpCursor: { width: 2, height: 24, backgroundColor: colors.primary, position: 'absolute' },
    formSection: { paddingHorizontal: 24, marginTop: 32, gap: 20 },
    inputGroup: { gap: 4 },
    premiumInputSmall: { backgroundColor: 'white', height: 64, borderRadius: 16, paddingHorizontal: 20, fontSize: 16, fontWeight: '600', color: colors.textPrimary, flexDirection: 'row', alignItems: 'center', ...shadows.sm },
    segmentedControl: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.05)', padding: 6, borderRadius: 16, height: 64 },
    segmentBtn: { flex: 1, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    segmentBtnActive: { backgroundColor: 'white', ...shadows.sm },
    checkboxContainer: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'white', padding: 16, borderRadius: 16, ...shadows.sm },
    checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#CBD5E1', justifyContent: 'center', alignItems: 'center' },
    checkboxChecked: { borderColor: colors.primary, backgroundColor: colors.primary },
    checkboxInner: { width: 10, height: 10, borderRadius: 2, backgroundColor: 'white' },
    checkboxLabel: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, flex: 1 },
    searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F5F9', paddingHorizontal: 15, borderRadius: 12, height: 50 },
    searchInput: { flex: 1, marginLeft: 10, fontSize: 16, color: colors.textPrimary },
    wilayaItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    wilayaBadge: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
    wilayaBadgeText: { fontWeight: '800', color: colors.primary, fontSize: 14 },
    // Gender Styles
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
});

export default AuthFlowScreen;
