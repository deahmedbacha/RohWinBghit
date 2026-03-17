// screens/verification/LivenessCaptureScreen.tsx
// SDK 54 — pattern onCameraReady pour éviter "recording stopped before data"
// Architecture :
//   Phase INTRO  → CameraView key="picture", mode="picture" → polling detectFacesAsync
//   Phase RECORD → setCameraMode('video') → remount → onCameraReady → doRecord()
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView, TouchableOpacity,
    StatusBar, ActivityIndicator, Dimensions, Animated,
} from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FaceDetector from 'expo-face-detector';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, CheckCircle2, RefreshCcw } from 'lucide-react-native';
import { useVerificationV2 } from '../../hooks/useVerificationV2';

// ── Constants ──────────────────────────────────────────────────────────────────
const { width: W, height: H } = Dimensions.get('window');
const OVAL_W    = W * 0.62;
const OVAL_H    = OVAL_W * 1.38;
const OVAL_TOP  = (H - OVAL_H) / 2 - 30;
const OVAL_LEFT = (W - OVAL_W) / 2;

const RECORD_DURATION_MS = 4500; // ms

// Ratios dérivés de la position EXACTE de l'ovale (dp écran → ratio 0..1 image)
// Centre X = W/2           → ratio 0.5
// Centre Y = H/2 - 30      → ratio (H/2 - 30) / H
const CX_RATIO   = 0.5;
const CY_RATIO   = (H / 2 - 30) / H;         // ≈ 0.46
const TOL_X      = (OVAL_W * 0.30) / W;       // tolérance horizontale
const TOL_Y      = (OVAL_H * 0.35) / H;       // tolérance verticale
const MIN_FACE_H = (OVAL_H * 0.40) / H;       // seuil distance

const INSTRUCTIONS = [
    'Regardez droit vers la caméra',
    'Tournez légèrement la tête à droite',
    'Clignez des yeux lentement',
    'Souriez naturellement',
];

// ── Types ─────────────────────────────────────────────────────────────────────
type FaceStatus  = 'no_face' | 'too_far' | 'too_left' | 'too_right' | 'too_high' | 'too_low' | 'centered';
type ScreenState = 'intro' | 'recording' | 'processing' | 'success' | 'error';
type CameraMode  = 'picture' | 'video';
type NavProp     = NativeStackNavigationProp<any>;

// ── Status config ──────────────────────────────────────────────────────────────
const STATUS_CFG: Record<FaceStatus, { color: string; msg: string; arrow?: string }> = {
    no_face:   { color: '#FF3B30', msg: 'Aucun visage détecté' },
    too_far:   { color: '#FF9500', msg: 'Rapprochez-vous' },
    too_left:  { color: '#FF9500', msg: 'Déplacez-vous à droite', arrow: '→' },
    too_right: { color: '#FF9500', msg: 'Déplacez-vous à gauche', arrow: '←' },
    too_high:  { color: '#FF9500', msg: 'Descendez un peu',       arrow: '↓' },
    too_low:   { color: '#FF9500', msg: 'Montez un peu',          arrow: '↑' },
    centered:  { color: '#00FF88', msg: 'Parfait ! Restez immobile' },
};

// ── Face classification (coordonnées IMAGE, pas dp écran) ─────────────────────
function classifyFace(face: FaceDetector.FaceFeature, imgW: number, imgH: number): FaceStatus {
    const { bounds } = face;
    const faceH = bounds.size.height;
    const fx    = bounds.origin.x + bounds.size.width  / 2;
    const fy    = bounds.origin.y + bounds.size.height / 2;

    const cx       = imgW * CX_RATIO;
    const cy       = imgH * CY_RATIO;
    const tolX     = imgW * TOL_X;
    const tolY     = imgH * TOL_Y;
    const minFaceH = imgH * MIN_FACE_H;

    if (faceH < minFaceH)    return 'too_far';
    if (fx < cx - tolX)      return 'too_left';
    if (fx > cx + tolX)      return 'too_right';
    if (fy < cy - tolY)      return 'too_high';
    if (fy > cy + tolY)      return 'too_low';
    return 'centered';
}

