// screens/verification/IDCardCaptureScreen.tsx
// SDK 54 — CameraView (picture, défaut) + detectFacesAsync polling 800ms
// Pas de onFacesDetected (supprimé SDK 54) — seul detectFacesAsync est valide
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Dimensions, SafeAreaView, Image, Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FaceDetector from 'expo-face-detector';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';

// ── Dimensions & Frame ─────────────────────────────────────────────────────────
const { width: W, height: H } = Dimensions.get('window');

// CIN algérienne ISO 7810 ID-1 : 85.6 mm × 54 mm
const FRAME_W    = W * 0.85;
const FRAME_H    = FRAME_W * (54 / 85.6);   // ≈ 0.6308
const FRAME_TOP  = (H - FRAME_H) / 2 - 20;
const FRAME_LEFT = (W - FRAME_W) / 2;

// ── Types ──────────────────────────────────────────────────────────────────────
// CombinedStatus = seule source de vérité affichée à l'utilisateur
type CombinedStatus = 'idle' | 'no_face' | 'good';

// Pour le recto on affiche "idle" → instruction / "no_face" → alerte / "good" → capture
// Pour le verso on force "good" directement (pas de photo sur le dos de la CIN)

type ScreenMode = 'capture' | 'preview';
type NavProp    = NativeStackNavigationProp<any>;

// ── Status display config ──────────────────────────────────────────────────────
const STATUS_CFG: Record<CombinedStatus, { color: string; msg: string }> = {
    idle:    { color: '#FFFFFF', msg: '' },                          // message overridden below
    no_face: { color: '#FF3B30', msg: 'Visage non détecté sur la CIN' },
    good:    { color: '#00FF88', msg: 'Parfait — appuyez pour capturer' },
};

