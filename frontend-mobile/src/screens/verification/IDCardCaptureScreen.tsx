// screens/verification/IDCardCaptureScreen.tsx
// CINScanner — ratio exact 85.6×54mm, 4 overlays, 5 états, role-aware flow
// SDK 54 : CameraView en mode picture (défaut) → takePictureAsync valide
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Dimensions, SafeAreaView, Image, Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { API_URL } from '../../constants/config';

// ── Dimensions ─────────────────────────────────────────────────────────────────
const { width: W, height: H } = Dimensions.get('window');

// CIN algérienne : 85.6 mm × 54 mm (ratio ISO 7810 ID-1)
const FRAME_W  = W * 0.85;
const FRAME_H  = FRAME_W * (54 / 85.6);   // ≈ 0.631
const FRAME_TOP  = (H - FRAME_H) / 2 - 20;
const FRAME_LEFT = (W - FRAME_W) / 2;

// ── Types ──────────────────────────────────────────────────────────────────────
type CardStatus = 'idle' | 'good' | 'too_far' | 'bad_angle' | 'no_card';
type ScreenMode = 'capture' | 'preview';
type NavProp = NativeStackNavigationProp<any>;

// ── Status config ──────────────────────────────────────────────────────────────
const STATUS_CFG: Record<CardStatus, { color: string; msg: string }> = {
    idle:      { color: '#FFFFFF', msg: '' },
    good:      { color: '#00FF88', msg: 'Parfait — appuyez pour capturer' },
    too_far:   { color: '#FF9500', msg: 'Rapprochez la carte' },
    bad_angle: { color: '#FF3B30', msg: 'Tenez la carte bien droite' },
    no_card:   { color: '#FF3B30', msg: 'Aucune carte détectée' },
};

