// screens/verification/LivenessCaptureScreen.tsx
// SDK 54 — expo-face-detector (detectFacesAsync) + recordAsync pattern
//
// ARCHITECTURE : On utilise une seule CameraView.
// - Phase intro    : mode="picture", polling detectFacesAsync sur captures légères
// - Phase record   : mode="video",  stopRecording après RECORD_DURATION_MS
// On switche le mode via useState<'picture' | 'video'> (deux renders distincts).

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
const OVAL_W = W * 0.62;
const OVAL_H = OVAL_W * 1.38;
const OVAL_TOP = (H - OVAL_H) / 2 - 30;   // oval y-offset from top
const OVAL_LEFT = (W - OVAL_W) / 2;

const RECORD_DURATION_MS = 4300;

// ── Ratios de détection dérivés de la position EXACTE de l'ovale à l'écran ──
// L'ovale est centré en X et décalé de -30dp en Y.
// On calcule des RATIOS proportionnels (0..1) pour convertir
// dans l'espace pixels de l'image capturée.
//
//  Centre X de l'ovale = W / 2                    → ratio X = 0.5
//  Centre Y de l'ovale = OVAL_TOP + OVAL_H / 2
//                      = (H - OVAL_H)/2 - 30 + OVAL_H/2
//                      = H/2 - 30
//                      → ratio Y = (H/2 - 30) / H
//
//  Largeur du couloir autorisé (de chaque coté) = OVAL_W * 0.30 / 2
//  Hauteur du couloir autorisé (haut+bas)        = OVAL_H * 0.35 / 2
//  Taille minimale du visage                      = OVAL_H * 0.40
const CX_RATIO   = 0.5;                                  // toujours centre X
const CY_RATIO   = (H / 2 - 30) / H;                    // ≈ 0.464 selon l'écran
const TOL_X      = (OVAL_W * 0.30) / W;                  // tolérance X (ratio écran)
const TOL_Y      = (OVAL_H * 0.35) / H;                  // tolérance Y (ratio écran)
const MIN_FACE_H = (OVAL_H * 0.40) / H;                  // % de H pour "trop loin"

const INSTRUCTIONS = [
    'Regardez droit vers la caméra',
    'Tournez légèrement la tête à droite',
    'Clignez des yeux lentement',
    'Souriez naturellement',
];

// ── Types ─────────────────────────────────────────────────────────────────────
type FaceStatus = 'no_face' | 'too_far' | 'too_left' | 'too_right' | 'too_high' | 'too_low' | 'centered';
type ScreenState = 'intro' | 'recording' | 'processing' | 'success' | 'error';
type NavProp = NativeStackNavigationProp<any>;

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

// ── Helper — classify face within frame ─────────────────────────────────────
// detectFacesAsync retourne des coordonnées en PIXELS IMAGE (ex: 1920×1080).
// On convertit la position de l'ovale (en dp écran) en ratios 0..1
// puis on les applique aux dimensions de l'image pour être en phase
// avec ce que l'utilisateur voit à l'écran.
function classifyFace(
    face: FaceDetector.FaceFeature,
    imgW: number,
    imgH: number,
): FaceStatus {
    const { bounds } = face;
    const faceH = bounds.size.height;
    // Centre du visage en pixels image
    const fx = bounds.origin.x + bounds.size.width  / 2;
    const fy = bounds.origin.y + bounds.size.height / 2;

    // Centre cible de l'ovale converti en pixels image
    const cx = imgW * CX_RATIO;                 // = imgW / 2 (toujours)
    const cy = imgH * CY_RATIO;                 // ex: 1080 * 0.464 = 501 px

    // Seuils dérivés des ratios de l'ovale
    const tolX     = imgW * TOL_X;              // couloir horizontal autorisé
    const tolY     = imgH * TOL_Y;              // couloir vertical autorisé
    const minFaceH = imgH * MIN_FACE_H;         // taille minimale du visage

    if (faceH < minFaceH)          return 'too_far';
    if (fx < cx - tolX)            return 'too_left';
    if (fx > cx + tolX)            return 'too_right';
    if (fy < cy - tolY)            return 'too_high';
    if (fy > cy + tolY)            return 'too_low';
    return 'centered';
}


