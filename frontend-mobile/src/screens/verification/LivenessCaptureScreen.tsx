// screens/verification/LivenessCaptureScreen.tsx
// SDK 54 — expo-face-detector + expo-camera recordAsync pattern
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView,
    TouchableOpacity, StatusBar, ActivityIndicator,
    Dimensions, Animated,
} from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FaceDetector from 'expo-face-detector';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, CheckCircle2, RefreshCcw } from 'lucide-react-native';
import { useVerificationV2 } from '../../hooks/useVerificationV2';

const { width: W, height: H } = Dimensions.get('window');
const OVAL_W = W * 0.62;
const OVAL_H = OVAL_W * 1.38;

const RECORD_DURATION_MS = 4300;

type FaceStatus =
    | 'no_face' | 'too_far' | 'too_left' | 'too_right'
    | 'too_high' | 'too_low' | 'centered';

type ScreenState = 'intro' | 'recording' | 'processing' | 'success' | 'error';

const INSTRUCTIONS = [
    'Regardez droit vers la caméra',
    'Tournez légèrement la tête à droite',
    'Clignez des yeux lentement',
    'Souriez naturellement',
];

const STATUS_CONFIG: Record<FaceStatus, { color: string; msg: string; arrow?: string }> = {
    no_face:   { color: '#FF3B30', msg: 'Aucun visage détecté' },
    too_far:   { color: '#FF9500', msg: 'Rapprochez-vous' },
    too_left:  { color: '#FF9500', msg: 'Déplacez-vous à droite', arrow: '→' },
    too_right: { color: '#FF9500', msg: 'Déplacez-vous à gauche', arrow: '←' },
    too_high:  { color: '#FF9500', msg: 'Descendez un peu', arrow: '↓' },
    too_low:   { color: '#FF9500', msg: 'Montez un peu', arrow: '↑' },
    centered:  { color: '#00FF88', msg: 'Parfait ! Restez immobile' },
};

type NavProp = NativeStackNavigationProp<any>;