// ═══════════════════════════════════════════════════════════════════════════════
// IDCardCaptureScreen
// ═══════════════════════════════════════════════════════════════════════════════
export const IDCardCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();

    const [step,        setStep]       = useState<'front' | 'back'>('front');
    const [screenMode,  setScreenMode] = useState<ScreenMode>('capture');
    const [status,      setStatus]     = useState<CombinedStatus>('idle');
    const [frontUri,    setFrontUri]   = useState<string | null>(null);
    const [previewUri,  setPreviewUri] = useState<string | null>(null);
    const [isCapturing, setIsCapturing] = useState(false);

    const cameraRef    = useRef<CameraView>(null);
    const isMountedRef = useRef(true);          // prevent setState after unmount
    const isPollingRef = useRef(false);         // prevent concurrent detectFacesAsync calls
    const prevStatus   = useRef<CombinedStatus>('idle'); // avoid useless re-renders

    const user        = useAuthStore(state => state.user);
    const role        = user?.role || 'passenger';
    const totalSteps  = role === 'driver' ? 2 : 1;

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    // ── Polling : detectFacesAsync toutes les 800ms ───────────────────────────
    useEffect(() => {
        // Verso : aucun visage attendu → toujours autoriser la capture
        if (step === 'back') {
            prevStatus.current = 'good';
            setStatus('good');
            return;
        }

        // Pause pendant la capture ou en mode preview
        if (screenMode !== 'capture' || isCapturing) return;

        // Reset au démarrage
        prevStatus.current = 'idle';
        setStatus('idle');

        let active = true;  // flag local pour ce cycle de l'effect

        const detectFace = async () => {
            // Guards
            if (!active || isPollingRef.current) return;
            if (!cameraRef.current || !isMountedRef.current) return;
            if (isCapturing || screenMode !== 'capture') return;

            isPollingRef.current = true;
            try {
                // Étape 1 : capture légère (basse qualité = rapide)
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.1,
                    base64: false,
                    skipProcessing: true,
                });

                if (!photo || !active || !isMountedRef.current) return;

                // Étape 2 : détection visage locale (expo-face-detector)
                const result = await FaceDetector.detectFacesAsync(photo.uri, {
                    mode:               FaceDetector.FaceDetectorMode.fast,
                    detectLandmarks:    FaceDetector.FaceDetectorLandmarks.none,
                    runClassifications: FaceDetector.FaceDetectorClassifications.none,
                });

                if (!active || !isMountedRef.current) return;

                // Étape 3 : mettre à jour le status — éviter re-render inutile
                const next: CombinedStatus = result.faces.length > 0 ? 'good' : 'no_face';
                if (next !== prevStatus.current) {
                    prevStatus.current = next;
                    setStatus(next);
                }
            } catch (_) {
                // Silencieux — caméra occupée ou photo ratée
            } finally {
                isPollingRef.current = false;
            }
        };

        // Lancement avec délai initial pour laisser la caméra s'initialiser
        const initialDelay = setTimeout(detectFace, 600);
        const interval     = setInterval(detectFace, 800);

        return () => {
            active = false;
            clearTimeout(initialDelay);
            clearInterval(interval);
            isPollingRef.current = false;
        };
    }, [step, screenMode, isCapturing]);

    // ── Capture finale ────────────────────────────────────────────────────────
    const capture = useCallback(async () => {
        if (!cameraRef.current || isCapturing) return;
        // Recto : bloquer si pas de visage détecté
        if (step === 'front' && status !== 'good') return;

        setIsCapturing(true);
        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.92,
                base64: false,
                skipProcessing: false,  // traitement complet pour meilleure qualité
                exif: true,
            });
            if (photo && isMountedRef.current) {
                setPreviewUri(photo.uri);
                setScreenMode('preview');
            }
        } catch {
            Alert.alert('Erreur', 'Impossible de capturer la photo. Réessayez.');
        } finally {
            if (isMountedRef.current) setIsCapturing(false);
        }
    }, [isCapturing, status, step]);

    // ── Retake ────────────────────────────────────────────────────────────────
    const retake = useCallback(() => {
        setPreviewUri(null);
        setScreenMode('capture');
        prevStatus.current = 'idle';
        setStatus('idle');
    }, []);

    // ── Confirm ───────────────────────────────────────────────────────────────
    const confirm = useCallback(() => {
        if (step === 'front') {
            const rectoUri = previewUri!;
            setFrontUri(rectoUri);
            setPreviewUri(null);

            if (role === 'driver') {
                // Conducteur : passer au verso
                setStep('back');
                setScreenMode('capture');
                prevStatus.current = 'idle';
                setStatus('idle');
            } else {
                // Passager : directement vers LivenessCapture (pas de verso)
                navigation.navigate('LivenessCapture', {
                    cinRectoUri: rectoUri,
                    cinVersoUri: null,
                    role,
                });
            }
        } else {
            // Conducteur : verso confirmé → LivenessCapture avec les deux URIs
            navigation.navigate('LivenessCapture', {
                cinRectoUri: frontUri!,
                cinVersoUri: previewUri,
                role,
            });
        }
    }, [step, previewUri, frontUri, navigation, role]);

    // ── Derived UI values ─────────────────────────────────────────────────────
    const cfg        = STATUS_CFG[status];
    const frameColor = status === 'idle'
        ? (step === 'front' ? '#FFFFFF' : '#00FF88')
        : cfg.color;
    const statusMsg  = status === 'idle'
        ? (step === 'front'
            ? 'Placez le RECTO de la CIN dans le cadre'
            : 'Placez le VERSO de la CIN dans le cadre')
        : cfg.msg;
    const canCapture = (step === 'back' || status === 'good') && !isCapturing;
    const stepLabel  = step === 'front' ? 'Recto CIN' : 'Verso CIN';
    const stepNumber = step === 'front' ? `1 / ${totalSteps}` : `2 / ${totalSteps}`;

    // ── Permission gate ───────────────────────────────────────────────────────
    if (!permission?.granted) {
        return (
            <SafeAreaView style={styles.center}>
                <Text style={styles.permTitle}>Permission caméra requise</Text>
                <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
                    <Text style={styles.permBtnText}>Autoriser</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    // ── Preview mode ──────────────────────────────────────────────────────────
    if (screenMode === 'preview' && previewUri) {
        return (
            <View style={styles.root}>
                <SafeAreaView style={styles.previewHeader}>
                    <TouchableOpacity onPress={retake} style={styles.backBtn}>
                        <ChevronLeft color="#fff" size={26} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{stepLabel}</Text>
                    <Text style={styles.headerStep}>{stepNumber}</Text>
                </SafeAreaView>

                <Image
                    source={{ uri: previewUri }}
                    style={styles.previewImage}
                    resizeMode="contain"
                />

                <View style={styles.checklistBox}>
                    <Text style={styles.checklistTitle}>Photo claire et lisible ?</Text>
                    <View style={styles.checklistRow}>
                        <CheckItem label="Carte entière visible" />
                        <CheckItem label="Visage détecté" />
                        <CheckItem label="Texte lisible" />
                        <CheckItem label="Pas de reflet" />
                    </View>
                </View>

                <View style={styles.previewActions}>
                    <TouchableOpacity style={styles.retakeBtn} onPress={retake}>
                        <Text style={styles.retakeBtnText}>↺  Reprendre</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.confirmBtn} onPress={confirm}>
                        <Text style={styles.confirmBtnText}>
                            {step === 'front'
                                ? (role === 'driver' ? 'Confirmer le recto' : 'Confirmer')
                                : 'Confirmer le verso'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // ── Capture mode ──────────────────────────────────────────────────────────
    return (
        <View style={styles.root}>
            {/*
              CameraView SANS mode prop = 'picture' par défaut ✅
              → takePictureAsync valide
              → detectFacesAsync valide sur les URIs capturées
              NE PAS ajouter mode="video" ici
            */}
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
            />

            {/* 4 bandes sombres autour du cadre */}
            <View style={[styles.band, { top: 0, height: FRAME_TOP }]} />
            <View style={[styles.band, { top: FRAME_TOP + FRAME_H, bottom: 0 }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, left: 0, width: FRAME_LEFT }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, right: 0, width: FRAME_LEFT }]} />

            {/* Cadre de la carte */}
            <View style={[styles.frame, {
                width: FRAME_W, height: FRAME_H,
                top: FRAME_TOP, left: FRAME_LEFT,
                borderColor: frameColor,
            }]}>
                <Corner pos="TL" color={frameColor} />
                <Corner pos="TR" color={frameColor} />
                <Corner pos="BL" color={frameColor} />
                <Corner pos="BR" color={frameColor} />

                {/* Zone de visage côté gauche (recto CIN) */}
                {step === 'front' && (
                    <View style={styles.faceHint}>
                        <View style={[styles.faceHintBorder, {
                            borderColor:
                                status === 'good'    ? '#00FF88' :
                                status === 'no_face' ? '#FF3B30' :
                                'rgba(255,255,255,0.35)',
                        }]} />
                        <Text style={[styles.faceHintLabel, {
                            color:
                                status === 'good'    ? '#00FF88' :
                                status === 'no_face' ? '#FF3B30' :
                                'rgba(255,255,255,0.6)',
                        }]}>
                            photo
                        </Text>
                    </View>
                )}
            </View>

            {/* Header (floating) */}
            <SafeAreaView style={styles.headerContainer}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ChevronLeft color="#fff" size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{stepLabel}</Text>
                <Text style={styles.headerStep}>{stepNumber}</Text>
            </SafeAreaView>

            {/* Badge status */}
            <View style={[styles.statusBadge, { borderColor: frameColor + '66' }]}>
                <View style={[styles.statusDot, { backgroundColor: frameColor }]} />
                <Text style={[styles.statusText, { color: frameColor }]}>{statusMsg}</Text>
            </View>

            {/* Conseils */}
            <View style={styles.tipsBox}>
                <Text style={styles.tipsText}>💡 Fond uni · Bonne lumière · Carte à plat</Text>
            </View>

            {/* Bouton capture */}
            <View style={styles.bottomBar}>
                <TouchableOpacity
                    style={[styles.captureBtn, !canCapture && styles.captureBtnOff]}
                    onPress={capture}
                    disabled={!canCapture}
                    activeOpacity={0.85}
                >
                    <Text style={[styles.captureBtnText, !canCapture && { color: '#444' }]}>
                        {isCapturing ? 'Capture...' : '📸  Capturer la carte'}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

// ── Composant : coin de guidage ────────────────────────────────────────────────
function Corner({ pos, color }: { pos: 'TL' | 'TR' | 'BL' | 'BR'; color: string }) {
    const SZ = 20; const T = 3;
    const base: any = { position: 'absolute', width: SZ, height: SZ };
    const posMap: Record<string, any> = {
        TL: { top: -T, left: -T,    borderTopWidth: T,    borderLeftWidth: T,   borderTopLeftRadius: 8 },
        TR: { top: -T, right: -T,   borderTopWidth: T,    borderRightWidth: T,  borderTopRightRadius: 8 },
        BL: { bottom: -T, left: -T, borderBottomWidth: T, borderLeftWidth: T,   borderBottomLeftRadius: 8 },
        BR: { bottom: -T, right: -T,borderBottomWidth: T, borderRightWidth: T,  borderBottomRightRadius: 8 },
    };
    return <View style={[base, posMap[pos], { borderColor: color }]} />;
}

// ── Composant : check item ────────────────────────────────────────────────────
function CheckItem({ label }: { label: string }) {
    return (
        <View style={styles.checkItem}>
            <View style={styles.checkIcon}>
                <Text style={styles.checkIconText}>✓</Text>
            </View>
            <Text style={styles.checkLabel}>{label}</Text>
        </View>
    );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    root:   { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000', padding: 32 },

    // Bandes overlay
    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.70)' },

    // Cadre carte
    frame: { position: 'absolute', borderWidth: 2, borderRadius: 10 },

    // Zone visage (gauche du recto)
    faceHint: {
        position: 'absolute',
        left: 12, top: '10%', bottom: '10%', width: 58,
        alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6,
    },
    faceHintBorder: {
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        borderWidth: 1.5, borderRadius: 6,
    },
    faceHintLabel: { fontSize: 10, fontFamily: 'Inter-Medium' },

    // Header flottant
    headerContainer: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingTop: 16, zIndex: 10,
    },
    previewHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16,
        backgroundColor: '#000',
    },
    backBtn:     { padding: 8 },
    headerTitle: { color: '#fff', fontSize: 17, fontFamily: 'Inter-Bold' },
    headerStep:  { color: '#00C47A', fontSize: 16, fontFamily: 'Inter-Bold' },

    // Badge status
    statusBadge: {
        position: 'absolute', bottom: 142, alignSelf: 'center',
        flexDirection: 'row', alignItems: 'center', gap: 7,
        backgroundColor: 'rgba(0,0,0,0.87)',
        paddingHorizontal: 18, paddingVertical: 10,
        borderRadius: 24, borderWidth: 1.5,
    },
    statusDot:  { width: 8, height: 8, borderRadius: 4 },
    statusText: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    // Conseils
    tipsBox:  { position: 'absolute', bottom: 107, alignSelf: 'center' },
    tipsText: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontFamily: 'Inter-Medium' },

    // Bas de page & bouton
    bottomBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 20, paddingBottom: 44, paddingTop: 20,
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    captureBtn:     { backgroundColor: '#00FF88', borderRadius: 16, padding: 18, alignItems: 'center' },
    captureBtnOff:  { backgroundColor: '#1e1e1e' },
    captureBtnText: { color: '#000', fontFamily: 'Inter-Bold', fontSize: 18 },

    // Preview
    previewImage:   { flex: 1, backgroundColor: '#111' },
    checklistBox:   {
        backgroundColor: '#fff', paddingHorizontal: 20,
        paddingTop: 20, paddingBottom: 12,
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
    },
    checklistTitle: {
        fontSize: 17, fontFamily: 'Inter-Bold', color: '#0F172A',
        marginBottom: 14, textAlign: 'center',
    },
    checklistRow: {
        flexDirection: 'row', justifyContent: 'space-around',
        flexWrap: 'wrap', gap: 8, marginBottom: 4,
    },
    checkItem:     { alignItems: 'center', gap: 6, minWidth: 70 },
    checkIcon:     {
        width: 28, height: 28, borderRadius: 14, backgroundColor: '#10B981',
        justifyContent: 'center', alignItems: 'center',
    },
    checkIconText: { color: '#fff', fontSize: 14, fontFamily: 'Inter-Bold' },
    checkLabel:    {
        fontSize: 11, color: '#64748B', fontFamily: 'Inter-Medium',
        textAlign: 'center', maxWidth: 80,
    },
    previewActions: {
        flexDirection: 'row', gap: 12,
        paddingHorizontal: 20, paddingBottom: 44, paddingTop: 16,
        backgroundColor: '#fff',
    },
    retakeBtn:     {
        flex: 1, borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 16,
        padding: 16, alignItems: 'center', justifyContent: 'center',
    },
    retakeBtnText:  { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    confirmBtn:     { flex: 2, backgroundColor: '#10B981', borderRadius: 16, padding: 16, alignItems: 'center' },
    confirmBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },

    // Permissions
    permTitle:   { color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold', marginBottom: 16 },
    permBtn:     { backgroundColor: '#10B981', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12 },
    permBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
