import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, StatusBar } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CheckCircle2, AlertCircle, Camera as CameraIcon, ChevronLeft } from 'lucide-react-native';
import Svg, { Defs, Rect, Mask, Ellipse } from 'react-native-svg';
import { Typography, Button, Card } from '../../components/index';
import { spacing, shadows } from '../../constants/theme';
import { useVerification } from '../../hooks/useVerification';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const { width, height } = Dimensions.get('window');
const OVAL_WIDTH = 280;
const OVAL_HEIGHT = 380;
const OVAL_X = width / 2;
const OVAL_Y = height * 0.42; // slightly above center

type NavProp = NativeStackNavigationProp<any>;

export const FaceCaptureScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();
    const cameraRef = useRef<CameraView>(null);
    const { detectFace, submitSelfie, isLoading } = useVerification();

    const [currentStep, setCurrentStep] = useState(0);
    const totalSteps = 10;

    const [ovalState, setOvalState] = useState<'pending' | 'error' | 'success'>('pending');
    const [errorMessage, setErrorMessage] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [showManualButton, setShowManualButton] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setShowManualButton(true);
        }, 15000);
        return () => clearTimeout(timer);
    }, []);

    const progressWidth = useSharedValue(0);

    useEffect(() => {
        progressWidth.value = withTiming((currentStep / totalSteps) * 100, { duration: 500 });
    }, [currentStep]);

    useEffect(() => {
        let interval: NodeJS.Timeout;

        const checkLiveFrame = async () => {
            if (!cameraRef.current || isProcessing || currentStep >= totalSteps) return;

            try {
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.3,
                    skipProcessing: false,
                    base64: false
                });

                if (photo) {
                    const result = await detectFace(photo.uri);

                    if (!result?.faceDetected) {
                         setOvalState('error');
                         setErrorMessage('Gardez le visage dans le cadre');
                     } else if (!result.isCentered) {
                         setOvalState('error');
                         setErrorMessage('Centrez votre visage');
                     } else if (!result.isCloseEnough) {
                         setOvalState('error');
                         setErrorMessage('Approchez-vous un peu');
                     } else {
                         setOvalState('success');
                         setErrorMessage('Parfait, ne bougez plus');
                         if (currentStep % 3 === 0) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

                        if (currentStep < totalSteps) {
                            setCurrentStep(prev => prev + 1);
                        } else if (currentStep === totalSteps) {
                            handleFinalCapture();
                        }
                    }
                }
            } catch (e) {
            }
        };

        if (permission?.granted && !isProcessing && currentStep < totalSteps) {
            interval = setInterval(checkLiveFrame, 1200);
        }

        return () => clearInterval(interval);
    }, [permission, isProcessing, currentStep]);

    const handleFinalCapture = async () => {
        if (!cameraRef.current || isProcessing) return;
        setIsProcessing(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        try {
            const finalPhoto = await cameraRef.current.takePictureAsync({ quality: 0.8 });
            if (finalPhoto) {
                await submitSelfie(finalPhoto.uri);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                navigation.navigate('VerificationPending');
            }
        } catch (e: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            navigation.navigate('VerificationRejected', {
                reason: e.response?.data?.message || 'Verification a échoué'
            });
        } finally {
            setIsProcessing(false);
        }
    };

    const animatedProgressStyle = useAnimatedStyle(() => ({
        width: `${progressWidth.value}%`
    }));

    if (!permission) return <View style={[styles.container, { backgroundColor: C.background }]} />;

    if (!permission.granted) {
        return (
            <View style={[styles.permissionContainer, { backgroundColor: C.background }]}>
                <View style={[styles.iconBox, { backgroundColor: C.primary + '15' }]}>
                    <CameraIcon size={40} color={C.primary} />
                </View>
                <Typography variant="h3" style={{ color: C.textPrimary, marginBottom: spacing.md, textAlign: 'center' }}>
                    Permission caméra requise
                </Typography>
                <Button label="Autoriser l'accès" onPress={requestPermission} size="lg" />
            </View>
        );
    }

    const getOvalColor = () => {
        switch (ovalState) {
            case 'error': return C.danger;
            case 'success': return C.success;
            default: return '#FFFFFF';
        }
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            
            <View style={styles.cameraContainer}>
                <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFillObject}
                    facing="front"
                />

                <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
                    <Defs>
                        <Mask id="mask" x="0" y="0" height="100%" width="100%">
                            <Rect height="100%" width="100%" fill="#fff" />
                            <Ellipse cx={OVAL_X} cy={OVAL_Y} rx={OVAL_WIDTH / 2} ry={OVAL_HEIGHT / 2} fill="black" />
                        </Mask>
                    </Defs>
                    <Rect height="100%" width="100%" fill="rgba(0,0,0,0.7)" mask="url(#mask)" />
                    <Ellipse
                        cx={OVAL_X} cy={OVAL_Y}
                        rx={OVAL_WIDTH / 2} ry={OVAL_HEIGHT / 2}
                        stroke={getOvalColor()}
                        strokeWidth="4"
                        fill="transparent"
                    />
                </Svg>

                <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                        <ChevronLeft color="#FFF" size={28} />
                    </TouchableOpacity>
                    <Typography variant="h4" style={{ color: '#FFF' }}>Selfie de vérification</Typography>
                    <View style={{ width: 44 }} />
                </View>

                <View style={styles.statusSection}>
                    <Card style={[styles.statusCard, ovalState === 'error' && { borderColor: C.danger, borderWidth: 1 }]}>
                        <View style={styles.statusHeader}>
                            {ovalState === 'error' ? (
                                <AlertCircle color={C.danger} size={20} />
                            ) : (
                                <CheckCircle2 color={C.success} size={20} />
                            )}
                            <Typography variant="bodyBold" style={{ marginLeft: 8, color: ovalState === 'error' ? C.danger : C.textPrimary }}>
                                {errorMessage || "Placez votre visage dans le cadre"}
                            </Typography>
                        </View>

                        <View style={[styles.progressTrack, { backgroundColor: C.border }]}>
                            <Animated.View style={[styles.progressFill, { backgroundColor: C.success }, animatedProgressStyle]} />
                        </View>
                        <Typography variant="micro" style={{ color: C.textSecondary, textAlign: 'center' }}>
                            Progression : {Math.round((currentStep / totalSteps) * 100)}%
                        </Typography>
                    </Card>
                </View>

                <View style={[styles.instructionCard, { paddingBottom: insets.bottom + 20 }]}>
                    <View style={styles.instructionsContainer}>
                        <InstructionRow 
                            icon={<CheckCircle2 color={C.success} size={18} />}
                            text="Centrez votre visage dans l'ovale."
                        />
                        <InstructionRow 
                            icon={<CheckCircle2 color={currentStep > 3 ? C.success : C.textMuted} size={18} />}
                            text="Regardez fixement la caméra."
                        />
                        <InstructionRow 
                            icon={<CheckCircle2 color={currentStep === totalSteps ? C.success : C.textMuted} size={18} />}
                            text="Restez immobile (étape {currentStep}/{totalSteps})."
                        />
                    </View>

                    {showManualButton && !isProcessing && (
                        <Button
                            label="Prendre la photo manuellement"
                            variant="primary"
                            onPress={handleFinalCapture}
                            style={{ marginTop: 20 }}
                        />
                    )}
                </View>
            </View>
        </View>
    );
};

const InstructionRow = ({ icon, text }: { icon: any, text: string }) => {
    const { colors: C } = useTheme();
    return (
        <View style={styles.instructionRow}>
            <View style={styles.instructionIcon}>{icon}</View>
            <Typography variant="body" style={{ color: C.textPrimary, flex: 1 }}>{text}</Typography>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    cameraContainer: { flex: 1, position: 'relative' },
    permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
    iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },

    header: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
    },
    iconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },

    statusSection: {
        position: 'absolute', top: 120, left: spacing.xl, right: spacing.xl,
        alignItems: 'center',
    },
    statusCard: {
        width: '100%', padding: spacing.lg, borderRadius: 20, ...shadows.md,
    },
    statusHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
    progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 8 },
    progressFill: { height: '100%', borderRadius: 3 },

    instructionCard: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: '#FFFFFF', borderTopLeftRadius: 30, borderTopRightRadius: 30,
        padding: spacing.xl, ...shadows.lg,
    },
    instructionsContainer: { gap: 12 },
    instructionRow: { flexDirection: 'row', alignItems: 'center' },
    instructionIcon: { marginRight: 12 },
});