export const LivenessCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const route = useRoute<any>();
    const { cinRectoUri, cinVersoUri, role } = route.params || {};

    const { submit, step: submitStep, progress, error: submitError } = useVerificationV2(role || 'passenger');

    // Camera permissions (SDK 54 requires both for video)
    const [camPerm, requestCamPerm] = useCameraPermissions();
    const [micPerm, requestMicPerm] = useMicrophonePermissions();

    const cameraRef = useRef<CameraView>(null);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const progressAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    const [screenState, setScreenState] = useState<ScreenState>('intro');
    const [faceStatus, setFaceStatus] = useState<FaceStatus>('no_face');
    const [instructionIdx, setInstructionIdx] = useState(0);
    const [countdown, setCountdown] = useState(4);
    const [videoUri, setVideoUri] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Pulsing animation when centered
    useEffect(() => {
        if (faceStatus === 'centered') {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.04, duration: 600, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [faceStatus]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
            if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current);
        };
    }, []);

    // ── Face Detection via interval polling (onFacesDetected not available in expo-camera SDK 54)
    const faceDetectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const screenStateRef = useRef(screenState);
    useEffect(() => { screenStateRef.current = screenState; }, [screenState]);

    const analyseFace = useCallback(async () => {
        if (screenStateRef.current !== 'recording' && screenStateRef.current !== 'intro') return;
        if (!cameraRef.current) return;
        try {
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.1, skipProcessing: true });
            if (!photo) return;
            const result = await FaceDetector.detectFacesAsync(photo.uri, {
                mode: FaceDetector.FaceDetectorMode.fast,
                detectLandmarks: FaceDetector.FaceDetectorLandmarks.none,
                runClassifications: FaceDetector.FaceDetectorClassifications.none,
            });
            const faces = result.faces;
            if (faces.length === 0) {
                setFaceStatus(prev => prev === 'no_face' ? prev : 'no_face');
                return;
            }
            const face = faces[0];
            const { bounds } = face;
            const fw = bounds.size.width;
            const fh = bounds.size.height;
            const fx = bounds.origin.x + fw / 2;
            const fy = bounds.origin.y + fh / 2;
            const cx = W / 2;
            const cy = H * 0.42;
            let next: FaceStatus;
            if (fh < H * 0.12) next = 'too_far';
            else if (fx < cx - W * 0.12) next = 'too_left';
            else if (fx > cx + W * 0.12) next = 'too_right';
            else if (fy < cy - H * 0.10) next = 'too_high';
            else if (fy > cy + H * 0.10) next = 'too_low';
            else next = 'centered';
            setFaceStatus(prev => prev === next ? prev : next);
        } catch (_) { /* silent */ }
    }, []);

    // Poll face detection every 400ms when on intro or recording screens
    useEffect(() => {
        if (screenState !== 'intro' && screenState !== 'recording') return;
        let active = true;
        const loop = async () => {
            if (!active) return;
            await analyseFace();
            if (active) faceDetectRef.current = setTimeout(loop, 400);
        };
        faceDetectRef.current = setTimeout(loop, 600);
        return () => {
            active = false;
            if (faceDetectRef.current) clearTimeout(faceDetectRef.current);
        };
    }, [screenState, analyseFace]);

    // ── Start Recording ──────────────────────────────────────────────────────
    const startRecording = useCallback(async () => {
        if (!cameraRef.current || screenState === 'recording') return;

        setScreenState('recording');
        setFaceStatus('no_face');
        setInstructionIdx(0);
        setCountdown(4);
        progressAnim.setValue(0);

        // Progress bar
        Animated.timing(progressAnim, {
            toValue: 1,
            duration: RECORD_DURATION_MS,
            useNativeDriver: false,
        }).start();

        // Instruction + countdown cycling
        let step = 0;
        let cd = 4;
        intervalRef.current = setInterval(() => {
            step = Math.min(step + 1, INSTRUCTIONS.length - 1);
            cd = Math.max(cd - 1, 0);
            setInstructionIdx(step);
            setCountdown(cd);
        }, 1000);

        // SDK 54 correct pattern: PAS de await direct sur recordAsync
        cameraRef.current
            .recordAsync({ maxDuration: RECORD_DURATION_MS / 1000 })
            .then((video) => {
                if (intervalRef.current) clearInterval(intervalRef.current);
                if (video?.uri) {
                    setVideoUri(video.uri);
                    setScreenState('success');
                } else {
                    setErrorMsg('Vidéo non capturée. Réessayez.');
                    setScreenState('error');
                }
            })
            .catch((err: Error) => {
                if (intervalRef.current) clearInterval(intervalRef.current);
                console.error('[LivenessCapture] recordAsync error:', err.message);
                setErrorMsg(err.message);
                setScreenState('error');
            });

        // Auto-stop after RECORD_DURATION_MS
        stopTimeoutRef.current = setTimeout(() => {
            try { cameraRef.current?.stopRecording(); } catch (_) {}
        }, RECORD_DURATION_MS);
    }, [screenState, progressAnim]);

    // ── Submit ───────────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        if (!videoUri || isSubmitting) return;
        setIsSubmitting(true);
        setScreenState('processing');
        try {
            await submit(cinRectoUri, cinVersoUri, videoUri);
            navigation.navigate('VerificationPending');
        } catch (e: any) {
            navigation.navigate('VerificationRejected', {
                reason: e.message || 'Vérification échouée',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRetake = () => {
        setVideoUri(null);
        setErrorMsg(null);
        setFaceStatus('no_face');
        setScreenState('intro');
    };

    // ── Permission request ───────────────────────────────────────────────────
    const requestPermissions = async () => {
        await requestCamPerm();
        await requestMicPerm();
    };

    const hasCamPerm = camPerm?.granted;
    const hasMicPerm = micPerm?.granted;

    if (!hasCamPerm || !hasMicPerm) {
        return (
            <SafeAreaView style={styles.center}>
                <StatusBar barStyle="light-content" backgroundColor="#000" />
                <Text style={styles.permTitle}>Permissions requises</Text>
                <Text style={styles.permSub}>
                    La caméra et le microphone sont nécessaires pour la vérification vidéo.
                </Text>
                <TouchableOpacity style={styles.permBtn} onPress={requestPermissions}>
                    <Text style={styles.permBtnText}>Autoriser les accès</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    // ── Processing / Uploading state ─────────────────────────────────────────
    if (screenState === 'processing' || submitStep === 'uploading' || submitStep === 'processing') {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: '#fff' }]}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                <ActivityIndicator size="large" color="#10B981" />
                <Text style={styles.loadingTitle}>
                    {submitStep === 'uploading' ? 'Upload en cours...' : 'Analyse IA en cours...'}
                </Text>
                <Text style={styles.loadingSub}>
                    {submitStep === 'uploading'
                        ? 'Téléchargement de vos documents'
                        : 'Notre IA vérifie votre identité'}
                </Text>
                <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progress}%` }]} />
                </View>
                <Text style={styles.progressText}>{progress}%</Text>
            </SafeAreaView>
        );
    }

    // ── Success / Preview state ──────────────────────────────────────────────
    if (screenState === 'success' && videoUri) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: '#fff' }]}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <ChevronLeft color="#0F172A" size={24} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Vérification de vie</Text>
                    <View style={{ width: 40 }} />
                </View>

                <View style={styles.confirmContainer}>
                    <View style={styles.successCard}>
                        <CheckCircle2 color="#10B981" size={56} />
                        <Text style={styles.successTitle}>Vidéo enregistrée !</Text>
                        <Text style={styles.successSub}>
                            La vidéo de 4 secondes a été capturée avec succès.{'\n'}
                            Prêt(e) à envoyer pour analyse ?
                        </Text>
                    </View>

                    {submitError && (
                        <View style={styles.errorBox}>
                            <Text style={styles.errorText}>{submitError}</Text>
                        </View>
                    )}

                    <View style={styles.btnRow}>
                        <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake} disabled={isSubmitting}>
                            <RefreshCcw size={18} color="#64748B" />
                            <Text style={styles.retakeText}>Reprendre</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.submitBtn, isSubmitting && { opacity: 0.5 }]}
                            onPress={handleSubmit}
                            disabled={isSubmitting}
                        >
                            {isSubmitting
                                ? <ActivityIndicator color="#fff" size="small" />
                                : <Text style={styles.submitBtnText}>Envoyer ✓</Text>
                            }
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    // ── Error state ──────────────────────────────────────────────────────────
    if (screenState === 'error') {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: '#fff' }]}>
                <Text style={[styles.permTitle, { color: '#EF4444' }]}>Erreur d'enregistrement</Text>
                <Text style={styles.permSub}>{errorMsg}</Text>
                <TouchableOpacity style={styles.permBtn} onPress={handleRetake}>
                    <Text style={styles.permBtnText}>Réessayer</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    // ── Intro + Recording state ──────────────────────────────────────────────
    const cfg = STATUS_CONFIG[faceStatus];
    const isRecording = screenState === 'recording';
    const canStart = faceStatus === 'centered';

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#000" />

            {/* Camera — mode="video" obligatoire SDK 54 */}
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
                mode="video"
                videoQuality="480p"
            />

            {/* Dark overlay background */}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                {/* Top dark band */}
                <View style={[styles.overlayBand, { height: (H - OVAL_H) / 2 - 30 }]} />
                {/* Side bands */}
                <View style={{ flexDirection: 'row', height: OVAL_H }}>
                    <View style={[styles.overlayBand, { width: (W - OVAL_W) / 2, flex: undefined }]} />
                    <View style={{ width: OVAL_W }} />
                    <View style={[styles.overlayBand, { width: (W - OVAL_W) / 2, flex: undefined }]} />
                </View>
                {/* Bottom dark band */}
                <View style={[styles.overlayBand, { flex: 1 }]} />
            </View>

            {/* Oval frame */}
            <Animated.View
                pointerEvents="none"
                style={[
                    styles.ovalFrame,
                    {
                        width: OVAL_W,
                        height: OVAL_H,
                        top: (H - OVAL_H) / 2 - 30,
                        left: (W - OVAL_W) / 2,
                        borderColor: cfg.color,
                        transform: [{ scale: pulseAnim }],
                    },
                ]}
            />

            {/* Directional arrow inside oval */}
            {cfg.arrow && (
                <View style={[styles.arrowContainer, {
                    top: (H - OVAL_H) / 2 - 30,
                    left: (W - OVAL_W) / 2,
                    width: OVAL_W,
                    height: OVAL_H,
                }]}>
                    <Text style={[styles.arrowText, { color: cfg.color }]}>{cfg.arrow}</Text>
                </View>
            )}

            {/* Header */}
            <SafeAreaView style={styles.headerContainer}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ChevronLeft color="#fff" size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Vérification de vie</Text>
                <View style={{ width: 40 }} />
            </SafeAreaView>

            {/* Status badge */}
            <View style={[styles.statusBadge, { borderColor: cfg.color + '66' }]}>
                <View style={[styles.statusDot, { backgroundColor: cfg.color }]} />
                <Text style={[styles.statusMsg, { color: cfg.color }]}>{cfg.msg}</Text>
            </View>

            {/* Step indicators (3 étapes) */}
            {!isRecording && (
                <View style={styles.stepsRow}>
                    {['Visage', 'Distance', 'Centrage'].map((label, i) => (
                        <View key={i} style={styles.stepItem}>
                            <View style={[styles.stepDot, faceStatus !== 'no_face' && i === 0 && { backgroundColor: '#10B981' }, faceStatus === 'centered' && { backgroundColor: '#10B981' }]} />
                            <Text style={styles.stepLabel}>{label}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* Progress bar (during recording) */}
            {isRecording && (
                <View style={styles.progressBarContainer}>
                    <Animated.View style={[styles.progressBar, {
                        width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                    }]} />
                </View>
            )}

            {/* Countdown + instruction (during recording) */}
            {isRecording && (
                <>
                    <Text style={styles.countdown}>{countdown}s</Text>
                    <View style={styles.instructionBox}>
                        <Text style={styles.instructionText}>{INSTRUCTIONS[instructionIdx]}</Text>
                    </View>
                    <View style={styles.recDot} />
                </>
            )}

            {/* Bottom bar */}
            <View style={styles.bottomBar}>
                {!isRecording ? (
                    <TouchableOpacity
                        style={[styles.startBtn, !canStart && styles.startBtnOff]}
                        onPress={startRecording}
                        disabled={!canStart}
                        activeOpacity={0.85}
                    >
                        <Text style={[styles.startBtnText, !canStart && { color: '#444' }]}>
                            {canStart ? '▶  Démarrer la vérification' : 'Centrez votre visage d\'abord'}
                        </Text>
                    </TouchableOpacity>
                ) : (
                    <View style={styles.recordingIndicator}>
                        <View style={styles.recPulse} />
                        <Text style={styles.recordingText}>Enregistrement en cours...</Text>
                    </View>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000', padding: 32 },

    // ── Overlay ──────────────────────────────────────────────────────────────
    overlayBand: { backgroundColor: 'rgba(0,0,0,0.72)' },

    // ── Oval ─────────────────────────────────────────────────────────────────
    ovalFrame: {
        position: 'absolute',
        borderWidth: 2.5,
        borderRadius: 999,
    },

    // ── Arrow ────────────────────────────────────────────────────────────────
    arrowContainer: {
        position: 'absolute',
        justifyContent: 'center',
        alignItems: 'center',
    },
    arrowText: { fontSize: 64, fontWeight: 'bold' },

    // ── Header ───────────────────────────────────────────────────────────────
    headerContainer: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, paddingTop: 16, zIndex: 10,
        justifyContent: 'space-between',
    },
    header: {
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'space-between', padding: 16, backgroundColor: '#fff',
    },
    backBtn: { padding: 8 },
    headerTitle: { color: '#fff', fontSize: 17, fontFamily: 'Inter-Bold' },

    // ── Status ───────────────────────────────────────────────────────────────
    statusBadge: {
        position: 'absolute', bottom: 155, alignSelf: 'center',
        flexDirection: 'row', alignItems: 'center', gap: 7,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 18, paddingVertical: 10,
        borderRadius: 24, borderWidth: 1.5,
    },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    statusMsg: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    // ── Steps ────────────────────────────────────────────────────────────────
    stepsRow: {
        position: 'absolute', bottom: 200, alignSelf: 'center',
        flexDirection: 'row', gap: 24,
    },
    stepItem: { alignItems: 'center', gap: 4 },
    stepDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#334155' },
    stepLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontFamily: 'Inter-Medium' },

    // ── Countdown / instruction ───────────────────────────────────────────────
    countdown: {
        position: 'absolute',
        top: 80, alignSelf: 'center',
        color: '#00E5FF', fontSize: 40, fontWeight: 'bold',
    },
    instructionBox: {
        position: 'absolute', bottom: 155, alignSelf: 'center',
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 20, paddingVertical: 12,
        borderRadius: 14, maxWidth: '80%',
    },
    instructionText: { color: '#fff', fontSize: 16, textAlign: 'center', fontFamily: 'Inter-Medium' },

    // ── Progress bar ─────────────────────────────────────────────────────────
    progressBarContainer: {
        position: 'absolute', bottom: 108, alignSelf: 'center',
        width: '70%', height: 6,
        backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 3, overflow: 'hidden',
    },
    progressBar: { height: '100%', backgroundColor: '#10B981', borderRadius: 3 },

    // ── Rec dot ──────────────────────────────────────────────────────────────
    recDot: {
        position: 'absolute', top: 90, right: 30,
        width: 14, height: 14, borderRadius: 7, backgroundColor: '#EF4444',
    },

    // ── Bottom bar ───────────────────────────────────────────────────────────
    bottomBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 24, paddingBottom: 44, paddingTop: 20,
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    startBtn: {
        backgroundColor: '#00FF88', borderRadius: 16,
        padding: 18, alignItems: 'center',
    },
    startBtnOff: { backgroundColor: '#1e1e1e' },
    startBtnText: { color: '#000', fontFamily: 'Inter-Bold', fontSize: 17 },
    recordingIndicator: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
        paddingVertical: 18,
    },
    recPulse: {
        width: 14, height: 14, borderRadius: 7, backgroundColor: '#EF4444',
    },
    recordingText: { color: '#fff', fontFamily: 'Inter-SemiBold', fontSize: 16 },

    // ── Confirm / success state ───────────────────────────────────────────────
    confirmContainer: { flex: 1, backgroundColor: '#fff', padding: 24, justifyContent: 'center' },
    successCard: {
        alignItems: 'center', backgroundColor: '#F0FDF4',
        borderRadius: 20, padding: 32, marginBottom: 24,
        borderWidth: 1, borderColor: '#BBF7D0',
    },
    successTitle: { fontSize: 22, fontFamily: 'Inter-Bold', color: '#0F172A', marginTop: 16, marginBottom: 8 },
    successSub: { fontSize: 14, fontFamily: 'Inter-Regular', color: '#475569', textAlign: 'center', lineHeight: 22 },
    btnRow: { flexDirection: 'row', gap: 12 },
    retakeBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center',
        justifyContent: 'center', borderWidth: 1,
        borderColor: '#CBD5E1', borderRadius: 14,
        gap: 8, paddingVertical: 16,
    },
    retakeText: { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    submitBtn: {
        flex: 1, backgroundColor: '#10B981', borderRadius: 14,
        alignItems: 'center', justifyContent: 'center', paddingVertical: 16,
    },
    submitBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 15 },

    // ── Loading state ─────────────────────────────────────────────────────────
    loadingTitle: { fontSize: 20, fontFamily: 'Inter-Bold', color: '#0F172A', marginTop: 24, marginBottom: 8 },
    loadingSub: { fontSize: 14, fontFamily: 'Inter-Regular', color: '#64748B', textAlign: 'center', marginBottom: 32 },
    progressTrack: {
        width: '85%', height: 8, backgroundColor: '#E2E8F0',
        borderRadius: 4, overflow: 'hidden',
    },
    progressFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 4 },
    progressText: { marginTop: 8, color: '#64748B', fontFamily: 'Inter-Medium', fontSize: 13 },

    // ── Error / permission ────────────────────────────────────────────────────
    errorBox: {
        backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1,
        borderRadius: 10, padding: 12, marginBottom: 16,
    },
    errorText: { color: '#7F1D1D', fontSize: 13 },
    permTitle: { color: '#fff', fontSize: 20, fontFamily: 'Inter-Bold', marginBottom: 12, textAlign: 'center' },
    permSub: { color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
    permBtn: { backgroundColor: '#10B981', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14 },
    permBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
