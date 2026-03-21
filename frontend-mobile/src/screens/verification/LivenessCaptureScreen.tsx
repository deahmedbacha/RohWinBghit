// screens/verification/LivenessCaptureScreen.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    StatusBar, ActivityIndicator, Dimensions, Animated,
} from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FaceDetector from 'expo-face-detector';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, CheckCircle2, AlertCircle, Info } from 'lucide-react-native';
import { useVerificationV2 } from '../../hooks/useVerificationV2';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card } from '../../components/index';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const { width: W, height: H } = Dimensions.get('window');
const OVAL_W    = W * 0.65;
const OVAL_H    = OVAL_W * 1.35;
const OVAL_TOP  = (H - OVAL_H) / 2 - 40;
const OVAL_LEFT = (W - OVAL_W) / 2;

const RECORD_DURATION_MS = 5000;

const CX_RATIO   = 0.5;
const CY_RATIO   = (H / 2 - 40) / H;
const TOL_X      = (OVAL_W * 0.25) / W;
const TOL_Y      = (OVAL_H * 0.30) / H;
const MIN_FACE_H = (OVAL_H * 0.45) / H;

const INSTRUCTIONS = [
    'Regardez droit vers la caméra',
    'Tournez légèrement la tête à droite',
    'Clignez des yeux lentement',
    'Souriez naturellement',
];

type FaceStatus  = 'no_face' | 'too_far' | 'too_left' | 'too_right' | 'too_high' | 'too_low' | 'centered';
type ScreenState = 'intro' | 'recording' | 'processing' | 'success' | 'error';
type CameraMode  = 'picture' | 'video';
type NavProp     = NativeStackNavigationProp<any>;

function classifyFace(face: FaceDetector.FaceFeature, imgW: number, imgH: number): FaceStatus {
    const { bounds } = face;
    const faceH = bounds.size.height;
    const fx    = bounds.origin.x + bounds.size.width  / 2;
    const fy    = bounds.origin.y + bounds.size.height / 2;
    const cx = imgW * CX_RATIO;
    const cy = imgH * CY_RATIO;
    const tolX = imgW * TOL_X;
    const tolY = imgH * TOL_Y;
    const minH = imgH * MIN_FACE_H;

    if (faceH < minH)     return 'too_far';
    if (fx < cx - tolX)   return 'too_left';
    if (fx > cx + tolX)   return 'too_right';
    if (fy < cy - tolY)   return 'too_high';
    if (fy > cy + tolY)   return 'too_low';
    return 'centered';
}

