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
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { authApi, userApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import * as Haptics from 'expo-haptics';
import { User, Car } from 'lucide-react-native';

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
    const [otp, setOtp] = useState('123456'); // Pre-filled for development
    const [isLoading, setIsLoading] = useState(false);
    const [isNewUser, setIsNewUser] = useState(false);
    const [countdown, setCountdown] = useState(60);
    const [canResend, setCanResend] = useState(false);

    // Profile Form
    const [profile, setProfile] = useState({
        firstName: '',
        lastName: '',
        gender: '',
        dateOfBirth: '',
        wilayaCode: '',
        city: '',
        hasCar: false,
        hasLicenseTwoYears: false
    });

    // Animations
    const fadeAnim = useRef(new Animated.Value(1)).current;
    const slideAnim = useRef(new Animated.Value(0)).current;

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
        if (cleaned.length < 8) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Numéro invalide', 'Entrez un numéro valide (ex: 770123456 sans 0)');
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsLoading(true);

        try {
            await authApi.sendOtp(cleaned);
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
        if (otp.length !== 6) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsLoading(true);

        try {
            const response = await authApi.verifyOtp(phone.replace(/[\s-]/g, ''), otp);
            const { user, accessToken, refreshToken } = response.data.data;

            // Keep the selectedRole (what they clicked on screen 1) intact.
            // Do NOT overwrite selectedRole with user.role because new users are always 'passenger' by default in DB.

            login(user, accessToken, refreshToken);

            // Check if user needs to complete profile
            if (!user.firstName || user.firstName === 'Utilisateur') {
                setIsNewUser(true);
                transitionTo('profile');
            } else {
                // If they are not a new user, update their local selection state to reflect their ACTUALL TRUE ROLE from the database
                // BEFORE routing to the main app, to prevent a driver logging into passenger space if they chose passenger at step 1.
                setSelectedRole(user.role);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }

        } catch (error: any) {
            console.error('Verify OTP Error:', error);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Erreur', error.response?.data?.message || 'Code incorrect', error.message ? [{ text: error.message }] : undefined);
            setOtp('123456'); // Reset to the default for easy test
        } finally {
            setIsLoading(false);
        }
    };

    // Auto-submit OTP
    useEffect(() => {
        if (otp.length === 6 && step === 'otp' && !isLoading) {
            handleVerifyOtp();
        }
    }, [otp]);

    // ── 4. Compléter le Profil ────────────────────────────
    const handleCompleteProfile = async () => {
        if (!profile.firstName.trim() || !profile.lastName.trim()) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Champs requis', 'Veuillez renseigner votre nom et prénom');
            return;
        }

        // Validation simple pour Chauffeur
        if (selectedRole === 'driver') {
            if (!profile.wilayaCode.trim() || !profile.city.trim()) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                Alert.alert('Champs chauffeurs requis', 'Veuillez renseigner votre wilaya et ville');
                return;
            }
        }

        setIsLoading(true);
        try {
            const { data } = await userApi.updateProfile({
                firstName: profile.firstName.trim(),
                lastName: profile.lastName.trim(),
                gender: profile.gender || undefined,
                dateOfBirth: profile.dateOfBirth || undefined,
                role: selectedRole || 'passenger',
                wilayaCode: profile.wilayaCode.trim() || undefined,
                city: profile.city.trim() || undefined,
                hasCar: profile.hasCar,
                hasLicenseTwoYears: profile.hasLicenseTwoYears,
            });

            updateUser(data.data.user);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            // AppNavigator will handle routing since user state is updated
        } catch (error: any) {
            Alert.alert('Erreur', 'Erreur lors de la mise à jour du profil');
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
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    maxLength={10}
                    autoFocus={Platform.OS === 'ios'}
                    placeholderTextColor="#94A3B8"
                />
            </View>

            <Button
                title="Continuer"
                onPress={handleSendOtp}
                loading={isLoading}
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

                {selectedRole === 'driver' && (
                    <View style={{ marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
                        <Typography variant="h3" style={{ marginBottom: 15, color: colors.primary }}>
                            Informations Chauffeur
                        </Typography>

                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            <TextInput
                                style={[styles.inputField, { flex: 0.4 }]}
                                placeholder="Code Wilaya (ex: 16)"
                                placeholderTextColor="#94A3B8"
                                value={profile.wilayaCode}
                                onChangeText={(v) => setProfile(p => ({ ...p, wilayaCode: v.replace(/\D/g, '').slice(0, 2) }))}
                                keyboardType="number-pad"
                            />
                            <TextInput
                                style={[styles.inputField, { flex: 0.6 }]}
                                placeholder="Ville"
                                placeholderTextColor="#94A3B8"
                                value={profile.city}
                                onChangeText={(v) => setProfile(p => ({ ...p, city: v }))}
                            />
                        </View>

                        <Typography variant="body" style={{ marginTop: 15, marginBottom: 8, color: colors.textSecondary }}>
                            Avez-vous une voiture ?
                        </Typography>
                        <YesNoPicker
                            value={profile.hasCar}
                            onChange={(v) => setProfile(p => ({ ...p, hasCar: v }))}
                        />

                        <Typography variant="body" style={{ marginTop: 15, marginBottom: 8, color: colors.textSecondary }}>
                            Permis depuis + de 2 ans ?
                        </Typography>
                        <YesNoPicker
                            value={profile.hasLicenseTwoYears}
                            onChange={(v) => setProfile(p => ({ ...p, hasLicenseTwoYears: v }))}
                        />
                    </View>
                )}

                <Button
                    title={selectedRole === 'driver' ? "Configurer profil Chauffeur" : "Commencer l'aventure"}
                    onPress={handleCompleteProfile}
                    loading={isLoading}
                    style={{ marginTop: 30 }}
                />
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
});

export default AuthFlowScreen;
