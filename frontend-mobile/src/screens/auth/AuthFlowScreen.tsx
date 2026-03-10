import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, StatusBar, SafeAreaView, BackHandler, Alert } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    Easing,
    runOnJS,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';

// Theme & Types
import { colors, animation as animations } from '../../constants/theme';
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
import { navigationRef } from '../../App';

const AuthFlowScreen: React.FC = () => {
    const navigation = useNavigation<any>();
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
    }, [step]);

    // ============================================
    // ANIMATIONS DE TRANSITION
    // ============================================
    const contentOpacity = useSharedValue(1);
    const contentTranslateY = useSharedValue(0);

    const transitionTo = useCallback((nextStep: Step) => {
        contentOpacity.value = withTiming(0, {
            duration: 150,
            easing: Easing.in(Easing.cubic),
        });
        contentTranslateY.value = withTiming(-30, {
            duration: 150,
            easing: Easing.in(Easing.cubic),
        }, (finished) => {
            if (finished) {
                runOnJS(setStep)(nextStep);
                contentTranslateY.value = 30;
                contentOpacity.value = withTiming(1, {
                    duration: 250,
                    easing: Easing.out(Easing.cubic),
                });
                contentTranslateY.value = withTiming(0, {
                    duration: 250,
                    easing: Easing.out(Easing.cubic),
                });
            }
        });
    }, []);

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
                setRegistrationToken(data.registrationToken);
                transitionTo('profile');
            } else {
                const { user: dbUser, accessToken, refreshToken } = data;
                if (selectedRole && dbUser.role !== selectedRole) {
                    Alert.alert('Accès refusé', `Ce numéro appartient à un compte ${dbUser.role === 'driver' ? 'Chauffeur' : 'Passager'}.`);
                    return;
                }
                login(dbUser, accessToken, refreshToken);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleProfileNext = async () => {
        setIsLoading(true);
        try {
            if (registrationToken) {
                const { data } = await authApi.completeRegistration({
                    registrationToken,
                    firstName: profile.firstName.trim(),
                    lastName: profile.lastName.trim(),
                    gender: profile.gender || undefined,
                    wilayaCode: profile.wilayaCode.trim() || undefined,
                    hasCar: profile.hasCar,
                    hasLicenseTwoYears: profile.hasLicenseTwoYears,
                });
                const { user: newUser, accessToken, refreshToken } = data.data;
                login(newUser, accessToken, refreshToken);
            } else {
                const { data } = await userApi.updateProfile({
                    firstName: profile.firstName.trim(),
                    lastName: profile.lastName.trim(),
                    gender: profile.gender || undefined,
                    role: selectedRole || 'passenger',
                    wilayaCode: profile.wilayaCode.trim() || undefined,
                    hasCar: profile.hasCar,
                    hasLicenseTwoYears: profile.hasLicenseTwoYears,
                });
                updateUser(data.data.user);
            }

            setTimeout(() => {
                if (navigationRef.isReady()) {
                    navigationRef.navigate('Verification' as any, { screen: 'VerificationIntro' });
                }
            }, 300);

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

    const animatedContentStyle = useAnimatedStyle(() => ({
        opacity: contentOpacity.value,
        transform: [{ translateY: contentTranslateY.value }],
        flex: 1,
    }));

    const getProgressPercentage = (currentStep: Step): number => {
        const steps: Step[] = ['onboarding', 'role', 'phone', 'otp', 'profile'];
        const currentIndex = steps.indexOf(currentStep);
        if (currentIndex <= 0) return 0;
        if (currentIndex >= steps.length - 1) return 100;
        return (currentIndex / (steps.length - 1)) * 100;
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} translucent={false} />

            {step !== 'onboarding' && (
                <View style={styles.progressContainer}>
                    <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${getProgressPercentage(step)}%` }]} />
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
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    progressContainer: {
        paddingHorizontal: 24,
        paddingTop: 16,
        paddingBottom: 8,
    },
    progressTrack: {
        height: 4,
        backgroundColor: colors.primaryLighter,
        borderRadius: 2,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: colors.primary,
        borderRadius: 2,
    },
});

export default AuthFlowScreen;
