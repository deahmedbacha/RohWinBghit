import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, Dimensions } from 'react-native';
import { Camera, CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CheckCircle2, AlertCircle, Camera as CameraIcon } from 'lucide-react-native';
import Svg, { Defs, Rect, Mask, Ellipse } from 'react-native-svg';
import { Button } from '../../components/common/Button';
import { useVerification } from '../../hooks/useVerification';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');
const OVAL_WIDTH = 280;
const OVAL_HEIGHT = 380;
const OVAL_X = width / 2;
const OVAL_Y = height * 0.45; // slightly above center

type NavProp = NativeStackNavigationProp<any>;

export const FaceCaptureScreen = () => {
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
        }, 15000); // Show manual button after 15s
        return () => clearTimeout(timer);
    }, []);

    // Animation values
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
                    quality: 0.3, // 0.3 speed/quality balance
                    skipProcessing: false, // Must be false to ensure valid JPEG
                    base64: false
                });

                if (photo) {
                    const result = await detectFace(photo.uri);

                    if (!result?.faceDetected) {
                         setOvalState('error');
                         setErrorMessage('Veuillez garder le visage dans le cadre');
                     } else if (!result.isCentered) {
                         setOvalState('error');
                         setErrorMessage('Veuillez centrer votre visage');
                     } else if (!result.isCloseEnough) {
                         setOvalState('error');
                         setErrorMessage('Veuillez vous approcher');
                     } else {
                         setOvalState('success');
                         setErrorMessage('Ne bougez plus');

                        // Auto advance
                        if (currentStep < totalSteps) {
                            setCurrentStep(prev => prev + 1);
                        } else if (currentStep === totalSteps) {
                            handleFinalCapture();
                        }
                    }
                }
            } catch (e) {
                // silent fail for live tracking loop
            }
        };

        if (permission?.granted && !isProcessing && currentStep < totalSteps) {
            interval = setInterval(checkLiveFrame, 1500); // Check every 1.5s
        }

        return () => clearInterval(interval);
    }, [permission, isProcessing, currentStep]);

    const handleFinalCapture = async () => {
        if (!cameraRef.current || isProcessing) return;
        setIsProcessing(true);

        try {
            const finalPhoto = await cameraRef.current.takePictureAsync({ quality: 0.8 });
            if (finalPhoto) {
                await submitSelfie(finalPhoto.uri);
                navigation.navigate('VerificationPending');
            }
        } catch (e: any) {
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

    if (!permission) return <View style={styles.container} />;

    if (!permission.granted) {
        return (
            <View style={styles.permissionContainer}>
                <Text style={styles.permissionText}>Nous avons besoin d'accéder à votre caméra</Text>
                <Button title="Autoriser" onPress={requestPermission} />
            </View>
        );
    }

    const getOvalColor = () => {
        switch (ovalState) {
            case 'error': return '#EF4444'; // Red
            case 'success': return '#10B981'; // Emerald
            default: return '#FFFFFF';
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Header overlays camera */}
            <View style={styles.cameraContainer}>
                <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFillObject}
                    facing="front"
                />

                {/* SVG Cutout Mask */}
                <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
                    <Defs>
                        <Mask id="mask" x="0" y="0" height="100%" width="100%">
                            <Rect height="100%" width="100%" fill="#fff" />
                            <Ellipse cx={OVAL_X} cy={OVAL_Y} rx={OVAL_WIDTH / 2} ry={OVAL_HEIGHT / 2} fill="black" />
                        </Mask>
                    </Defs>
                    <Rect height="100%" width="100%" fill="rgba(0,0,0,0.7)" mask="url(#mask)" />
                    {/* Border Oval */}
                    <Ellipse
                        cx={OVAL_X} cy={OVAL_Y}
                        rx={OVAL_WIDTH / 2} ry={OVAL_HEIGHT / 2}
                        stroke={getOvalColor()}
                        strokeWidth="4"
                        fill="transparent"
                    />
                    {/* Crosshair hints for eyes */}
                    <Ellipse cx={OVAL_X - 45} cy={OVAL_Y - 20} rx={4} ry={4} fill="rgba(255,255,255,0.3)" />
                    <Ellipse cx={OVAL_X + 45} cy={OVAL_Y - 20} rx={4} ry={4} fill="rgba(255,255,255,0.3)" />
                </Svg>

                {/* Top Status Card */}
                <View style={styles.topStatusContainer}>
                    <View style={[styles.statusCard, ovalState === 'error' && styles.statusCardError]}>
                        <View style={styles.statusCardHeader}>
                            {ovalState === 'error' ? (
                                <AlertCircle color="#EF4444" size={20} />
                            ) : (
                                <CheckCircle2 color="#10B981" size={20} />
                            )}
                            <Text style={[styles.statusCardText, ovalState === 'error' && styles.statusCardTextError]}>
                                {errorMessage || "Veuillez placer votre visage dans le cadre"}
                            </Text>
                        </View>

                        {/* Progress Bar */}
                        <View style={styles.progressTrack}>
                            <Animated.View style={[styles.progressFill, animatedProgressStyle]} />
                        </View>
                         <Text style={styles.progressLabel}>Étape {currentStep} sur {totalSteps} — {Math.round((currentStep / totalSteps) * 100)}% complété</Text>
                    </View>
                </View>

                {/* Bottom Instruction Card */}
                <View style={styles.bottomCard}>
                    {ovalState === 'error' ? (
                        <>
                             <View style={styles.errorInstructionRow}>
                                 <CameraIcon color="#64748B" size={24} />
                                 <Text style={styles.errorInstructionText}>Assurez-vous d'un bon éclairage et que votre visage est entièrement visible dans l'ovale.</Text>
                             </View>
                             <Button
                                 title="Réessayer ↻"
                                 onPress={() => {
                                     setOvalState('pending');
                                     setErrorMessage('Veuillez placer votre visage dans le cadre');
                                     setCurrentStep(0);
                                 }}
                                variant="outline"
                                loading={isProcessing}
                                style={{ borderColor: '#EF4444' }}
                                textStyle={{ color: '#EF4444' }}
                            />
                        </>
                    ) : (
                        <>
                             <View style={styles.instructionRow}>
                                 <CheckCircle2 color="#10B981" size={20} />
                                 <Text style={styles.instructionText}>1. Centrez votre visage dans l'ovale ci-dessus.</Text>
                             </View>
                             <View style={styles.instructionRow}>
                                 <CheckCircle2 color={currentStep > 2 ? "#10B981" : "#94A3B8"} size={20} />
                                 <Text style={styles.instructionText}>2. Regardez fixement la caméra.</Text>
                             </View>
                             <View style={styles.instructionRow}>
                                 <CheckCircle2 color={currentStep === totalSteps ? "#10B981" : "#94A3B8"} size={20} />
                                 <Text style={styles.instructionText}>3. Restez immobile jusqu'à la fin ({currentStep}/{totalSteps}).</Text>
                             </View>
                            {isProcessing && (
                                <Text style={styles.processingText}>Traitement de l'image en cours...</Text>
                            )}
                            {showManualButton && !isProcessing && (
                                <View style={{ marginTop: 10 }}>
                                    <Text style={[styles.instructionText, { fontSize: 13, color: '#64748B', marginBottom: 10, textAlign: 'center' }]}>
                                        Si la détection automatique échoue, vous pouvez prendre la photo manuellement.
                                    </Text>
                                     <Button
                                         title="Capturer manuellement 📸"
                                         onPress={handleFinalCapture}
                                         variant="outline"
                                         style={{ borderColor: '#0F172A' }}
                                     />
                                </View>
                            )}
                        </>
                    )}
                </View>

            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    cameraContainer: { flex: 1, position: 'relative' },
    permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF' },
    permissionText: { fontSize: 16, marginBottom: 20 },

    topStatusContainer: {
        position: 'absolute',
        top: 60,
        width: '100%',
        paddingHorizontal: 24,
        alignItems: 'center',
    },
    statusCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        width: '100%',
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 4,
    },
    statusCardError: {
        borderColor: '#EF4444',
        borderWidth: 2,
    },
    statusCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 12,
    },
    statusCardText: {
        fontFamily: 'Inter-Bold',
        fontSize: 18,
        color: '#0F172A',
    },
    statusCardTextError: {
        color: '#EF4444',
    },
    progressTrack: {
        height: 8,
        backgroundColor: '#E2E8F0',
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 8,
    },
    progressFill: {
        height: '100%',
        backgroundColor: '#10B981',
        borderRadius: 4,
    },
    progressLabel: {
        fontFamily: 'Inter-Medium',
        fontSize: 12,
        color: '#64748B',
        textAlign: 'center',
    },

    bottomCard: {
        position: 'absolute',
        bottom: 0,
        width: '100%',
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
        paddingBottom: 40,
    },
    instructionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 16,
    },
    instructionText: {
        fontFamily: 'Inter-Medium',
        fontSize: 16,
        color: '#0F172A',
        flex: 1,
    },
    errorInstructionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginBottom: 24,
        backgroundColor: '#F8FAFC',
        padding: 16,
        borderRadius: 12,
    },
    errorInstructionText: {
        fontFamily: 'Inter-Medium',
        fontSize: 14,
        color: '#475569',
        flex: 1,
        lineHeight: 20,
    },
    processingText: {
        textAlign: 'center',
        color: '#10B981',
        fontFamily: 'Inter-SemiBold',
        marginTop: 8,
    }
});