// ═══════════════════════════════════════════════════════════════════════════════
// IDCardCaptureScreen
// ═══════════════════════════════════════════════════════════════════════════════
export const IDCardCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();

    const [step,       setStep]       = useState<'front' | 'back'>('front');
    const [mode,       setMode]       = useState<ScreenMode>('capture');
    const [status,     setStatus]     = useState<CardStatus>('idle');
    const [frontUri,   setFrontUri]   = useState<string | null>(null);
    const [previewUri, setPreviewUri] = useState<string | null>(null);
    const [isCapturing, setIsCapturing] = useState(false);

    const cameraRef = useRef<CameraView>(null);
    const prevStatusRef = useRef<CardStatus>('idle');

    // Role from auth store — drives driver (recto+verso) vs passenger (recto only)
    const user = useAuthStore(state => state.user);
    const role = user?.role || 'passenger';

    // Skip CIN verso for passengers (they only need recto)
    const totalSteps = role === 'driver' ? 2 : 1;

    // ── AI polling — detect face/card on recto ───────────────────────────────
    useEffect(() => {
        // No AI check on verso — always allow capture
        if (step === 'back') {
            setStatus('good');
            prevStatusRef.current = 'good';
            return;
        }
        // Only poll during capture mode when not actively capturing
        if (mode !== 'capture' || isCapturing) return;

        setStatus('idle');
        prevStatusRef.current = 'idle';
        let active = true;

        const poll = async () => {
            if (!active || !cameraRef.current || isCapturing || mode !== 'capture') return;
            try {
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.1,
                    skipProcessing: true,
                });
                if (photo && active) {
                    const fd = new FormData();
                    fd.append('image', {
                        uri: photo.uri, name: 'frame.jpg', type: 'image/jpeg',
                    } as any);

                    const token = useAuthStore.getState().accessToken;
                    const res = await fetch(`${API_URL}/verification/detect-face`, {
                        method: 'POST',
                        headers: { Authorization: `Bearer ${token}` },
                        body: fd,
                    });

                    if (res.ok && active) {
                        const json = await res.json();
                        const r = json.data || json;
                        let next: CardStatus;
                        if (!r.faceDetected)       next = 'no_card';
                        else if (!r.isCentered)    next = 'bad_angle';
                        else if (!r.isCloseEnough) next = 'too_far';
                        else                       next = 'good';

                        if (next !== prevStatusRef.current) {
                            prevStatusRef.current = next;
                            setStatus(next);
                        }
                    }
                }
            } catch (_) { /* silent */ }

            if (active) setTimeout(poll, 1500);
        };

        const t = setTimeout(poll, 800);
        return () => { active = false; clearTimeout(t); };
    }, [step, mode, isCapturing]);

    // ── Capture photo ─────────────────────────────────────────────────────────
    const capture = useCallback(async () => {
        if (!cameraRef.current || isCapturing) return;
        // Recto: require 'good' status. Verso: always allow.
        if (step === 'front' && status !== 'good') return;

        setIsCapturing(true);
        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.95,
                skipProcessing: true,
                exif: true,
            });
            if (photo) {
                setPreviewUri(photo.uri);
                setMode('preview');
            }
        } catch {
            Alert.alert('Erreur', 'Impossible de capturer la photo. Réessayez.');
        } finally {
            setIsCapturing(false);
        }
    }, [isCapturing, status, step]);

    // ── Retake ────────────────────────────────────────────────────────────────
    const retake = useCallback(() => {
        setPreviewUri(null);
        setMode('capture');
        prevStatusRef.current = 'idle';
        setStatus('idle');
    }, []);

    // ── Confirm ───────────────────────────────────────────────────────────────
    const confirm = useCallback(() => {
        if (step === 'front') {
            setFrontUri(previewUri);
            setPreviewUri(null);

            if (role === 'driver') {
                // Driver: continue to verso
                setStep('back');
                setMode('capture');
                prevStatusRef.current = 'idle';
                setStatus('idle');
            } else {
                // Passenger: skip verso, go straight to liveness
                navigation.navigate('LivenessCapture', {
                    cinRectoUri: previewUri,
                    cinVersoUri: null,
                    role,
                });
            }
        } else {
            // Driver confirmed verso → go to liveness
            navigation.navigate('LivenessCapture', {
                cinRectoUri: frontUri!,
                cinVersoUri: previewUri,
                role,
            });
        }
    }, [step, previewUri, frontUri, navigation, role]);

    // ── Derived UI values ─────────────────────────────────────────────────────
    const cfg = STATUS_CFG[status];
    const frameColor = status === 'idle'
        ? (step === 'front' ? '#FFFFFF' : '#00FF88')
        : cfg.color;
    const statusMsg = status === 'idle'
        ? (step === 'front' ? 'Placez le RECTO de la CIN dans le cadre' : 'Placez le VERSO de la CIN dans le cadre')
        : cfg.msg;
    const canCapture = (step === 'back' || status === 'good') && !isCapturing;

    const stepLabel = step === 'front' ? 'Recto CIN' : 'Verso CIN';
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
    if (mode === 'preview' && previewUri) {
        return (
            <View style={styles.root}>
                {/* Header */}
                <SafeAreaView style={styles.previewHeader}>
                    <TouchableOpacity onPress={retake} style={styles.backBtn}>
                        <ChevronLeft color="#fff" size={26} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{stepLabel}</Text>
                    <Text style={styles.headerStep}>{stepNumber}</Text>
                </SafeAreaView>

                {/* Photo preview */}
                <Image
                    source={{ uri: previewUri }}
                    style={styles.previewImage}
                    resizeMode="contain"
                />

                {/* Checklist */}
                <View style={styles.checklistBox}>
                    <Text style={styles.checklistTitle}>Photo claire et lisible ?</Text>
                    <View style={styles.checklistRow}>
                        <CheckItem label="Carte entière visible" />
                        <CheckItem label="Texte lisible" />
                        <CheckItem label="Pas de reflet" />
                    </View>
                </View>

                {/* Actions */}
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
            {/* Camera — no mode prop = 'picture' by default, takePictureAsync works */}
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
            />

            {/* 4 dark overlay bands */}
            <View style={[styles.band, { top: 0, height: FRAME_TOP }]} />
            <View style={[styles.band, { top: FRAME_TOP + FRAME_H, bottom: 0 }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, left: 0, width: FRAME_LEFT }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, right: 0, width: FRAME_LEFT }]} />

            {/* Card frame */}
            <View style={[styles.frame, {
                width: FRAME_W, height: FRAME_H,
                top: FRAME_TOP, left: FRAME_LEFT,
                borderColor: frameColor,
            }]}>
                <Corner pos="TL" color={frameColor} />
                <Corner pos="TR" color={frameColor} />
                <Corner pos="BL" color={frameColor} />
                <Corner pos="BR" color={frameColor} />

                {/* Face hint (left of card on recto) */}
                {step === 'front' && (
                    <View style={styles.faceHint}>
                        <View style={[styles.faceHintBox, {
                            borderColor: frameColor === '#FFFFFF'
                                ? 'rgba(255,255,255,0.35)'
                                : frameColor,
                        }]} />
                        <Text style={[styles.faceHintLabel, {
                            color: frameColor === '#FFFFFF'
                                ? 'rgba(255,255,255,0.6)'
                                : frameColor,
                        }]}>
                            photo
                        </Text>
                    </View>
                )}
            </View>

            {/* Header */}
            <SafeAreaView style={styles.headerContainer}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ChevronLeft color="#fff" size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{stepLabel}</Text>
                <Text style={styles.headerStep}>{stepNumber}</Text>
            </SafeAreaView>

            {/* Status badge */}
            <View style={[styles.statusBadge, { borderColor: frameColor + '66' }]}>
                <View style={[styles.statusDot, { backgroundColor: frameColor }]} />
                <Text style={[styles.statusText, { color: frameColor }]}>{statusMsg}</Text>
            </View>

            {/* Tips */}
            <View style={styles.tipsBox}>
                <Text style={styles.tipsText}>💡 Fond uni · Bonne lumière · Carte à plat</Text>
            </View>

            {/* Capture button */}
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

