// screens/verification/IDCardCaptureScreen.tsx  (CINScannerScreen intégré)
// Ratio exact CIN algérienne : 85.6mm × 54mm — 4 overlays + coins
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Dimensions, SafeAreaView, Image, Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { API_URL } from '../../constants/config';

const { width: W, height: H } = Dimensions.get('window');

// Ratio exact CIN algérienne : 85.6 × 54 mm
const FRAME_W = W * 0.85;
const FRAME_H = FRAME_W * (54 / 85.6); // ≈ 0.631

type CardStatus = 'idle' | 'good' | 'too_far' | 'bad_angle' | 'no_card';
type ScreenMode = 'capture' | 'preview';
type NavProp = NativeStackNavigationProp<any>;

const STATUS_CONFIG: Record<CardStatus, { color: string; msg: string }> = {
    idle:      { color: '#FFFFFF', msg: '' },   // set dynamically per step
    good:      { color: '#00FF88', msg: 'Parfait — appuyez pour capturer' },
    too_far:   { color: '#FF9500', msg: 'Rapprochez la carte' },
    bad_angle: { color: '#FF3B30', msg: 'Tenez la carte bien droite' },
    no_card:   { color: '#FF3B30', msg: 'Aucune carte détectée' },
};

export const IDCardCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const route = useRoute<any>();
    // route.params may have { side: 'front' | 'back' } pre-set (optional)
    const [permission, requestPermission] = useCameraPermissions();

    const [step, setStep] = useState<'front' | 'back'>('front');
    const [mode, setMode] = useState<ScreenMode>('capture');
    const [status, setStatus] = useState<CardStatus>('idle');
    const [frontUri, setFrontUri] = useState<string | null>(null);
    const [previewUri, setPreviewUri] = useState<string | null>(null);
    const [isCapturing, setIsCapturing] = useState(false);

    const cameraRef = useRef<CameraView>(null);
    const user = useAuthStore(state => state.user);
    const role = user?.role || 'passenger';

    // ── Real-time AI polling (recto only) ───────────────────────────────────
    useEffect(() => {
        if (mode !== 'capture' || isCapturing) return;

        if (step === 'back') {
            // No face on the back side → always allow
            setStatus('good');
            return;
        }

        setStatus('idle');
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
                    fd.append('image', { uri: photo.uri, name: 'frame.jpg', type: 'image/jpeg' } as any);

                    const token = useAuthStore.getState().accessToken;
                    const res = await fetch(`${API_URL}/verification/detect-face`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${token}` },
                        body: fd,
                    });
                    if (res.ok && active) {
                        const { data } = await res.json();
                        const r = data || {};
                        if (!r.faceDetected)       setStatus(s => s === 'no_card'   ? s : 'no_card');
                        else if (!r.isCentered)    setStatus(s => s === 'bad_angle' ? s : 'bad_angle');
                        else if (!r.isCloseEnough) setStatus(s => s === 'too_far'   ? s : 'too_far');
                        else                       setStatus(s => s === 'good'      ? s : 'good');
                    }
                }
            } catch (_) {} // silent background errors

            if (active) setTimeout(poll, 1500);
        };

        const t = setTimeout(poll, 800);
        return () => { active = false; clearTimeout(t); };
    }, [step, mode, isCapturing]);

    // ── Capture ──────────────────────────────────────────────────────────────
    const capture = useCallback(async () => {
        if (!cameraRef.current || isCapturing || (step === 'front' && status !== 'good')) return;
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
        } catch (e) {
            Alert.alert('Erreur', 'Impossible de capturer la photo. Réessayez.');
        } finally {
            setIsCapturing(false);
        }
    }, [isCapturing, status, step]);

    // ── Retake ───────────────────────────────────────────────────────────────
    const retake = useCallback(() => {
        setPreviewUri(null);
        setMode('capture');
        setStatus('idle');
    }, []);

    // ── Confirm ──────────────────────────────────────────────────────────────
    const confirm = useCallback(() => {
        if (step === 'front') {
            setFrontUri(previewUri);
            setPreviewUri(null);
            setStep('back');
            setMode('capture');
            setStatus('idle');
        } else {
            // Driver → deux photos CIN + liveness
            // Passenger → une photo CIN + liveness
            navigation.navigate('LivenessCapture', {
                cinRectoUri: frontUri!,
                cinVersoUri: role === 'driver' ? previewUri : null,
                role,
            });
        }
    }, [step, previewUri, frontUri, navigation, role]);

    // ── UI ───────────────────────────────────────────────────────────────────
    const cfg = STATUS_CONFIG[status];
    const frameColor = status === 'idle'
        ? (step === 'front' ? '#FFFFFF' : '#00FF88')
        : cfg.color;
    const statusMsg = status === 'idle'
        ? (step === 'front' ? 'Placez le RECTO de la CIN' : 'Placez le VERSO de la CIN')
        : cfg.msg;
    const canCapture = (step === 'back' || status === 'good') && !isCapturing;

    // ── Permissions ──────────────────────────────────────────────────────────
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

    // ── Preview mode ─────────────────────────────────────────────────────────
    if (mode === 'preview' && previewUri) {
        return (
            <View style={styles.root}>
                <SafeAreaView style={styles.previewHeader}>
                    <TouchableOpacity onPress={retake} style={styles.backBtn}>
                        <ChevronLeft color="#fff" size={26} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>
                        {step === 'front' ? 'Recto CIN' : 'Verso CIN'}
                    </Text>
                    <Text style={styles.headerStep}>
                        {step === 'front' ? '1 / 2' : '2 / 2'}
                    </Text>
                </SafeAreaView>

                <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" />

                <View style={styles.checklistBox}>
                    <Text style={styles.checklistTitle}>Photo claire et lisible ?</Text>
                    <View style={styles.checklistRow}>
                        <CheckItem label="Carte entière visible" />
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
                            Confirmer {step === 'front' ? 'le recto' : 'le verso'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // ── Capture mode ─────────────────────────────────────────────────────────
    const frameTop = (H - FRAME_H) / 2 - 20;
    const frameLeft = (W - FRAME_W) / 2;

    return (
        <View style={styles.root}>
            <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />

            {/* 4 dark overlay bands (top, bottom, left, right) */}
            <View style={[styles.overlay, { top: 0, height: frameTop }]} />
            <View style={[styles.overlay, { top: frameTop + FRAME_H, bottom: 0 }]} />
            <View style={[styles.overlay, { top: frameTop, height: FRAME_H, left: 0, width: frameLeft }]} />
            <View style={[styles.overlay, { top: frameTop, height: FRAME_H, right: 0, width: frameLeft }]} />

            {/* Card frame with colored border */}
            <View style={[styles.frame, {
                width: FRAME_W, height: FRAME_H,
                top: frameTop, left: frameLeft,
                borderColor: frameColor,
            }]}>
                <Corner pos="TL" color={frameColor} />
                <Corner pos="TR" color={frameColor} />
                <Corner pos="BL" color={frameColor} />
                <Corner pos="BR" color={frameColor} />

                {/* Face hint zone (left side of CIN) */}
                {step === 'front' && (
                    <View style={styles.faceHint}>
                        <View style={[styles.faceHintBox, {
                            borderColor: frameColor === '#FFFFFF' ? 'rgba(255,255,255,0.35)' : frameColor
                        }]} />
                        <Text style={[styles.faceHintLabel, {
                            color: frameColor === '#FFFFFF' ? 'rgba(255,255,255,0.6)' : frameColor
                        }]}>photo</Text>
                    </View>
                )}
            </View>

            {/* Header */}
            <SafeAreaView style={styles.headerContainer}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ChevronLeft color="#fff" size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>
                    {step === 'front' ? 'Recto CIN' : 'Verso CIN'}
                </Text>
                <Text style={styles.headerStep}>
                    {step === 'front' ? '1 / 2' : '2 / 2'}
                </Text>
            </SafeAreaView>

            {/* Status badge */}
            <View style={[styles.statusBadge, { borderColor: frameColor + '66' }]}>
                <View style={[styles.statusDot, { backgroundColor: frameColor }]} />
                <Text style={[styles.statusMsg, { color: frameColor }]}>{statusMsg}</Text>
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

// ── Corner component ──────────────────────────────────────────────────────────
function Corner({ pos, color }: { pos: 'TL' | 'TR' | 'BL' | 'BR'; color: string }) {
    const s = 20; const t = 3;
    const base: any = { position: 'absolute', width: s, height: s };
    const posStyle: any = {
        TL: { top: -t, left: -t, borderTopWidth: t, borderLeftWidth: t, borderTopLeftRadius: 8 },
        TR: { top: -t, right: -t, borderTopWidth: t, borderRightWidth: t, borderTopRightRadius: 8 },
        BL: { bottom: -t, left: -t, borderBottomWidth: t, borderLeftWidth: t, borderBottomLeftRadius: 8 },
        BR: { bottom: -t, right: -t, borderBottomWidth: t, borderRightWidth: t, borderBottomRightRadius: 8 },
    }[pos];
    return <View style={[base, posStyle, { borderColor: color }]} />;
}

// ── CheckItem component ───────────────────────────────────────────────────────
function CheckItem({ label }: { label: string }) {
    return (
        <View style={styles.checkItem}>
            <View style={styles.checkIcon}><Text style={styles.checkIconText}>✓</Text></View>
            <Text style={styles.checkLabel}>{label}</Text>
        </View>
    );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000', padding: 32 },

    overlay: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.68)' },
    frame: { position: 'absolute', borderWidth: 2, borderRadius: 10 },

    // Face hint zone
    faceHint: {
        position: 'absolute', left: 16, top: '15%', bottom: '15%',
        width: 60, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8,
    },
    faceHintBox: { position: 'absolute', inset: 0, borderWidth: 1.5, borderRadius: 6 },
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
    backBtn: { padding: 8 },
    headerTitle: { color: '#fff', fontSize: 17, fontFamily: 'Inter-Bold' },
    headerStep: { color: '#00C47A', fontSize: 16, fontFamily: 'Inter-Bold' },

    // Status badge
    statusBadge: {
        position: 'absolute', bottom: 140, alignSelf: 'center',
        flexDirection: 'row', alignItems: 'center', gap: 7,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 18, paddingVertical: 10,
        borderRadius: 24, borderWidth: 1.5,
    },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    statusMsg: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    // Tips
    tipsBox: { position: 'absolute', bottom: 105, alignSelf: 'center' },
    tipsText: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontFamily: 'Inter-Medium' },

    // Bottom bar
    bottomBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 20, paddingBottom: 44, paddingTop: 20,
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    captureBtn: { backgroundColor: '#00FF88', borderRadius: 16, padding: 18, alignItems: 'center' },
    captureBtnOff: { backgroundColor: '#1e1e1e' },
    captureBtnText: { color: '#000', fontFamily: 'Inter-Bold', fontSize: 18 },

    // Preview
    previewImage: { flex: 1, backgroundColor: '#111' },
    checklistBox: {
        backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 16,
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
    },
    checklistTitle: { fontSize: 18, fontFamily: 'Inter-Bold', color: '#0F172A', marginBottom: 16, textAlign: 'center' },
    checklistRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 8 },
    checkItem: { alignItems: 'center', gap: 6 },
    checkIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#10B981', justifyContent: 'center', alignItems: 'center' },
    checkIconText: { color: '#fff', fontSize: 14, fontFamily: 'Inter-Bold' },
    checkLabel: { fontSize: 11, color: '#64748B', fontFamily: 'Inter-Medium', textAlign: 'center', maxWidth: 80 },
    previewActions: {
        flexDirection: 'row', gap: 12,
        paddingHorizontal: 20, paddingBottom: 44, paddingTop: 16, backgroundColor: '#fff',
    },
    retakeBtn: {
        flex: 1, borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 16,
        padding: 16, alignItems: 'center', justifyContent: 'center',
    },
    retakeBtnText: { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    confirmBtn: { flex: 2, backgroundColor: '#10B981', borderRadius: 16, padding: 16, alignItems: 'center' },
    confirmBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },

    // Permissions
    permTitle: { color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold', marginBottom: 16 },
    permBtn: { backgroundColor: '#10B981', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12 },
    permBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