// ═══════════════════════════════════════════════════════════════════════════════
// LivenessCaptureScreen
// ═══════════════════════════════════════════════════════════════════════════════
export const LivenessCaptureScreen = () => {
    const navigation   = useNavigation<NavProp>();
    const route        = useRoute<any>();
    const { cinRectoUri, cinVersoUri, role } = route.params || {};

    const { submit, step: submitStep, progress, error: submitError } =
        useVerificationV2(role || 'passenger');

    // ── Permissions (SDK 54 requires BOTH for video) ─────────────────────────
    const [camPerm, requestCamPerm] = useCameraPermissions();
    const [micPerm, requestMicPerm] = useMicrophonePermissions();

    // ── Camera mode : 'picture' during intro, 'video' during recording ───────
    const [cameraMode, setCameraMode] = useState<'picture' | 'video'>('picture');

    const cameraRef = useRef<CameraView>(null);

    // ── Timers / intervals ───────────────────────────────────────────────────
    const faceTimerRef   = useRef<ReturnType<typeof setTimeout>  | null>(null);
    const stopTimerRef   = useRef<ReturnType<typeof setTimeout>  | null>(null);
    const stepTimerRef   = useRef<ReturnType<typeof setInterval> | null>(null);

    // Flag : recordAsync à lancer dès que la caméra video est prête (onCameraReady)
    const pendingRecordRef = useRef(false);

    // ── Animations ───────────────────────────────────────────────────────────
    const progressAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim    = useRef(new Animated.Value(1)).current;

    // ── State ────────────────────────────────────────────────────────────────
    const [screenState,    setScreenState]    = useState<ScreenState>('intro');
    const [faceStatus,     setFaceStatus]     = useState<FaceStatus>('no_face');
    const [instructionIdx, setInstructionIdx] = useState(0);
    const [countdown,      setCountdown]      = useState(4);
    const [videoUri,       setVideoUri]       = useState<string | null>(null);
    const [errorMsg,       setErrorMsg]       = useState<string | null>(null);
    const [isSubmitting,   setIsSubmitting]   = useState(false);

    // prevStatus ref to avoid unnecessary re-renders
    const prevStatusRef = useRef<FaceStatus>('no_face');
    const screenStateRef = useRef<ScreenState>('intro');
    useEffect(() => { screenStateRef.current = screenState; }, [screenState]);

    // ── Cleanup on unmount ───────────────────────────────────────────────────
    useEffect(() => {
        return () => {
            if (faceTimerRef.current)  clearTimeout(faceTimerRef.current);
            if (stopTimerRef.current)  clearTimeout(stopTimerRef.current);
            if (stepTimerRef.current)  clearInterval(stepTimerRef.current);
        };
    }, []);

    // ── Pulse animation when centered ────────────────────────────────────────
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

    // ── Face detection loop (only in 'picture' mode / intro) ─────────────────
    const analyseFace = useCallback(async () => {
        if (screenStateRef.current !== 'intro') return;
        if (!cameraRef.current) return;
        try {
            // takePictureAsync valide uniquement en mode picture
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

            const faces = result.faces;
            let next: FaceStatus = 'no_face';
            if (faces.length > 0) {
                // Passer les dimensions réelles de l'image capturée
                // photo.width / photo.height = pixels image (pas dp écran)
                next = classifyFace(faces[0], photo.width, photo.height);
            }
            // Éviter re-render si le status n'a pas changé
            if (next !== prevStatusRef.current) {
                prevStatusRef.current = next;
                setFaceStatus(next);
            }
        } catch (_) { /* silencieux — caméra occupée ou photo ratée */ }
    }, []);

    useEffect(() => {
        // Only run face detection during 'intro' while cameraMode is 'picture'
        if (screenState !== 'intro' || cameraMode !== 'picture') return;

        let active = true;
        const loop = async () => {
            if (!active) return;
            await analyseFace();
            if (active) faceTimerRef.current = setTimeout(loop, 500); // every 500ms
        };
        faceTimerRef.current = setTimeout(loop, 800); // first call delayed a bit
        return () => {
            active = false;
            if (faceTimerRef.current) clearTimeout(faceTimerRef.current);
        };
    }, [screenState, cameraMode, analyseFace]);

    // ── doRecord : appelé dès que la caméra video est prête ─────────────────────
    const doRecord = useCallback(() => {
        if (!cameraRef.current) return;
        pendingRecordRef.current = false;

        // Lancer l'animation de progression
        Animated.timing(progressAnim, {
            toValue: 1,
            duration: RECORD_DURATION_MS,
            useNativeDriver: false,
        }).start();

        // Instruction + countdown
        let si = 0; let cd = 4;
        stepTimerRef.current = setInterval(() => {
            si = Math.min(si + 1, INSTRUCTIONS.length - 1);
            cd = Math.max(cd - 1, 0);
            setInstructionIdx(si);
            setCountdown(cd);
        }, 1000);

        // SDK 54 : pattern .then() obligatoire, PAS await direct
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

        // Auto-stop avec buffer de 500ms
        stopTimerRef.current = setTimeout(() => {
            try { cameraRef.current?.stopRecording(); } catch (_) {}
        }, RECORD_DURATION_MS + 500);
    }, [progressAnim]);

    // ── onCameraReady : déclenché par CameraView après chaque remount ─────────
    // Quand on passe de mode picture → video (key change force remount),
    // onCameraReady confirme que la caméra est initialisée et qu'on peut
    // appeler recordAsync sans risque d'erreur.
    const handleCameraReady = useCallback(() => {
        if (pendingRecordRef.current) {
            // La caméra video est prête — lancer l'enregistrement
            doRecord();
        }
    }, [doRecord]);

    // ── Start recording ───────────────────────────────────────────────────────
    const startRecording = useCallback(() => {
        if (screenState !== 'intro') return;

        // Arrêter le polling facial
        if (faceTimerRef.current) clearTimeout(faceTimerRef.current);

        // Réinitialiser UI
        setScreenState('recording');
        setFaceStatus('no_face');
        setInstructionIdx(0);
        setCountdown(4);
        progressAnim.setValue(0);

        // Signaler qu'on veut enregistrer dès que la caméra video sera ready
        pendingRecordRef.current = true;

        // Changer le mode → force un remount de CameraView → onCameraReady déclenché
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

    // ── Gate: permissions ────────────────────────────────────────────────────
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

    // ── Processing / uploading ────────────────────────────────────────────────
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
                    <View style={[styles.progressFill, { width: `${progress}%` as any }]} />
                </View>
                <Text style={styles.progressPct}>{progress}%</Text>
            </SafeAreaView>
        );
    }

    // ── Success / preview ─────────────────────────────────────────────────────
    if (screenState === 'success' && videoUri) {
        return (
            <SafeAreaView style={[styles.safeWhite]}>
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
                            Les 4 secondes ont été capturées avec succès.{'\n'}Prêt(e) à envoyer pour analyse ?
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

    // ── Error state ────────────────────────────────────────────────────────────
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

    // ── Intro + Recording (camera view) ───────────────────────────────────────
    const cfg = STATUS_CFG[faceStatus];
    const isRecording = screenState === 'recording';
    const canStart = faceStatus === 'centered' && !isRecording;

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#000" />

            {/*
              CameraView. The key prop forces a full unmount+remount when
              cameraMode changes, which is required by SDK 54 to switch
              between picture and video modes cleanly.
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


            {/* Dark overlay: top / left / right / bottom bands around oval */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                {/* top */}
                <View style={[styles.band, { top: 0, height: OVAL_TOP }]} />
                {/* bottom */}
                <View style={[styles.band, { top: OVAL_TOP + OVAL_H, bottom: 0 }]} />
                {/* left */}
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, left: 0, width: OVAL_LEFT }]} />
                {/* right */}
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, right: 0, width: OVAL_LEFT }]} />
            </View>

            {/* Oval border — pulsing green when centered */}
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

            {/* Directional arrow inside oval */}
            {cfg.arrow && (
                <View style={[styles.arrowWrap, { top: OVAL_TOP, left: OVAL_LEFT, width: OVAL_W, height: OVAL_H }]}>
                    <Text style={[styles.arrow, { color: cfg.color }]}>{cfg.arrow}</Text>
                </View>
            )}

            {/* ── Header ── */}
            <SafeAreaView style={styles.headerRow}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ChevronLeft color="#fff" size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Vérification de vie</Text>
                <View style={{ width: 40 }} />
            </SafeAreaView>

            {/* ── Status badge ── */}
            <View style={[styles.badge, { borderColor: cfg.color + '55' }]}>
                <View style={[styles.badgeDot, { backgroundColor: cfg.color }]} />
                <Text style={[styles.badgeMsg, { color: cfg.color }]}>{cfg.msg}</Text>
            </View>

            {/* ── Step indicators (intro only) ── */}
            {!isRecording && (
                <View style={styles.stepsRow}>
                    {['Visage', 'Distance', 'Centrage'].map((label, i) => {
                        const done =
                            (i === 0 && faceStatus !== 'no_face') ||
                            (i === 1 && (faceStatus === 'centered' || faceStatus === 'too_left' || faceStatus === 'too_right' || faceStatus === 'too_high' || faceStatus === 'too_low')) ||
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

            {/* ── Recording: progress bar ── */}
            {isRecording && (
                <View style={styles.progressBarWrap}>
                    <Animated.View style={[styles.progressBarFill, {
                        width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                    }]} />
                </View>
            )}

            {/* ── Recording: countdown + instruction ── */}
            {isRecording && (
                <>
                    <Text style={styles.countdown}>{countdown}s</Text>
                    <View style={styles.instructionBox}>
                        <Text style={styles.instructionText}>{INSTRUCTIONS[instructionIdx]}</Text>
                    </View>
                    <View style={styles.recDot} />
                </>
            )}

            {/* ── Bottom bar ── */}
            <View style={styles.bottomBar}>
                {!isRecording ? (
                    <TouchableOpacity
                        style={[styles.startBtn, !canStart && styles.startBtnOff]}
                        onPress={startRecording}
                        disabled={!canStart}
                        activeOpacity={0.85}
                    >
                        <Text style={[styles.startBtnText, !canStart && { color: '#555' }]}>
                            {canStart ? '▶  Démarrer la vérification' : 'Centrez votre visage d\'abord'}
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

    // Overlay bands
    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.72)' },

    // Oval
    oval: { position: 'absolute', borderWidth: 2.5, borderRadius: 999 },

    // Arrow
    arrowWrap: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
    arrow:     { fontSize: 60, fontWeight: 'bold' },

    // Header
    headerRow: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 16, zIndex: 10,
    },
    whiteHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        padding: 16, backgroundColor: '#fff',
    },
    backBtn: { padding: 8 },
    headerTitle: { color: '#fff', fontSize: 17, fontFamily: 'Inter-Bold' },
    whiteHeaderTitle: { color: '#0F172A', fontSize: 17, fontFamily: 'Inter-Bold' },

    // Status badge
    badge: {
        position: 'absolute', alignSelf: 'center',
        bottom: 160,
        flexDirection: 'row', alignItems: 'center', gap: 7,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 18, paddingVertical: 10,
        borderRadius: 24, borderWidth: 1.5,
    },
    badgeDot: { width: 8, height: 8, borderRadius: 4 },
    badgeMsg:  { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    // Step indicators
    stepsRow: {
        position: 'absolute', bottom: 210, alignSelf: 'center',
        flexDirection: 'row', gap: 24,
    },
    stepItem:  { alignItems: 'center', gap: 4 },
    stepDot:   { width: 10, height: 10, borderRadius: 5, backgroundColor: '#334155' },
    stepLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontFamily: 'Inter-Medium' },

    // Progress bar
    progressBarWrap: {
        position: 'absolute', bottom: 112, alignSelf: 'center',
        width: '70%', height: 6,
        backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 3, overflow: 'hidden',
    },
    progressBarFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 3 },

    // Countdown / instruction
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

    // Rec dot
    recDot: {
        position: 'absolute', top: 90, right: 30,
        width: 14, height: 14, borderRadius: 7, backgroundColor: '#EF4444',
    },

    // Bottom bar
    bottomBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 24, paddingBottom: 44, paddingTop: 20,
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    startBtn:    { backgroundColor: '#00FF88', borderRadius: 16, padding: 18, alignItems: 'center' },
    startBtnOff: { backgroundColor: '#1e1e1e' },
    startBtnText: { color: '#000', fontFamily: 'Inter-Bold', fontSize: 17 },
    recIndicator: {
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'center', gap: 10, paddingVertical: 18,
    },
    recIndicatorDot:  { width: 14, height: 14, borderRadius: 7, backgroundColor: '#EF4444' },
    recIndicatorText: { color: '#fff', fontFamily: 'Inter-SemiBold', fontSize: 16 },

    // Success / confirm state
    confirmContainer: { flex: 1, backgroundColor: '#fff', padding: 24, justifyContent: 'center' },
    successCard: {
        alignItems: 'center', backgroundColor: '#F0FDF4',
        borderRadius: 20, padding: 32, marginBottom: 24,
        borderWidth: 1, borderColor: '#BBF7D0',
    },
    successTitle: { fontSize: 22, fontFamily: 'Inter-Bold', color: '#0F172A', marginTop: 16, marginBottom: 8 },
    successSub:   { fontSize: 14, fontFamily: 'Inter-Regular', color: '#475569', textAlign: 'center', lineHeight: 22 },
    btnRow:   { flexDirection: 'row', gap: 12 },
    retakeBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 14, gap: 8, paddingVertical: 16,
    },
    retakeText:    { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    submitBtn:     { flex: 1, backgroundColor: '#10B981', borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
    submitBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 15 },

    // Loading / processing
    loadingTitle: { fontSize: 20, fontFamily: 'Inter-Bold', color: '#0F172A', marginTop: 24, marginBottom: 8 },
    loadingSub:   { fontSize: 14, fontFamily: 'Inter-Regular', color: '#64748B', textAlign: 'center', marginBottom: 32 },
    progressTrack: { width: '85%', height: 8, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' },
    progressFill:  { height: '100%', backgroundColor: '#10B981', borderRadius: 4 },
    progressPct:   { marginTop: 8, color: '#64748B', fontFamily: 'Inter-Medium', fontSize: 13 },

    // Error / permission
    errorBox:  { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 16 },
    errorText: { color: '#7F1D1D', fontSize: 13 },
    permTitle: { color: '#fff', fontSize: 20, fontFamily: 'Inter-Bold', marginBottom: 12, textAlign: 'center' },
    permSub:   { color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
    permBtn:   { backgroundColor: '#10B981', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14 },
    permBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