// ═══════════════════════════════════════════════════════════════════════════════
// LivenessCaptureScreen
// ═══════════════════════════════════════════════════════════════════════════════
export const LivenessCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const route      = useRoute<any>();
    const { cinRectoUri, cinVersoUri, role } = route.params || {};

    const { submit, step: submitStep, progress, error: submitError } =
        useVerificationV2(role || 'passenger');

    // Permissions (SDK 54 : les deux sont requises pour l'enregistrement vidéo)
    const [camPerm, requestCamPerm] = useCameraPermissions();
    const [micPerm, requestMicPerm] = useMicrophonePermissions();

    // Mode caméra : 'picture' pendant intro, 'video' pendant enregistrement
    // La prop key={cameraMode} force un remount complet de CameraView
    const [cameraMode, setCameraMode] = useState<CameraMode>('picture');

    const cameraRef = useRef<CameraView>(null);

    // Timers
    const faceTimerRef = useRef<ReturnType<typeof setTimeout>  | null>(null);
    const stopTimerRef = useRef<ReturnType<typeof setTimeout>  | null>(null);
    const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Animations
    const progressAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim    = useRef(new Animated.Value(1)).current;

    // Flag : doRecord() doit être appelé dès que la caméra video est ready
    const pendingRecordRef = useRef(false);

    // State
    const [screenState,    setScreenState]    = useState<ScreenState>('intro');
    const [faceStatus,     setFaceStatus]     = useState<FaceStatus>('no_face');
    const [instructionIdx, setInstructionIdx] = useState(0);
    const [countdown,      setCountdown]      = useState(4);
    const [videoUri,       setVideoUri]       = useState<string | null>(null);
    const [errorMsg,       setErrorMsg]       = useState<string | null>(null);
    const [isSubmitting,   setIsSubmitting]   = useState(false);

    const prevStatusRef  = useRef<FaceStatus>('no_face');
    const screenStateRef = useRef<ScreenState>('intro');
    useEffect(() => { screenStateRef.current = screenState; }, [screenState]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            pendingRecordRef.current = false;
            if (faceTimerRef.current) clearTimeout(faceTimerRef.current);
            if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
            if (stepTimerRef.current) clearInterval(stepTimerRef.current);
        };
    }, []);

    // Pulse animation quand visage centré
    useEffect(() => {
        if (faceStatus === 'centered') {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.04, duration: 600, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1,    duration: 600, useNativeDriver: true }),
                ])
            ).start();
        } else {
            pulseAnim.stopAnimation();
            pulseAnim.setValue(1);
        }
    }, [faceStatus]);

    // ── Face detection (polling, uniquement en mode picture/intro) ─────────────
    const analyseFace = useCallback(async () => {
        if (screenStateRef.current !== 'intro') return;
        if (!cameraRef.current) return;
        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.15,
                skipProcessing: true,
            });
            if (!photo) return;

            const result = await FaceDetector.detectFacesAsync(photo.uri, {
                mode:               FaceDetector.FaceDetectorMode.fast,
                detectLandmarks:    FaceDetector.FaceDetectorLandmarks.none,
                runClassifications: FaceDetector.FaceDetectorClassifications.none,
            });

            let next: FaceStatus = 'no_face';
            if (result.faces.length > 0) {
                next = classifyFace(result.faces[0], photo.width, photo.height);
            }
            if (next !== prevStatusRef.current) {
                prevStatusRef.current = next;
                setFaceStatus(next);
            }
        } catch (_) { /* caméra occupée — ignorer */ }
    }, []);

    useEffect(() => {
        if (screenState !== 'intro' || cameraMode !== 'picture') return;
        let active = true;
        const loop = async () => {
            if (!active) return;
            await analyseFace();
            if (active) faceTimerRef.current = setTimeout(loop, 500);
        };
        faceTimerRef.current = setTimeout(loop, 800);
        return () => {
            active = false;
            if (faceTimerRef.current) clearTimeout(faceTimerRef.current);
        };
    }, [screenState, cameraMode, analyseFace]);

    // ── doRecord : appelé par onCameraReady quand la caméra VIDEO est prête ────
    // ⚠️  NE PAS appeler directement — toujours via handleCameraReady
    const doRecord = useCallback(() => {
        if (!cameraRef.current) return;
        pendingRecordRef.current = false;

        // Animation de progression
        Animated.timing(progressAnim, {
            toValue: 1,
            duration: RECORD_DURATION_MS,
            useNativeDriver: false,
        }).start();

        // Instructions + countdown cycling
        let si = 0; let cd = 4;
        stepTimerRef.current = setInterval(() => {
            si = Math.min(si + 1, INSTRUCTIONS.length - 1);
            cd = Math.max(cd - 1, 0);
            setInstructionIdx(si);
            setCountdown(cd);
        }, 1000);

        // SDK 54 : pattern .then() obligatoire (PAS await direct)
        cameraRef.current
            .recordAsync({ maxDuration: RECORD_DURATION_MS / 1000 })
            .then((video) => {
                if (stepTimerRef.current) clearInterval(stepTimerRef.current);
                if (video?.uri) {
                    setVideoUri(video.uri);
                    setScreenState('success');
                } else {
                    setErrorMsg('Vidéo non capturée. Réessayez.');
                    setScreenState('error');
                }
            })
            .catch((err: Error) => {
                if (stepTimerRef.current) clearInterval(stepTimerRef.current);
                console.error('[LivenessCapture] recordAsync error:', err.message);
                setErrorMsg(err.message);
                setScreenState('error');
            });

        // Auto-stop après RECORD_DURATION_MS + 600ms de buffer de sécurité
        stopTimerRef.current = setTimeout(() => {
            try { cameraRef.current?.stopRecording(); } catch (_) {}
        }, RECORD_DURATION_MS + 600);
    }, [progressAnim]);

    // ── onCameraReady : callback CameraView après chaque remount ──────────────
    // Quand on change cameraMode picture→video (key change = remount complet),
    // onCameraReady est le signal fiable que la caméra est initialisée
    // et prête à enregistrer — on lance doRecord() ici, pas avec setTimeout.
    const handleCameraReady = useCallback(() => {
        if (pendingRecordRef.current) {
            doRecord();
        }
    }, [doRecord]);

    // ── startRecording : appelé par le bouton "Démarrer" ─────────────────────
    const startRecording = useCallback(() => {
        if (screenState !== 'intro') return;

        // Stopper le polling facial
        if (faceTimerRef.current) clearTimeout(faceTimerRef.current);

        // Reset UI
        setScreenState('recording');
        setFaceStatus('no_face');
        setInstructionIdx(0);
        setCountdown(4);
        progressAnim.setValue(0);

        // Signaler qu'on veut enregistrer dès que la caméra vidéo sera prête
        pendingRecordRef.current = true;

        // Switcher en mode video → force le remount → onCameraReady → doRecord()
        setCameraMode('video');
    }, [screenState, progressAnim]);

    // ── Submit ────────────────────────────────────────────────────────────────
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
        pendingRecordRef.current = false;
        setVideoUri(null);
        setErrorMsg(null);
        prevStatusRef.current = 'no_face';
        setFaceStatus('no_face');
        setCameraMode('picture');
        setScreenState('intro');
    };

    const requestPermissions = async () => {
        await requestCamPerm();
        await requestMicPerm();
    };

    // ── Gate : permissions ────────────────────────────────────────────────────
    if (!camPerm?.granted || !micPerm?.granted) {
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

    // ── Processing ────────────────────────────────────────────────────────────
    if (screenState === 'processing' || submitStep === 'uploading' || submitStep === 'processing') {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: '#fff' }]}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                <ActivityIndicator size="large" color="#10B981" />
                <Text style={styles.loadingTitle}>
                    {submitStep === 'uploading' ? 'Upload en cours...' : 'Analyse IA en cours...'}
                </Text>
                <Text style={styles.loadingSub}>
                    {submitStep === 'uploading' ? 'Téléchargement des documents' : 'Notre IA vérifie votre identité'}
                </Text>
                <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progress}%` as any }]} />
                </View>
                <Text style={styles.progressPct}>{progress}%</Text>
            </SafeAreaView>
        );
    }

    // ── Success ───────────────────────────────────────────────────────────────
    if (screenState === 'success' && videoUri) {
        return (
            <SafeAreaView style={styles.safeWhite}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                <View style={styles.whiteHeader}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                        <ChevronLeft color="#0F172A" size={24} />
                    </TouchableOpacity>
                    <Text style={styles.whiteHeaderTitle}>Vérification de vie</Text>
                    <View style={{ width: 40 }} />
                </View>
                <View style={styles.confirmContainer}>
                    <View style={styles.successCard}>
                        <CheckCircle2 color="#10B981" size={56} />
                        <Text style={styles.successTitle}>Vidéo enregistrée !</Text>
                        <Text style={styles.successSub}>
                            Les {Math.round(RECORD_DURATION_MS / 1000)} secondes ont été capturées.{'\n'}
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

    // ── Error ─────────────────────────────────────────────────────────────────
    if (screenState === 'error') {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: '#fff' }]}>
                <StatusBar barStyle="dark-content" />
                <Text style={[styles.permTitle, { color: '#EF4444' }]}>Erreur d'enregistrement</Text>
                <Text style={[styles.permSub, { color: '#64748B' }]}>{errorMsg}</Text>
                <TouchableOpacity style={styles.permBtn} onPress={handleRetake}>
                    <Text style={styles.permBtnText}>Réessayer</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    // ── Intro + Recording ─────────────────────────────────────────────────────
    const cfg        = STATUS_CFG[faceStatus];
    const isRecording = screenState === 'recording';
    const canStart   = faceStatus === 'centered' && !isRecording;

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#000" />

            {/*
              key={cameraMode} force un unmount+remount complet quand le mode change.
              onCameraReady est déclenché après le remount et confirme que la
              caméra est initialisée — c'est le seul moment sûr pour appeler recordAsync.
            */}
            <CameraView
                key={cameraMode}
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
                mode={cameraMode}
                videoQuality="480p"
                onCameraReady={handleCameraReady}
            />

            {/* Overlays sombres (4 bandes autour de l'ovale) */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={[styles.band, { top: 0, height: OVAL_TOP }]} />
                <View style={[styles.band, { top: OVAL_TOP + OVAL_H, bottom: 0 }]} />
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, left: 0, width: OVAL_LEFT }]} />
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, right: 0, width: OVAL_LEFT }]} />
            </View>

            {/* Ovale (pulse vert quand centré) */}
            <Animated.View
                pointerEvents="none"
                style={[
                    styles.oval,
                    {
                        width: OVAL_W, height: OVAL_H,
                        top: OVAL_TOP, left: OVAL_LEFT,
                        borderColor: cfg.color,
                        transform: [{ scale: pulseAnim }],
                    },
                ]}
            />

            {/* Flèche directionnelle */}
            {cfg.arrow && (
                <View style={[styles.arrowWrap, { top: OVAL_TOP, left: OVAL_LEFT, width: OVAL_W, height: OVAL_H }]}>
                    <Text style={[styles.arrow, { color: cfg.color }]}>{cfg.arrow}</Text>
                </View>
            )}

            {/* Header */}
            <SafeAreaView style={styles.headerRow}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ChevronLeft color="#fff" size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Vérification de vie</Text>
                <View style={{ width: 40 }} />
            </SafeAreaView>

            {/* Badge statut */}
            <View style={[styles.badge, { borderColor: cfg.color + '55' }]}>
                <View style={[styles.badgeDot, { backgroundColor: cfg.color }]} />
                <Text style={[styles.badgeMsg, { color: cfg.color }]}>{cfg.msg}</Text>
            </View>

            {/* Indicateurs étapes (intro uniquement) */}
            {!isRecording && (
                <View style={styles.stepsRow}>
                    {['Visage', 'Distance', 'Centrage'].map((label, i) => {
                        const done =
                            (i === 0 && faceStatus !== 'no_face') ||
                            (i === 1 && faceStatus !== 'no_face' && faceStatus !== 'too_far') ||
                            (i === 2 && faceStatus === 'centered');
                        return (
                            <View key={i} style={styles.stepItem}>
                                <View style={[styles.stepDot, done && { backgroundColor: '#10B981' }]} />
                                <Text style={styles.stepLabel}>{label}</Text>
                            </View>
                        );
                    })}
                </View>
            )}

            {/* Barre de progression (recording) */}
            {isRecording && (
                <View style={styles.progressBarWrap}>
                    <Animated.View style={[styles.progressBarFill, {
                        width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                    }]} />
                </View>
            )}

            {/* Countdown + instruction (recording) */}
            {isRecording && (
                <>
                    <Text style={styles.countdown}>{countdown}s</Text>
                    <View style={styles.instructionBox}>
                        <Text style={styles.instructionText}>{INSTRUCTIONS[instructionIdx]}</Text>
                    </View>
                    <View style={styles.recDot} />
                </>
            )}

            {/* Bouton bas */}
            <View style={styles.bottomBar}>
                {!isRecording ? (
                    <TouchableOpacity
                        style={[styles.startBtn, !canStart && styles.startBtnOff]}
                        onPress={startRecording}
                        disabled={!canStart}
                        activeOpacity={0.85}
                    >
                        <Text style={[styles.startBtnText, !canStart && { color: '#555' }]}>
                            {canStart ? '▶  Démarrer la vérification' : "Centrez votre visage d'abord"}
                        </Text>
                    </TouchableOpacity>
                ) : (
                    <View style={styles.recIndicator}>
                        <View style={styles.recIndicatorDot} />
                        <Text style={styles.recIndicatorText}>Enregistrement en cours...</Text>
                    </View>
                )}
            </View>
        </View>
    );
};

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    center:    { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000', padding: 32 },
    safeWhite: { flex: 1, backgroundColor: '#fff' },

    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.72)' },
    oval: { position: 'absolute', borderWidth: 2.5, borderRadius: 999 },

    arrowWrap: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
    arrow:     { fontSize: 60, fontWeight: 'bold' },

    headerRow: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingTop: 16, zIndex: 10,
    },
    whiteHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        padding: 16, backgroundColor: '#fff',
    },
    backBtn:         { padding: 8 },
    headerTitle:     { color: '#fff', fontSize: 17, fontFamily: 'Inter-Bold' },
    whiteHeaderTitle:{ color: '#0F172A', fontSize: 17, fontFamily: 'Inter-Bold' },

    badge: {
        position: 'absolute', alignSelf: 'center', bottom: 160,
        flexDirection: 'row', alignItems: 'center', gap: 7,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 18, paddingVertical: 10,
        borderRadius: 24, borderWidth: 1.5,
    },
    badgeDot: { width: 8, height: 8, borderRadius: 4 },
    badgeMsg: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    stepsRow: {
        position: 'absolute', bottom: 210, alignSelf: 'center',
        flexDirection: 'row', gap: 24,
    },
    stepItem:  { alignItems: 'center', gap: 4 },
    stepDot:   { width: 10, height: 10, borderRadius: 5, backgroundColor: '#334155' },
    stepLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontFamily: 'Inter-Medium' },

    progressBarWrap: {
        position: 'absolute', bottom: 112, alignSelf: 'center',
        width: '70%', height: 6,
        backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 3, overflow: 'hidden',
    },
    progressBarFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 3 },

    countdown: {
        position: 'absolute', top: 80, alignSelf: 'center',
        color: '#00E5FF', fontSize: 40, fontWeight: 'bold',
    },
    instructionBox: {
        position: 'absolute', bottom: 160, alignSelf: 'center',
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14, maxWidth: '80%',
    },
    instructionText: { color: '#fff', fontSize: 16, textAlign: 'center', fontFamily: 'Inter-Medium' },

    recDot: {
        position: 'absolute', top: 90, right: 30,
        width: 14, height: 14, borderRadius: 7, backgroundColor: '#EF4444',
    },

    bottomBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 24, paddingBottom: 44, paddingTop: 20,
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    startBtn:     { backgroundColor: '#00FF88', borderRadius: 16, padding: 18, alignItems: 'center' },
    startBtnOff:  { backgroundColor: '#1e1e1e' },
    startBtnText: { color: '#000', fontFamily: 'Inter-Bold', fontSize: 17 },
    recIndicator: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 10, paddingVertical: 18,
    },
    recIndicatorDot:  { width: 14, height: 14, borderRadius: 7, backgroundColor: '#EF4444' },
    recIndicatorText: { color: '#fff', fontFamily: 'Inter-SemiBold', fontSize: 16 },

    confirmContainer: { flex: 1, backgroundColor: '#fff', padding: 24, justifyContent: 'center' },
    successCard: {
        alignItems: 'center', backgroundColor: '#F0FDF4',
        borderRadius: 20, padding: 32, marginBottom: 24,
        borderWidth: 1, borderColor: '#BBF7D0',
    },
    successTitle: { fontSize: 22, fontFamily: 'Inter-Bold', color: '#0F172A', marginTop: 16, marginBottom: 8 },
    successSub:   { fontSize: 14, fontFamily: 'Inter-Regular', color: '#475569', textAlign: 'center', lineHeight: 22 },
    btnRow:       { flexDirection: 'row', gap: 12 },
    retakeBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 14, gap: 8, paddingVertical: 16,
    },
    retakeText:    { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    submitBtn:     { flex: 1, backgroundColor: '#10B981', borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
    submitBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 15 },

    loadingTitle: { fontSize: 20, fontFamily: 'Inter-Bold', color: '#0F172A', marginTop: 24, marginBottom: 8 },
    loadingSub:   { fontSize: 14, fontFamily: 'Inter-Regular', color: '#64748B', textAlign: 'center', marginBottom: 32 },
    progressTrack: { width: '85%', height: 8, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' },
    progressFill:  { height: '100%', backgroundColor: '#10B981', borderRadius: 4 },
    progressPct:   { marginTop: 8, color: '#64748B', fontFamily: 'Inter-Medium', fontSize: 13 },

    errorBox:  { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 16 },
    errorText: { color: '#7F1D1D', fontSize: 13 },

    permTitle:   { color: '#fff', fontSize: 20, fontFamily: 'Inter-Bold', marginBottom: 12, textAlign: 'center' },
    permSub:     { color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
    permBtn:     { backgroundColor: '#10B981', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14 },
    permBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
