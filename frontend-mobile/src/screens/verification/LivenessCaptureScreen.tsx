// screens/verification/LivenessCaptureScreen.tsx
// SDK 54 — Version ultra-stable pour éviter "recording stopped before data"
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

const { width: W, height: H } = Dimensions.get('window');
const OVAL_W    = W * 0.62;
const OVAL_H    = OVAL_W * 1.38;
const OVAL_TOP  = (H - OVAL_H) / 2 - 30;
const OVAL_LEFT = (W - OVAL_W) / 2;

const RECORD_DURATION_MS = 4500;

// Ratios détection
const CX_RATIO   = 0.5;
const CY_RATIO   = (H / 2 - 30) / H;
const TOL_X      = (OVAL_W * 0.30) / W;
const TOL_Y      = (OVAL_H * 0.35) / H;
const MIN_FACE_H = (OVAL_H * 0.40) / H;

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

const STATUS_CFG: Record<FaceStatus, { color: string; msg: string; arrow?: string }> = {
    no_face:   { color: '#FF3B30', msg: 'Aucun visage détecté' },
    too_far:   { color: '#FF9500', msg: 'Rapprochez-vous' },
    too_left:  { color: '#FF9500', msg: 'Déplacez-vous à droite', arrow: '→' },
    too_right: { color: '#FF9500', msg: 'Déplacez-vous à gauche', arrow: '←' },
    too_high:  { color: '#FF9500', msg: 'Descendez un peu',       arrow: '↓' },
    too_low:   { color: '#FF9500', msg: 'Montez un peu',          arrow: '↑' },
    centered:  { color: '#00FF88', msg: 'Parfait ! Restez immobile' },
};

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
    const navigation = useNavigation<NavProp>();
    const route      = useRoute<any>();
    const { cinRectoUri, cinVersoUri, role } = route.params || {};
    const { submit, step: submitStep, progress, error: submitError } = useVerificationV2(role || 'passenger');
    
    const [camPerm, requestCamPerm] = useCameraPermissions();
    const [micPerm, requestMicPerm] = useMicrophonePermissions();

    const [cameraMode, setCameraMode] = useState<CameraMode>('picture');
    const cameraRef = useRef<CameraView>(null);

    const faceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const progressAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim    = useRef(new Animated.Value(1)).current;

    const pendingRecordRef = useRef(false);
    const isAnalysingRef   = useRef(false); // Verrou pour éviter conflit photo/vidéo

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

    useEffect(() => {
        if (faceStatus === 'centered') {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.05, duration: 600, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1,    duration: 600, useNativeDriver: true }),
                ])
            ).start();
        } else { pulseAnim.stopAnimation(); pulseAnim.setValue(1); }
    }, [faceStatus]);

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
            if (active) faceTimerRef.current = setTimeout(loop, 600);
        };
        faceTimerRef.current = setTimeout(loop, 800);
        return () => { active = false; if (faceTimerRef.current) clearTimeout(faceTimerRef.current); };
    }, [screenState, cameraMode, analyseFace]);

    const doRecord = useCallback(() => {
        if (!cameraRef.current) return;
        pendingRecordRef.current = false;

        Animated.timing(progressAnim, { toValue: 1, duration: RECORD_DURATION_MS, useNativeDriver: false }).start();

        let si = 0; let cd = 4;
        stepTimerRef.current = setInterval(() => {
            si = Math.min(si + 1, INSTRUCTIONS.length - 1);
            cd = Math.max(cd - 1, cd > 0 ? 0 : 0); // avoid negative
            setInstructionIdx(si);
            setCountdown(Math.max(0, cd - 1));
            cd--;
        }, 1000);

        cameraRef.current
            .recordAsync({ 
                maxDuration: (RECORD_DURATION_MS + 800) / 1000,
            })
            .then((video) => {
                if (stepTimerRef.current) clearInterval(stepTimerRef.current);
                if (video?.uri) {
                    setVideoUri(video.uri);
                    setScreenState('success');
                } else {
                    setErrorMsg('Échec de la capture vidéo.');
                    setScreenState('error');
                }
            })
            .catch((err: Error) => {
                if (stepTimerRef.current) clearInterval(stepTimerRef.current);
                setErrorMsg(err.message);
                setScreenState('error');
            });
    }, [progressAnim]);

    const handleCameraReady = useCallback(() => {
        if (pendingRecordRef.current) {
            // Délai long (1.2s) pour stabilisation complète sur Android lent
            setTimeout(doRecord, 1200);
        }
    }, [doRecord]);

    const startRecording = useCallback(() => {
        if (screenState !== 'intro') return;
        if (faceTimerRef.current) clearTimeout(faceTimerRef.current);

        setScreenState('recording');
        setFaceStatus('no_face');
        setInstructionIdx(0);
        setCountdown(4);
        progressAnim.setValue(0);
        pendingRecordRef.current = true;

        // Attendre que toute analyse photo en cours soit terminée avant de switcher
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
            navigation.navigate('VerificationPending');
        } catch (e: any) {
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
            <SafeAreaView style={styles.center}>
                <Text style={styles.permTitle}>Accès requis</Text>
                <TouchableOpacity style={styles.permBtn} onPress={() => { requestCamPerm(); requestMicPerm(); }}>
                    <Text style={styles.permBtnText}>Autoriser Caméra & Micro</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    if (screenState === 'processing' || submitStep === 'uploading' || submitStep === 'processing') {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: '#fff' }]}>
                <ActivityIndicator size="large" color="#10B981" />
                <Text style={styles.loadingTitle}>Analyse en cours...</Text>
                <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` as any }]} /></View>
            </SafeAreaView>
        );
    }

    if (screenState === 'success' && videoUri) {
        return (
            <SafeAreaView style={styles.safeWhite}>
                <View style={styles.confirmContainer}>
                    <CheckCircle2 color="#10B981" size={56} />
                    <Text style={styles.successTitle}>Vidéo capturée !</Text>
                    <View style={styles.btnRow}>
                        <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake}><Text>Reprendre</Text></TouchableOpacity>
                        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}><Text style={{color:'#fff'}}>Envoyer</Text></TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    if (screenState === 'error') {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: '#fff' }]}>
                <Text style={{color:'red', fontWeight:'bold'}}>Erreur : {errorMsg}</Text>
                <TouchableOpacity style={styles.permBtn} onPress={handleRetake}><Text style={{color:'#fff'}}>Réessayer</Text></TouchableOpacity>
            </SafeAreaView>
        );
    }

    return (
        <View style={styles.container}>
            <CameraView
                key={cameraMode}
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
                mode={cameraMode}
                mute={true} // Stabilise certains Android en évitant l'init micro complexe
                onCameraReady={handleCameraReady}
            />
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={[styles.band, { top: 0, height: OVAL_TOP }]} />
                <View style={[styles.band, { top: OVAL_TOP + OVAL_H, bottom: 0 }]} />
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, left: 0, width: OVAL_LEFT }]} />
                <View style={[styles.band, { top: OVAL_TOP, height: OVAL_H, right: 0, width: OVAL_LEFT }]} />
            </View>
            <Animated.View pointerEvents="none" style={[styles.oval, { width: OVAL_W, height: OVAL_H, top: OVAL_TOP, left: OVAL_LEFT, borderColor: STATUS_CFG[faceStatus].color, transform: [{ scale: pulseAnim }] }]} />
            <SafeAreaView style={styles.headerRow}><TouchableOpacity onPress={() => navigation.goBack()}><ChevronLeft color="#fff" size={28} /></TouchableOpacity></SafeAreaView>
            <View style={styles.badge}><Text style={{color: STATUS_CFG[faceStatus].color}}>{STATUS_CFG[faceStatus].msg}</Text></View>
            {screenState === 'recording' && (
                <>
                    <View style={styles.progressBarWrap}><Animated.View style={[styles.progressBarFill, { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
                    <Text style={styles.countdown}>{countdown}s</Text>
                    <View style={styles.instructionBox}><Text style={styles.instructionText}>{INSTRUCTIONS[instructionIdx]}</Text></View>
                </>
            )}
            <View style={styles.bottomBar}>
                {screenState !== 'recording' ? (
                    <TouchableOpacity style={[styles.startBtn, faceStatus !== 'centered' && styles.startBtnOff]} onPress={startRecording} disabled={faceStatus !== 'centered'}>
                        <Text style={styles.startBtnText}>{faceStatus === 'centered' ? '▶ Démarrer' : 'Centrez votre visage'}</Text>
                    </TouchableOpacity>
                ) : <Text style={{color: '#fff', textAlign: 'center'}}>Enregistrement...</Text>}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    center:    { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000', padding: 32 },
    safeWhite: { flex: 1, backgroundColor: '#fff' },
    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.7)' },
    oval: { position: 'absolute', borderWidth: 2.5, borderRadius: 999 },
    headerRow: { position: 'absolute', top: 0, left: 16, paddingTop: 16, zIndex: 10 },
    badge: { position: 'absolute', alignSelf: 'center', bottom: 160, backgroundColor: 'rgba(0,0,0,0.8)', padding: 12, borderRadius: 20 },
    progressBarWrap: { position: 'absolute', bottom: 110, alignSelf: 'center', width: '70%', height: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 3, overflow: 'hidden' },
    progressBarFill: { height: '100%', backgroundColor: '#10B981' },
    countdown: { position: 'absolute', top: 80, alignSelf: 'center', color: '#00E5FF', fontSize: 32, fontWeight: 'bold' },
    instructionBox: { position: 'absolute', bottom: 170, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.8)', padding: 12, borderRadius: 12 },
    instructionText: { color: '#fff', fontSize: 15, textAlign: 'center' },
    bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 24, paddingBottom: 40, backgroundColor: 'rgba(0,0,0,0.8)' },
    startBtn: { backgroundColor: '#00FF88', borderRadius: 12, padding: 16, alignItems: 'center' },
    startBtnOff: { backgroundColor: '#333' },
    startBtnText: { color: '#000', fontWeight: 'bold', fontSize: 16 },
    confirmContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    successTitle: { fontSize: 20, fontWeight: 'bold', marginVertical: 16 },
    btnRow: { flexDirection: 'row', gap: 12, marginTop: 24 },
    retakeBtn: { padding: 16, borderWidth: 1, borderColor: '#ccc', borderRadius: 12 },
    submitBtn: { padding: 16, backgroundColor: '#10B981', borderRadius: 12 },
    progressTrack: { width: '80%', height: 8, backgroundColor: '#eee', borderRadius: 4, marginTop: 20 },
    progressFill: { height: '100%', backgroundColor: '#10B981' },
    loadingTitle: { marginTop: 16, fontSize: 16, fontWeight: '600' },
    permTitle: { color: '#fff', fontSize: 18, marginBottom: 20 },
    permBtn: { backgroundColor: '#10B981', padding: 16, borderRadius: 12 },
    permBtnText: { color: '#fff', fontWeight: 'bold' },
});
