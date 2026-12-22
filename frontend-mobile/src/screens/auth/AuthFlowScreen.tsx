import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, StatusBar, BackHandler, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Animated, Easing } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

// Theme & Types
import { spacing, radius, shadows, animation as animations } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography } from '../../components/index';
import { useHaptics } from '../../hooks/useHaptics';
import { Step, Role, ProfileData } from './steps/types';

// API & Store
import { authApi, userApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

// Step Components
import OnboardingStep from './steps/OnboardingStep';
import RoleStep from './steps/RoleStep';
import PhoneStep from './steps/PhoneStep';
import OtpStep from './steps/OtpStep';
import ProfileStep from './steps/ProfileStep';

const AuthFlowScreen: React.FC = () => {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const login = useAuthStore((s) => s.login);
    const updateUser = useAuthStore((s) => s.updateUser);
    const user = useAuthStore((s) => s.user);

    // ============================================
    // ÉTAT GLOBAL
    // ============================================
    const [step, setStep] = useState<Step>(() => {
        if (user && (!user.firstName || user.firstName === 'Utilisateur')) return 'profile';
        return 'onboarding';
    });

    const [selectedRole, setSelectedRole] = useState<Role>(null);
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [registrationToken, setRegistrationToken] = useState<string | null>(null);
    const [finalAuthData, setFinalAuthData] = useState<{ user: any, accessToken: string, refreshToken: string } | null>(null);

    const [profile, setProfile] = useState<ProfileData>({
        firstName: '',
        lastName: '',
        gender: '',
        wilayaCode: '',
        hasCar: false,
        hasLicenseTwoYears: false,
    });

    // ============================================
    // ANIMATIONS DE TRANSITION
    // ============================================
    const contentOpacity = useRef(new Animated.Value(1)).current;
    const contentTranslateY = useRef(new Animated.Value(0)).current;
    const progress = useRef(new Animated.Value(0)).current;

    const transitionTo = useCallback((nextStep: Step) => {
        Animated.parallel([
            Animated.timing(contentOpacity, {
                toValue: 0,
                duration: 150,
                easing: Easing.in(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(contentTranslateY, {
                toValue: -30,
                duration: 150,
                easing: Easing.in(Easing.cubic),
                useNativeDriver: true,
            }),
        ]).start(() => {
            setStep(nextStep);
            contentTranslateY.setValue(30);
            Animated.parallel([
                Animated.timing(contentOpacity, {
                    toValue: 1,
                    duration: 250,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }),
                Animated.timing(contentTranslateY, {
                    toValue: 0,
                    duration: 250,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }),
            ]).start();
        });
    }, []);

    // Handle Android Back Button
    useEffect(() => {
        const backAction = () => {
            if (step === 'phone') { transitionTo('role'); return true; }
            if (step === 'otp') { transitionTo('phone'); return true; }
            if (step === 'profile') return true;
            return false;
        };
        const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
        return () => backHandler.remove();
    }, [step, transitionTo]);


    // ============================================
    // HANDLERS LOGIQUE (API)
    // ============================================
    const handleOnboardingNext = useCallback(() => { transitionTo('role'); }, [transitionTo]);

    const handleRoleSelect = useCallback((role: Role) => {
        setSelectedRole(role);
        setTimeout(() => { transitionTo('phone'); }, 400);
    }, [transitionTo]);

    const handlePhoneNext = async () => {
        const cleaned = phone.replace(/[\s-]/g, '');
        if (cleaned.length !== 9) throw new Error('Numéro invalide');
        setIsLoading(true);
        try {
            await authApi.sendOtp(cleaned, selectedRole || 'passenger');
            transitionTo('otp');
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendOtp = async () => {
        const cleaned = phone.replace(/[\s-]/g, '');
        setIsLoading(true);
        try { await authApi.sendOtp(cleaned, selectedRole || 'passenger'); }
        finally { setIsLoading(false); }
    };

    const handleOtpNext = async () => {
        setIsLoading(true);
        const cleanedPhone = phone.replace(/[\s-]/g, '');
        try {
            const response = await authApi.verifyOtp(cleanedPhone, otp);
            const data = response.data.data;

            if (data.needsRegistration) {
                setRegistrationToken(data.registrationToken || null);
                transitionTo('profile');
                return;
            }

            const { user: dbUser, accessToken, refreshToken } = data;
            if (selectedRole && dbUser && dbUser.role !== selectedRole && dbUser.firstName !== 'Utilisateur') {
                Alert.alert('Accès refusé', `Ce numéro appartient à un compte ${dbUser.role === 'driver' ? 'Chauffeur' : 'Passager'}.`);
                return;
            }
            
            // Login immediately. New accounts will have firstName='Utilisateur', which AppNavigator catches, forcing AuthStack Profile Step.
            await login(dbUser, accessToken, refreshToken);
        } catch (e: any) {
            Alert.alert('Erreur', e.response?.data?.message || e.message || 'OTP Invalide');
        } finally {
            setIsLoading(false);
        }
    };

    const handleProfileNext = async () => {
        setIsLoading(true);
        try {
            if (registrationToken) {
                // Complete Registration for a perfectly new user
                const response = await authApi.completeRegistration({
                    registrationToken,
                    firstName: profile.firstName.trim() || 'Utilisateur',
                    lastName: profile.lastName.trim() || '',
                    gender: profile.gender || undefined,
                    role: selectedRole || 'passenger',
                    wilayaCode: profile.wilayaCode.trim() || undefined,
                    hasCar: profile.hasCar,
                    hasLicenseTwoYears: profile.hasLicenseTwoYears,
                });
                
                const { user: dbUser, accessToken, refreshToken } = response.data.data;
                await login(dbUser, accessToken, refreshToken);
            } else {
                // Profile Update for heavily an existing user
                // The role has its own endpoint and comes back in a new access token
                const session = useAuthStore.getState();
                if (selectedRole === 'driver' && session.user?.role === 'passenger' && session.refreshToken) {
                    const res = await userApi.becomeDriver();
                    await session.setTokens(res.data.data.accessToken, session.refreshToken);
                }

                const { data } = await userApi.updateProfile({
                    firstName: profile.firstName.trim(),
                    lastName: profile.lastName.trim(),
                    gender: profile.gender || undefined,
                    wilayaCode: profile.wilayaCode.trim() || undefined,
                    hasCar: profile.hasCar,
                    hasLicenseTwoYears: profile.hasLicenseTwoYears,
                });
                updateUser(data.data.user);
            }
        } catch (e: any) {
            Alert.alert('Erreur', e.message || 'Une erreur est survenue');
        } finally {
            setIsLoading(false);
        }
    };

    // ============================================
    // RENDU CONDITIONNEL DES ÉTAPES
    // ============================================
    const renderStep = (): React.ReactNode => {
        switch (step) {
            case 'onboarding': return <OnboardingStep onNext={handleOnboardingNext} />;
            case 'role': return <RoleStep selectedRole={selectedRole} onSelectRole={handleRoleSelect} />;
            case 'phone': return <PhoneStep phone={phone} setPhone={setPhone} selectedRole={selectedRole} onNext={handlePhoneNext} isLoading={isLoading} />;
            case 'otp': return <OtpStep phone={phone} otp={otp} setOtp={setOtp} onNext={handleOtpNext} onResend={handleResendOtp} isLoading={isLoading} />;
            case 'profile': return <ProfileStep profile={profile} setProfile={setProfile} selectedRole={selectedRole} phone={phone} onNext={handleProfileNext} isLoading={isLoading} />;
            default: return null;
        }
    };

    const animatedContentStyle = {
        opacity: contentOpacity,
        transform: [{ translateY: contentTranslateY }],
        flex: 1,
    };

    const getProgressPercentage = (currentStep: Step): number => {
        const steps: Step[] = ['onboarding', 'role', 'phone', 'otp', 'profile'];
        const currentIndex = steps.indexOf(currentStep);
        if (currentIndex <= 0) return 0;
        if (currentIndex >= steps.length - 1) return 100;
        return (currentIndex / (steps.length - 1)) * 100;
    };

    useEffect(() => {
        const steps: Step[] = ['onboarding', 'role', 'phone', 'otp', 'profile'];
        const currentIndex = steps.indexOf(step);
        const totalSteps = steps.length - 1;
        const targetValue = currentIndex > 0 ? (currentIndex - 1) / (totalSteps - 1) : 0;
        Animated.timing(progress, {
            toValue: targetValue,
            duration: 300,
            useNativeDriver: false, // width ne supporte pas nativeDriver
        }).start();
    }, [step]);

    const progressStyle = {
        width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: ['0%', '100%'],
        }),
    };

    const stepIndex = ['onboarding', 'role', 'phone', 'otp', 'profile'].indexOf(step);

    const handleBack = useCallback(() => {
        if (step === 'phone') transitionTo('role');
        else if (step === 'otp') transitionTo('phone');
    }, [step, transitionTo]);

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: '#0a0a0a' }]}>
            <StatusBar barStyle="light-content" backgroundColor="#0a0a0a" translucent={false} />

            {step !== 'onboarding' && (
                <View style={[styles.header, { borderBottomColor: '#222222' }]}>
                    <View style={styles.topRow}>
                        {stepIndex > 1 && ( // Show back button from 'phone' step onwards (phone step is index 2, role is 1)
                            <TouchableOpacity
                                onPress={handleBack}
                                style={[styles.backButton, { backgroundColor: colors.surface, ...shadows.sm }]}
                            >
                                <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
                            </TouchableOpacity>
                        )}
                        <View style={styles.progressWrapper}>
                            <View style={styles.stepTextRow}>
                                <View style={[styles.stepDot, { backgroundColor: colors.primary }]} />
                                <Typography variant="microBold" style={[styles.stepText, { color: colors.primary }]}>
                                    ÉTAPE {stepIndex} SUR 4
                                </Typography>
                            </View>
                            <View style={[styles.progressBarBg, { backgroundColor: colors.primaryLight }]}>
                                <Animated.View style={[styles.progressBarFill, progressStyle, { backgroundColor: colors.primary }]} />
                                {/* shimmer */}
                                <Animated.View style={[StyleSheet.absoluteFill, styles.shimmerOverlay, progressStyle]} />
                            </View>
                        </View>
                    </View>
                </View>
            )}

            <Animated.View style={animatedContentStyle}>
                {renderStep()}
            </Animated.View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingTop: spacing.huge, paddingHorizontal: spacing.xxl, paddingBottom: spacing.lg, borderBottomWidth: 1 },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    backButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    progressWrapper: { flex: 1, gap: 8 },
    progressBarBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4 },
    stepTextRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    stepDot: { width: 6, height: 6, borderRadius: 3 },
    stepText: { fontSize: 11, letterSpacing: 1.5, fontWeight: '800' },
    shimmerOverlay: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        width: '100%',
        height: '100%',
    },
});

export default AuthFlowScreen;
