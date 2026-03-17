import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Dimensions, SafeAreaView, Image, Alert
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuthStore } from '../../store/authStore';
import { ChevronLeft } from 'lucide-react-native';
import { API_URL } from '../../constants/config';

const { width: W, height: H } = Dimensions.get('window');

// Ratio exact CIN algérienne : 85.6mm × 54mm
const FRAME_W = W * 0.85;
const FRAME_H = FRAME_W * (54 / 85.6); // = 0.631

type CardStatus = 'idle' | 'good' | 'too_far' | 'bad_angle' | 'no_card';
type ScreenMode = 'capture' | 'preview';
type NavProp = NativeStackNavigationProp<any>;

export const IDCardCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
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

    // ── Simulation / Real-time API Polling ───────────────────────────────────
    useEffect(() => {
        if (mode !== 'capture' || isCapturing) {
            return;
        }

        if (step === 'back') {
            // Pas de détection de visage au verso, on autorise directement
            setStatus('good');
            return;
        }

        let isPolling = true;

        const pollDetection = async () => {
            if (!isPolling || !cameraRef.current || isCapturing || mode !== 'capture') return;

            try {
                // Photo très basse résolution sans bloquer le main thread
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.1,
                    skipProcessing: true,
                });

                if (photo && isPolling) {
                    const formData = new FormData();
                    formData.append('image', {
                        uri: photo.uri,
                        name: 'frame.jpg',
                        type: 'image/jpeg'
                    } as any);

                    const token = useAuthStore.getState().accessToken;
                    const response = await fetch(`${API_URL}/verification/detect-face`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${token}` },
                        body: formData
                    });

                    if (response.ok && isPolling) {
                        const data = await response.json();
                        const result = data.data || data;

                        if (!result.faceDetected) {
                            setStatus('no_card');
                        } else if (!result.isCentered) {
                            setStatus('bad_angle');
                        } else if (!result.isCloseEnough) {
                            setStatus('too_far');
                        } else {
                            setStatus('good');
                        }
                    }
                }
            } catch (e) {
                // Ignore silent background network errors
            }

            if (isPolling) {
                // Polling toutes les 1500ms
                setTimeout(pollDetection, 1500);
            }
        };

        const timeoutId = setTimeout(pollDetection, 1000);

        return () => {
            isPolling = false;
            clearTimeout(timeoutId);
        };
    }, [mode, isCapturing, step]);

    // ── Capture ──────────────────────────────────────────────────────────────
    const capture = useCallback(async () => {
        if (!cameraRef.current || isCapturing) return;
        setIsCapturing(true);

        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.95, // haute qualité pour InsightFace
                skipProcessing: true,
                exif: true,
            });
            if (photo) {
                setPreviewUri(photo.uri);
                setMode('preview');
            }
        } catch (e) {
            Alert.alert('Erreur', 'Impossible de capturer. Réessayez.');
        } finally {
            setIsCapturing(false);
        }
    }, [isCapturing]);

    // ── Reprendre ────────────────────────────────────────────────────────────
    const retake = useCallback(() => {
        setPreviewUri(null);
        setMode('capture');
    }, []);

    // ── Confirmer ────────────────────────────────────────────────────────────
    const confirm = useCallback(() => {
        if (step === 'front') {
            setFrontUri(previewUri);
            setPreviewUri(null);
            setStep('back');
            setMode('capture');
        } else {
            navigation.navigate('LivenessCapture', {
                cinRectoUri: frontUri!,
                cinVersoUri: previewUri,
                role: role
            });
        }
    }, [step, previewUri, frontUri, navigation, role]);

    // ── Config UI selon status ───────────────────────────────────────────────
    const statusConfig = {
        idle:      { color: '#FFFFFF', msg: step === 'front' ? 'Placez le recto de la CIN' : 'Placez le verso de la CIN' },
        good:      { color: '#00FF88', msg: 'Parfait — appuyez pour capturer' },
        too_far:   { color: '#FF9500', msg: 'Rapprochez la carte' },
        bad_angle: { color: '#FF3B30', msg: 'Tenez la carte bien droite' },
        no_card:   { color: '#FF3B30', msg: 'Aucune carte détectée' },
    }[status];

    const canCapture = status === 'good' && !isCapturing;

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

    // ── MODE PREVIEW ─────────────────────────────────────────────────────────
    if (mode === 'preview' && previewUri) {
        return (
            <View style={styles.root}>
                <SafeAreaView style={styles.previewHeader}>
                    <Text style={styles.headerTitle}>
                        {step === 'front' ? 'Recto CIN' : 'Verso CIN'}
                    </Text>
                    <Text style={styles.headerStep}>
                        {step === 'front' ? '1/2' : '2/2'}
                    </Text>
                </SafeAreaView>

                {/* Photo capturée en plein écran */}
                <Image
                    source={{ uri: previewUri }}
                    style={styles.previewImage}
                    resizeMode="contain"
                />

                {/* Checklist visuelle */}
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
                            Confirmer {step === 'front' ? 'le recto' : 'le verso'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // ── MODE CAPTURE ─────────────────────────────────────────────────────────
    return (
        <View style={styles.root}>
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
            />

            {/* Overlay sombre — 4 bandes autour du cadre calculé statiquement */}
            <View style={[styles.overlay, { top: 0, height: (H - FRAME_H) / 2 - 20 }]} />
            <View style={[styles.overlay, { bottom: 0, top: (H + FRAME_H) / 2 - 20 }]} />
            <View style={[styles.overlay, {
                top: (H - FRAME_H) / 2 - 20,
                height: FRAME_H,
                left: 0, width: (W - FRAME_W) / 2,
            }]} />
            <View style={[styles.overlay, {
                top: (H - FRAME_H) / 2 - 20,
                height: FRAME_H,
                right: 0, width: (W - FRAME_W) / 2,
            }]} />

            {/* Cadre avec coins */}
            <View style={[styles.frame, {
                width: FRAME_W,
                height: FRAME_H,
                top: (H - FRAME_H) / 2 - 20,
                left: (W - FRAME_W) / 2,
                borderColor: statusConfig.color,
            }]}>
                {/* Coins guides */}
                <Corner pos="TL" color={statusConfig.color} />
                <Corner pos="TR" color={statusConfig.color} />
                <Corner pos="BL" color={statusConfig.color} />
                <Corner pos="BR" color={statusConfig.color} />

                {/* Zone visage (gauche de la CIN) (Uniquement pour le recto) */}
                {step === 'front' && (
                    <View style={styles.faceHint}>
                        <View style={[styles.faceHintBox, { borderColor: statusConfig.color === '#FFFFFF' ? 'rgba(255,255,255,0.3)' : statusConfig.color }]} />
                        <Text style={[styles.faceHintLabel, { color: statusConfig.color === '#FFFFFF' ? 'rgba(255,255,255,0.6)' : statusConfig.color }]}>photo</Text>
                    </View>
                )}
            </View>

            {/* Header */}
            <SafeAreaView style={styles.headerContainer}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ChevronLeft color="#FFFFFF" size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>
                    {step === 'front' ? 'Recto CIN' : 'Verso CIN'}
                </Text>
                <Text style={styles.headerStep}>
                    {step === 'front' ? '1/2' : '2/2'}
                </Text>
            </SafeAreaView>

            {/* Status badge */}
            <View style={[styles.statusBadge, { borderColor: `${statusConfig.color}66` }]}>
                <View style={[styles.statusDot, { backgroundColor: statusConfig.color }]} />
                <Text style={[styles.statusMsg, { color: statusConfig.color }]}>
                    {statusConfig.msg}
                </Text>
            </View>

            {/* Conseil lumière */}
            <View style={styles.tipsBox}>
                <Text style={styles.tipsText}>
                    💡 Fond uni · Bonne lumière · Carte à plat
                </Text>
            </View>

            {/* Bouton capture */}
            <View style={styles.bottomBar}>
                <TouchableOpacity
                    style={[styles.captureBtn, !canCapture && styles.captureBtnOff]}
                    onPress={capture}
                    disabled={!canCapture}
                    activeOpacity={0.85}
                >
                    <Text style={[styles.captureBtnText, !canCapture && styles.captureBtnTextOff]}>
                        {isCapturing ? 'Capture...' : '📸  Capturer la carte'}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

// ── Composant coin ─────────────────────────────────────────────────────────────
function Corner({ pos, color }: { pos: 'TL' | 'TR' | 'BL' | 'BR'; color: string }) {
    const s = 18;
    const t = 3;
    const base: any = { position: 'absolute', width: s, height: s };
    const posStyle: any = {
        TL: { top: -t, left: -t, borderTopWidth: t, borderLeftWidth: t, borderTopLeftRadius: 8 },
        TR: { top: -t, right: -t, borderTopWidth: t, borderRightWidth: t, borderTopRightRadius: 8 },
        BL: { bottom: -t, left: -t, borderBottomWidth: t, borderLeftWidth: t, borderBottomLeftRadius: 8 },
        BR: { bottom: -t, right: -t, borderBottomWidth: t, borderRightWidth: t, borderBottomRightRadius: 8 },
    }[pos];
    return <View style={[base, posStyle, { borderColor: color }]} />;
}

// ── Composant check item ───────────────────────────────────────────────────────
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

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },

    overlay: {
        position: 'absolute', left: 0, right: 0,
        backgroundColor: 'rgba(0,0,0,0.62)',
    },

    frame: {
        position: 'absolute',
        borderWidth: 2,
        borderRadius: 10,
    },

    // Zone photo sur la CIN
    faceHint: {
        position: 'absolute', left: 16, top: 20, bottom: 20,
        width: 60, alignItems: 'center', justifyContent: 'flex-end',
        paddingBottom: 8,
    },
    faceHintBox: {
        position: 'absolute', inset: 0,
        borderWidth: 1.5,
        borderRadius: 6,
    },
    faceHintLabel: { fontSize: 10, fontFamily: 'Inter-Medium' },

    // Header
    headerContainer: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, paddingTop: 16, zIndex: 10
    },
    backBtn: { padding: 8, marginRight: 4 },
    headerTitle: { flex: 1, color: '#fff', fontSize: 17, fontFamily: 'Inter-Bold', textAlign: 'center' },
    headerStep: { color: '#00C47A', fontSize: 16, fontFamily: 'Inter-Bold', minWidth: 32, textAlign: 'right' },

    // Status badge
    statusBadge: {
        position: 'absolute',
        bottom: 140,
        alignSelf: 'center',
        flexDirection: 'row', alignItems: 'center', gap: 7,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 16, paddingVertical: 10,
        borderRadius: 24, borderWidth: 1.5,
    },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    statusMsg: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    // Tips
    tipsBox: {
        position: 'absolute', bottom: 106,
        alignSelf: 'center',
    },
    tipsText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontFamily: 'Inter-Medium' },

    // Bottom bar
    bottomBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: 20, paddingBottom: 40, paddingTop: 20,
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    captureBtn: {
        backgroundColor: '#00FF88', borderRadius: 16,
        padding: 18, alignItems: 'center',
    },
    captureBtnOff: { backgroundColor: '#1e1e1e' },
    captureBtnText: { color: '#000', fontFamily: 'Inter-Bold', fontSize: 18 },
    captureBtnTextOff: { color: '#444' },

    // Preview
    previewHeader: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16,
        backgroundColor: '#000',
    },
    previewImage: {
        flex: 1, backgroundColor: '#111',
    },
    checklistBox: {
        backgroundColor: '#fff',
        paddingHorizontal: 20, paddingTop: 24, paddingBottom: 16,
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
    },
    checklistTitle: {
        fontSize: 18, fontFamily: 'Inter-Bold', color: '#0F172A',
        marginBottom: 16, textAlign: 'center',
    },
    checklistRow: {
        flexDirection: 'row', justifyContent: 'space-around',
        marginBottom: 8,
    },
    checkItem: { alignItems: 'center', gap: 6 },
    checkIcon: {
        width: 28, height: 28, borderRadius: 14,
        backgroundColor: '#10B981', justifyContent: 'center', alignItems: 'center',
    },
    checkIconText: { color: '#fff', fontSize: 14, fontFamily: 'Inter-Bold' },
    checkLabel: { fontSize: 11, color: '#64748B', fontFamily: 'Inter-Medium', textAlign: 'center', maxWidth: 80 },

    previewActions: {
        flexDirection: 'row', gap: 12,
        paddingHorizontal: 20, paddingBottom: 40, paddingTop: 16,
        backgroundColor: '#fff',
    },
    retakeBtn: {
        flex: 1, borderWidth: 1.5, borderColor: '#CBD5E1',
        borderRadius: 16, padding: 16, alignItems: 'center',
        flexDirection: 'row', justifyContent: 'center', gap: 6,
    },
    retakeBtnText: { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    confirmBtn: {
        flex: 2, backgroundColor: '#10B981',
        borderRadius: 16, padding: 16, alignItems: 'center',
    },
    confirmBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },

    // Permissions
    permTitle: { color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold', marginBottom: 16 },
    permBtn: { backgroundColor: '#10B981', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12 },
    permBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