// ── Corner guide ──────────────────────────────────────────────────────────────
function Corner({ pos, color }: { pos: 'TL' | 'TR' | 'BL' | 'BR'; color: string }) {
    const SZ = 20; const T = 3;
    const base: any = { position: 'absolute', width: SZ, height: SZ };
    const pos2style: Record<string, any> = {
        TL: { top: -T, left: -T, borderTopWidth: T, borderLeftWidth: T, borderTopLeftRadius: 8 },
        TR: { top: -T, right: -T, borderTopWidth: T, borderRightWidth: T, borderTopRightRadius: 8 },
        BL: { bottom: -T, left: -T, borderBottomWidth: T, borderLeftWidth: T, borderBottomLeftRadius: 8 },
        BR: { bottom: -T, right: -T, borderBottomWidth: T, borderRightWidth: T, borderBottomRightRadius: 8 },
    };
    return <View style={[base, pos2style[pos], { borderColor: color }]} />;
}

// ── CheckItem ─────────────────────────────────────────────────────────────────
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

    // Overlay bands
    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.70)' },

    // Card frame
    frame: { position: 'absolute', borderWidth: 2, borderRadius: 10 },

    // Face position hint (left portion of recto)
    faceHint: {
        position: 'absolute', left: 12, top: '10%',
        width: 58, bottom: '10%',
        alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6,
    },
    faceHintBox: {
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        borderWidth: 1.5, borderRadius: 6,
    },
    faceHintLabel: { fontSize: 10, fontFamily: 'Inter-Medium' },

    // Header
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
    backBtn:    { padding: 8 },
    headerTitle: { color: '#fff', fontSize: 17, fontFamily: 'Inter-Bold' },
    headerStep:  { color: '#00C47A', fontSize: 16, fontFamily: 'Inter-Bold' },

    // Status badge (floating above bottom bar)
    statusBadge: {
        position: 'absolute', bottom: 142, alignSelf: 'center',
        flexDirection: 'row', alignItems: 'center', gap: 7,
        backgroundColor: 'rgba(0,0,0,0.87)',
        paddingHorizontal: 18, paddingVertical: 10,
        borderRadius: 24, borderWidth: 1.5,
    },
    statusDot:  { width: 8, height: 8, borderRadius: 4 },
    statusText: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    // Tips
    tipsBox:  { position: 'absolute', bottom: 107, alignSelf: 'center' },
    tipsText: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontFamily: 'Inter-Medium' },

    // Bottom bar & capture button
    bottomBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 20, paddingBottom: 44, paddingTop: 20,
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    captureBtn:    { backgroundColor: '#00FF88', borderRadius: 16, padding: 18, alignItems: 'center' },
    captureBtnOff: { backgroundColor: '#1e1e1e' },
    captureBtnText: { color: '#000', fontFamily: 'Inter-Bold', fontSize: 18 },

    // Preview
    previewImage: { flex: 1, backgroundColor: '#111' },
    checklistBox: {
        backgroundColor: '#fff', paddingHorizontal: 20,
        paddingTop: 24, paddingBottom: 16,
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
    },
    checklistTitle: { fontSize: 18, fontFamily: 'Inter-Bold', color: '#0F172A', marginBottom: 16, textAlign: 'center' },
    checklistRow:   { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 8 },
    checkItem:      { alignItems: 'center', gap: 6 },
    checkIcon:      { width: 28, height: 28, borderRadius: 14, backgroundColor: '#10B981', justifyContent: 'center', alignItems: 'center' },
    checkIconText:  { color: '#fff', fontSize: 14, fontFamily: 'Inter-Bold' },
    checkLabel:     { fontSize: 11, color: '#64748B', fontFamily: 'Inter-Medium', textAlign: 'center', maxWidth: 80 },
    previewActions: {
        flexDirection: 'row', gap: 12,
        paddingHorizontal: 20, paddingBottom: 44, paddingTop: 16,
        backgroundColor: '#fff',
    },
    retakeBtn:     { flex: 1, borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 16, padding: 16, alignItems: 'center', justifyContent: 'center' },
    retakeBtnText: { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    confirmBtn:    { flex: 2, backgroundColor: '#10B981', borderRadius: 16, padding: 16, alignItems: 'center' },
    confirmBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },

    // Permissions
    permTitle:   { color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold', marginBottom: 16 },
    permBtn:     { backgroundColor: '#10B981', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12 },
    permBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