export const LivenessCaptureScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NavProp>();
    const route      = useRoute<any>();
    const { cinRectoUri, cinVersoUri, role } = route.params || {};
    const { submit, step: submitStep, progress, error: submitError } = useVerificationV2(role || 'passenger');
    
    const STATUS_CFG: Record<FaceStatus, { color: string; msg: string }> = {
        no_face:   { color: C.danger,   msg: 'Aucun visage détecté' },
        too_far:   { color: C.warning,  msg: 'Rapprochez-vous' },
        too_left:  { color: C.warning,  msg: 'Déplacez-vous à droite' },
        too_right: { color: C.warning,  msg: 'Déplacez-vous à gauche' },
        too_high:  { color: C.warning,  msg: 'Descendez un peu' },
        too_low:   { color: C.warning,  msg: 'Montez un peu' },
        centered:  { color: C.success,  msg: 'Parfait ! Restez immobile' },
    };
    
    const [camPerm, requestCamPerm] = useCameraPermissions();
    const [micPerm, requestMicPerm] = useMicrophonePermissions();

    const [cameraMode, setCameraMode] = useState<CameraMode>('picture');
    const cameraRef = useRef<CameraView>(null);

    const faceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const progressAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim    = useRef(new Animated.Value(1)).current;

    const pendingRecordRef = useRef(false);
    const isAnalysingRef   = useRef(false);

    const [screenState,    setScreenState]    = useState<ScreenState>('intro');
    const [faceStatus,     setFaceStatus]     = useState<FaceStatus>('no_face');
    const [instructionIdx, setInstructionIdx] = useState(0);
    const [countdown,      setCountdown]      = useState(5);
    const [videoUri,       setVideoUri]       = useState<string | null>(null);
    const [errorMsg,       setErrorMsg]       = useState<string | null>(null);
    const [isSubmitting,   setIsSubmitting]   = useState(false);

    const prevStatusRef  = useRef<FaceStatus>('no_face');
    const screenStateRef = useRef<ScreenState>('intro');
    useEffect(() => { screenStateRef.current = screenState; }, [screenState]);

    useEffect(() => {
        if (faceStatus === 'centered') {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.05, duration: 800, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1,    duration: 800, useNativeDriver: true }),
                ])
            ).start();
        } else { pulseAnim.stopAnimation(); pulseAnim.setValue(1); }
    }, [faceStatus, pulseAnim]);

    const analyseFace = useCallback(async () => {
        if (screenStateRef.current !== 'intro' || isAnalysingRef.current) return;
        if (!cameraRef.current) return;
        try {
            isAnalysingRef.current = true;
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.1, skipProcessing: true });
            if (!photo || screenStateRef.current !== 'intro') return;

            const result = await FaceDetector.detectFacesAsync(photo.uri, {
                mode: FaceDetector.FaceDetectorMode.fast,
            });

            let next: FaceStatus = 'no_face';
            if (result.faces.length > 0) {
                next = classifyFace(result.faces[0], photo.width, photo.height);
            }
            if (next !== prevStatusRef.current) {
                prevStatusRef.current = next;
                setFaceStatus(next);
                if (next === 'centered') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        } catch (_) {} finally {
            isAnalysingRef.current = false;
        }
    }, []);

    useEffect(() => {
        if (screenState !== 'intro' || cameraMode !== 'picture') return;
        let active = true;
        const loop = async () => {
            if (!active) return;
            await analyseFace();
            if (active) faceTimerRef.current = setTimeout(loop, 800);
        };
        faceTimerRef.current = setTimeout(loop, 1000);
        return () => { active = false; if (faceTimerRef.current) clearTimeout(faceTimerRef.current); };
    }, [screenState, cameraMode, analyseFace]);

    const doRecord = useCallback(() => {
        if (!cameraRef.current) return;
        pendingRecordRef.current = false;

        Animated.timing(progressAnim, { toValue: 1, duration: RECORD_DURATION_MS, useNativeDriver: false }).start();

        let si = 0; let cd = 5;
        stepTimerRef.current = setInterval(() => {
            si = Math.min(si + 1, INSTRUCTIONS.length - 1);
            setInstructionIdx(si);
            setCountdown(prev => Math.max(0, prev - 1));
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }, 1000);

        cameraRef.current
            .recordAsync({ 
                maxDuration: (RECORD_DURATION_MS + 500) / 1000,
            })
            .then((video) => {
                if (stepTimerRef.current) clearInterval(stepTimerRef.current);
                if (video?.uri) {
                    setVideoUri(video.uri);
                    setScreenState('success');
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                } else {
                    setErrorMsg('Échec de la capture vidéo.');
                    setScreenState('error');
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                }
            })
            .catch((err: Error) => {
                if (stepTimerRef.current) clearInterval(stepTimerRef.current);
                setErrorMsg(err.message);
                setScreenState('error');
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            });
    }, [progressAnim]);

    const handleCameraReady = useCallback(() => {
        if (pendingRecordRef.current) {
            setTimeout(doRecord, 1500);
        }
    }, [doRecord]);

    const startRecording = useCallback(() => {
        if (screenState !== 'intro') return;
        if (faceTimerRef.current) clearTimeout(faceTimerRef.current);

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setScreenState('recording');
        setFaceStatus('no_face');
        setInstructionIdx(0);
        setCountdown(5);
        progressAnim.setValue(0);
        pendingRecordRef.current = true;

        const waitAndSwitch = () => {
            if (isAnalysingRef.current) {
                setTimeout(waitAndSwitch, 100);
            } else {
                setCameraMode('video');
            }
        };
        waitAndSwitch();
    }, [screenState, progressAnim]);

    const handleSubmit = async () => {
        if (!videoUri || isSubmitting) return;
        setIsSubmitting(true); setScreenState('processing');
        try {
            await submit(cinRectoUri, cinVersoUri, videoUri);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            navigation.navigate('VerificationPending');
        } catch (e: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            navigation.navigate('VerificationRejected', { reason: e.message || 'Échec' });
        } finally { setIsSubmitting(false); }
    };

    const handleRetake = () => {
        pendingRecordRef.current = false; setVideoUri(null); setErrorMsg(null);
        prevStatusRef.current = 'no_face'; setFaceStatus('no_face');
        setCameraMode('picture'); setScreenState('intro');
    };

    if (!camPerm?.granted || !micPerm?.granted) {
        return (
            <View style={[styles.center, { backgroundColor: C.background }]}>
                <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
                    <Info size={40} color={C.primary} />
                </View>
                <Typography variant="h3" style={{ color: C.textPrimary, marginBottom: 15, textAlign: 'center' }}>Accès requis</Typography>
                <Typography variant="body" style={{ color: C.textSecondary, marginBottom: 30, textAlign: 'center' }}>
                    Nous avons besoin de la caméra et du micro pour la vérification liveness.
                </Typography>
                <Button
                    label="Autoriser Caméra & Micro"
                    onPress={() => { requestCamPerm(); requestMicPerm(); }}
                    fullWidth
                    size="lg"
                />
            </View>
        );
    }

    if (screenState === 'processing' || submitStep === 'uploading' || submitStep === 'processing') {
        return (
            <View style={[styles.center, { backgroundColor: C.background }]}>
                <ActivityIndicator size="large" color={C.primary} />
                <Typography variant="h3" style={{ color: C.textPrimary, marginTop: 24 }}>Analyse en cours...</Typography>
                <Typography variant="body" style={{ color: C.textSecondary, marginTop: 8, textAlign: 'center' }}>
                    Nous vérifions vos documents et votre vidéo...
                </Typography>
                <View style={[styles.uploadBar, { backgroundColor: C.border }]}>
                    <View style={[styles.uploadFill, { backgroundColor: C.primary, width: `${progress}%` as any }]} />
                </View>
                <Typography variant="micro" style={{ color: C.textMuted, marginTop: 10 }}>{progress}% complété</Typography>
            </View>
        );
    }

    if (screenState === 'success' && videoUri) {
        return (
            <View style={[styles.root, { backgroundColor: C.background }]}>
                <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
                <View style={styles.confirmContent}>
                    <View style={[styles.successIcon, { backgroundColor: C.success + '15' }]}>
                        <CheckCircle2 color={C.success} size={64} />
                    </View>
                    <Typography variant="h2" style={{ color: C.textPrimary, marginTop: 24, textAlign: 'center' }}>Vidéo capturée !</Typography>
                    <Typography variant="body" style={{ color: C.textSecondary, marginTop: 12, textAlign: 'center', paddingHorizontal: 40 }}>
                        Votre vidéo de vérification a été enregistrée avec succès.
                    </Typography>
                    
                    <View style={[styles.confirmActions, { paddingBottom: insets.bottom + 20 }]}>
                        <Button
                            label="Reprendre"
                            variant="ghost"
                            onPress={handleRetake}
                            style={{ flex: 1 }}
                        />
                        <Button
                            label="Envoyer"
                            onPress={handleSubmit}
                            style={{ flex: 1.5 }}
                        />
                    </View>
                </View>
            </View>
        );
    }

    if (screenState === 'error') {
        return (
            <View style={[styles.center, { backgroundColor: C.background }]}>
                <AlertCircle color={C.danger} size={64} />
                <Typography variant="h3" style={{ color: C.textPrimary, marginTop: 20 }}>Désolé !</Typography>
                <Typography variant="body" style={{ color: C.textSecondary, marginTop: 10, marginBottom: 30, textAlign: 'center' }}>
                    {errorMsg || 'Une erreur est survenue lors de la capture.'}
                </Typography>
                <Button
                    label="Réessayer"
                    onPress={handleRetake}
                    fullWidth
                    size="lg"
                />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            <CameraView
                key={cameraMode}
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
                mode={cameraMode}
                mute={true}
                onCameraReady={handleCameraReady}
            />
            
            {/* Overlay Layers */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={[styles.band, { top: 0, height: OVAL_TOP }]} />
                <View style={[styles.band, { top: OVAL_TOP + OVAL_H, bottom: 0 }]} />
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, left: 0, width: OVAL_LEFT }]} />
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, right: 0, width: OVAL_LEFT }]} />
            </View>

            {/* Oval Frame */}
            <Animated.View 
                pointerEvents="none" 
                style={[
                    styles.oval, 
                    { 
                        width: OVAL_W, height: OVAL_H, 
                        top: OVAL_TOP, left: OVAL_LEFT, 
                        borderColor: STATUS_CFG[faceStatus].color, 
                        transform: [{ scale: pulseAnim }],
                        borderWidth: 3,
                    }
                ]} 
            />

            <View style={[styles.cameraHeader, { paddingTop: insets.top + 10 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.cameraIconBtn}>
                    <ChevronLeft color="#FFF" size={28} />
                </TouchableOpacity>
                <Typography variant="h4" style={{ color: '#FFF' }}>Vérification Liveness</Typography>
                <View style={{ width: 44 }} />
            </View>

            {screenState === 'intro' && (
                <View style={styles.statusBadgeContainer}>
                    <View style={[styles.statusBadge, { backgroundColor: 'rgba(0,0,0,0.7)', borderColor: STATUS_CFG[faceStatus].color + '60' }]}>
                        <View style={[styles.statusDot, { backgroundColor: STATUS_CFG[faceStatus].color }]} />
                        <Typography variant="bodyMedium" style={{ color: STATUS_CFG[faceStatus].color }}>
                            {STATUS_CFG[faceStatus].msg}
                        </Typography>
                    </View>
                </View>
            )}

            {screenState === 'recording' && (
                <>
                    <View style={styles.recordingHeader}>
                        <View style={styles.countdownBox}>
                            <Typography variant="h1" style={{ color: '#FFF' }}>{countdown}</Typography>
                            <Typography variant="micro" style={{ color: '#FFF', opacity: 0.8 }}>SECONDES</Typography>
                        </View>
                    </View>
                    
                    <View style={styles.recordingFooter}>
                        <View style={styles.instructionBox}>
                            <Typography variant="bodyBold" style={{ color: '#FFF', textAlign: 'center' }}>
                                {INSTRUCTIONS[instructionIdx]}
                            </Typography>
                        </View>
                        <View style={[styles.progressTrack, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                            <Animated.View 
                                style={[
                                    styles.progressFill, 
                                    { 
                                        backgroundColor: C.success, 
                                        width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) 
                                    }
                                ]} 
                            />
                        </View>
                    </View>
                </>
            )}

            <View style={[styles.bottomControl, { paddingBottom: insets.bottom + 30 }]}>
                {screenState === 'intro' ? (
                    <Button
                        label="Démarrer l'enregistrement"
                        onPress={startRecording}
                        disabled={faceStatus !== 'centered'}
                        fullWidth
                        size="lg"
                        style={faceStatus !== 'centered' ? { opacity: 0.5 } : {}}
                    />
                ) : (
                    <View style={styles.recordingIndicator}>
                        <View style={styles.recDot} />
                        <Typography variant="bodyBold" style={{ color: '#FFF' }}>ENREGISTREMENT EN COURS</Typography>
                    </View>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    root: { flex: 1 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
    iconCircle: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
    
    // Camera Layers
    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.7)' },
    oval: { position: 'absolute', borderRadius: 999 },
    
    cameraHeader: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
    },
    cameraIconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
    
    statusBadgeContainer: { position: 'absolute', bottom: 180, left: 0, right: 0, alignItems: 'center' },
    statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 30, borderWidth: 1 },
    statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },

    recordingHeader: { position: 'absolute', top: 120, left: 0, right: 0, alignItems: 'center' },
    countdownBox: { alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)', padding: 15, borderRadius: 20 },
    
    recordingFooter: { position: 'absolute', bottom: 160, left: spacing.xl, right: spacing.xl, alignItems: 'center' },
    instructionBox: { backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 16, marginBottom: 20 },
    progressTrack: { width: '100%', height: 6, borderRadius: 3, overflow: 'hidden' },
    progressFill: { height: '100%' },

    bottomControl: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: spacing.xl },
    recordingIndicator: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', backgroundColor: 'rgba(255,0,0,0.2)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
    recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF0000', marginRight: 10 },

    // Success State
    confirmContent: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
    successIcon: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center' },
    confirmActions: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', gap: 12, padding: spacing.xl },

    // Processing State
    uploadBar: { width: '100%', height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 30 },
    uploadFill: { height: '100%' },
});
