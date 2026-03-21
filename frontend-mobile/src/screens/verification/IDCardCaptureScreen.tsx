// screens/verification/IDCardCaptureScreen.tsx
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Dimensions, SafeAreaView, Image, Alert, StatusBar,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FaceDetector from 'expo-face-detector';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Info, Camera as CameraIcon, CheckCircle2 } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card } from '../../components/index';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const { width: W, height: H } = Dimensions.get('window');
const FRAME_W = W * 0.85;
const FRAME_H = FRAME_W * (54 / 85.6);
const FRAME_TOP = (H - FRAME_H) / 2 - 40;
const FRAME_LEFT = (W - FRAME_W) / 2;

type CombinedStatus = 'idle' | 'no_face' | 'good';
type ScreenMode = 'capture' | 'preview';
type NavProp = NativeStackNavigationProp<any>;

export const IDCardCaptureScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();

    const STATUS_CFG: Record<CombinedStatus, { color: string; msg: string }> = {
        idle: { color: '#FFF', msg: '' },
        no_face: { color: C.danger, msg: 'Visage non détecté sur la CIN' },
        good: { color: C.success, msg: 'Parfait — prêt à capturer' },
    };

    const [step, setStep] = useState<'front' | 'back'>('front');
    const [screenMode, setScreenMode] = useState<ScreenMode>('capture');
    const [status, setStatus] = useState<CombinedStatus>('idle');
    const [frontUri, setFrontUri] = useState<string | null>(null);
    const [previewUri, setPreviewUri] = useState<string | null>(null);
    const [isCapturing, setIsCapturing] = useState(false);

    const cameraRef = useRef<CameraView>(null);
    const isMountedRef = useRef(true);
    const isPollingRef = useRef(false);
    const prevStatus = useRef<CombinedStatus>('idle');

    const user = useAuthStore(state => state.user);
    const role = user?.role || 'passenger';
    const totalSteps = role === 'driver' ? 2 : 1;

    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    useEffect(() => {
        if (step === 'back') {
            prevStatus.current = 'good';
            setStatus('good');
            return;
        }

        if (screenMode !== 'capture' || isCapturing) return;

        prevStatus.current = 'idle';
        setStatus('idle');

        let active = true;

        const detectFace = async () => {
            if (!active || isPollingRef.current) return;
            if (!cameraRef.current || !isMountedRef.current) return;
            if (isCapturing || screenMode !== 'capture') return;

            isPollingRef.current = true;
            try {
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.1,
                    base64: false,
                    skipProcessing: true,
                });

                if (!photo || !active || !isMountedRef.current) return;

                const result = await FaceDetector.detectFacesAsync(photo.uri, {
                    mode: FaceDetector.FaceDetectorMode.fast,
                    detectLandmarks: FaceDetector.FaceDetectorLandmarks.none,
                    runClassifications: FaceDetector.FaceDetectorClassifications.none,
                });

                if (!active || !isMountedRef.current) return;

                const next: CombinedStatus = result.faces.length > 0 ? 'good' : 'no_face';
                if (next !== prevStatus.current) {
                    prevStatus.current = next;
                    setStatus(next);
                    if (next === 'good') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
            } catch (_) {
            } finally {
                isPollingRef.current = false;
            }
        };

        const initialDelay = setTimeout(detectFace, 600);
        const interval = setInterval(detectFace, 1200);

        return () => {
            active = false;
            clearTimeout(initialDelay);
            clearInterval(interval);
            isPollingRef.current = false;
        };
    }, [step, screenMode, isCapturing]);

    const capture = useCallback(async () => {
        if (!cameraRef.current || isCapturing) return;
        if (step === 'front' && status !== 'good') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Visage requis', 'Veuillez vous assurer que votre visage est visible sur la carte.');
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsCapturing(true);
        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.9,
                base64: false,
                skipProcessing: false,
            });
            if (photo && isMountedRef.current) {
                setPreviewUri(photo.uri);
                setScreenMode('preview');
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch {
            Alert.alert('Erreur', 'Impossible de capturer la photo. Réessayez.');
        } finally {
            if (isMountedRef.current) setIsCapturing(false);
        }
    }, [isCapturing, status, step]);

    const retake = useCallback(() => {
        setPreviewUri(null);
        setScreenMode('capture');
        prevStatus.current = 'idle';
        setStatus('idle');
    }, []);

    const confirm = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (step === 'front') {
            const rectoUri = previewUri!;
            setFrontUri(rectoUri);
            setPreviewUri(null);

            if (role === 'driver') {
                setStep('back');
                setScreenMode('capture');
                prevStatus.current = 'idle';
                setStatus('idle');
            } else {
                navigation.navigate('LivenessCapture', {
                    cinRectoUri: rectoUri,
                    cinVersoUri: null,
                    role,
                });
            }
        } else {
            navigation.navigate('LivenessCapture', {
                cinRectoUri: frontUri!,
                cinVersoUri: previewUri,
                role,
            });
        }
    }, [step, previewUri, frontUri, navigation, role]);

    const cfg = STATUS_CFG[status];
    const frameColor = status === 'idle'
        ? (step === 'front' ? '#FFF' : C.success)
        : cfg.color;
    
    const statusMsg = status === 'idle'
        ? (step === 'front'
            ? 'Placez le RECTO de la CIN dans le cadre'
            : 'Placez le VERSO de la CIN dans le cadre')
        : cfg.msg;

    const canCapture = (step === 'back' || status === 'good') && !isCapturing;
    const stepLabel = step === 'front' ? 'Recto CIN' : 'Verso CIN';
    const stepNumber = step === 'front' ? `1 / ${totalSteps}` : `2 / ${totalSteps}`;

    if (!permission?.granted) {
        return (
            <View style={[styles.center, { backgroundColor: C.background }]}>
                <View style={[styles.iconBox, { backgroundColor: C.primary + '15' }]}>
                    <CameraIcon size={40} color={C.primary} />
                </View>
                <Typography variant="h3" style={{ color: C.textPrimary, marginBottom: spacing.md, textAlign: 'center' }}>
                    Permission caméra requise
                </Typography>
                <Typography variant="body" style={{ color: C.textSecondary, marginBottom: spacing.xl, textAlign: 'center' }}>
                    Nous avons besoin de votre caméra pour scanner votre pièce d'identité.
                </Typography>
                <Button
                    label="Autoriser l'accès"
                    onPress={requestPermission}
                    fullWidth
                    size="lg"
                />
            </View>
        );
    }

    if (screenMode === 'preview' && previewUri) {
        return (
            <View style={[styles.root, { backgroundColor: C.background }]}>
                <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
                <View style={[styles.previewHeader, { paddingTop: insets.top + 10 }]}>
                    <TouchableOpacity onPress={retake} style={styles.iconBtn}>
                        <ChevronLeft color={C.textPrimary} size={26} />
                    </TouchableOpacity>
                    <Typography variant="h4" style={{ color: C.textPrimary }}>{stepLabel}</Typography>
                    <Badge label={stepNumber} variant="primary" />
                </View>

                <View style={styles.previewContainer}>
                    <Image
                        source={{ uri: previewUri }}
                        style={[styles.previewImage, { backgroundColor: C.surface }]}
                        resizeMode="contain"
                    />
                </View>

                <Card style={styles.checklistBox}>
                    <Typography variant="h4" style={{ color: C.textPrimary, marginBottom: 15, textAlign: 'center' }}>
                        Photo claire et lisible ?
                    </Typography>
                    <View style={styles.checklistRow}>
                        <CheckItem label="Entièrement visible" done />
                        <CheckItem label="Visage détecté" done />
                        <CheckItem label="Texte lisible" done />
                        <CheckItem label="Sans reflets" done />
                    </View>
                </Card>

                <View style={[styles.previewActions, { paddingBottom: insets.bottom + 20, borderTopColor: C.border }]}>
                    <Button
                        label="Reprendre"
                        variant="ghost"
                        onPress={retake}
                        style={{ flex: 1 }}
                    />
                    <Button
                        label="Confirmer"
                        onPress={confirm}
                        style={{ flex: 1.5 }}
                    />
                </View>
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
            />

            {/* Overlay Layers */}
            <View style={[styles.band, { top: 0, height: FRAME_TOP }]} />
            <View style={[styles.band, { top: FRAME_TOP + FRAME_H, bottom: 0 }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, left: 0, width: FRAME_LEFT }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, right: 0, width: FRAME_LEFT }]} />

            {/* Frame */}
            <View style={[styles.frame, {
                width: FRAME_W, height: FRAME_H,
                top: FRAME_TOP, left: FRAME_LEFT,
                borderColor: frameColor,
            }]}>
                <Corner pos="TL" color={frameColor} />
                <Corner pos="TR" color={frameColor} />
                <Corner pos="BL" color={frameColor} />
                <Corner pos="BR" color={frameColor} />

                {step === 'front' && (
                    <View style={[styles.faceHint, { borderColor: frameColor + '40' }]}>
                        <Typography variant="micro" style={{ color: frameColor + '80', fontWeight: '800' }}>
                            PHOTO
                        </Typography>
                    </View>
                )}
            </View>

            {/* Header Overlay */}
            <View style={[styles.cameraHeader, { paddingTop: insets.top + 10 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.cameraIconBtn}>
                    <ChevronLeft color="#FFF" size={28} />
                </TouchableOpacity>
                <Typography variant="h4" style={{ color: '#FFF' }}>{stepLabel}</Typography>
                <View style={styles.stepBadge}>
                    <Typography variant="captionBold" style={{ color: '#FFF' }}>{stepNumber}</Typography>
                </View>
            </View>

            {/* Status Indicator */}
            <View style={styles.statusContainer}>
                <View style={[styles.statusBar, { borderColor: frameColor + '40', backgroundColor: 'rgba(0,0,0,0.6)' }]}>
                    <View style={[styles.statusDot, { backgroundColor: frameColor }]} />
                    <Typography variant="bodyMedium" style={{ color: frameColor }}>{statusMsg}</Typography>
                </View>
            </View>

            {/* Footer Control */}
            <View style={[styles.cameraFooter, { paddingBottom: insets.bottom + 30 }]}>
                <View style={styles.tipsRow}>
                    <Info size={16} color="#FFF" />
                    <Typography variant="caption" style={{ color: '#FFF', marginLeft: 8 }}>
                        Fond uni • Bonne lumière • Carte bien à plat
                    </Typography>
                </View>
                <Button
                    label={isCapturing ? 'Capture...' : 'Prendre la photo'}
                    onPress={capture}
                    disabled={!canCapture}
                    fullWidth
                    size="lg"
                    leftIcon={<CameraIcon size={20} color="#FFF" />}
                />
            </View>
        </View>
    );
};

const Corner = ({ pos, color }: { pos: 'TL' | 'TR' | 'BL' | 'BR'; color: string }) => {
    const SZ = 24; const T = 4;
    const posStyles: any = {
        TL: { top: -T, left: -T, borderTopWidth: T, borderLeftWidth: T, borderTopLeftRadius: 12 },
        TR: { top: -T, right: -T, borderTopWidth: T, borderRightWidth: T, borderTopRightRadius: 12 },
        BL: { bottom: -T, left: -T, borderBottomWidth: T, borderLeftWidth: T, borderBottomLeftRadius: 12 },
        BR: { bottom: -T, right: -T, borderBottomWidth: T, borderRightWidth: T, borderBottomRightRadius: 12 },
    };
    return <View style={[styles.corner, posStyles[pos], { borderColor: color, width: SZ, height: SZ }]} />;
};

const CheckItem = ({ label, done }: { label: string, done: boolean }) => {
    const { colors: C } = useTheme();
    return (
        <View style={styles.checkItem}>
            <View style={[styles.checkCircle, { backgroundColor: done ? C.success : C.border }]}>
                <Typography variant="captionBold" style={{ color: '#FFF' }}>✓</Typography>
            </View>
            <Typography variant="micro" style={{ color: C.textSecondary, textAlign: 'center', marginTop: 6 }} numberOfLines={2}>
                {label}
            </Typography>
        </View>
    );
};

const Badge = ({ label, variant }: { label: string, variant: string }) => {
    const { colors: C } = useTheme();
    return (
        <View style={[styles.badge, { backgroundColor: variant === 'primary' ? C.primary : C.surfaceElevated }]}>
            <Typography variant="captionBold" style={{ color: '#FFF' }}>{label}</Typography>
        </View>
    );
};

const styles = StyleSheet.create({
    root: { flex: 1 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
    iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
    
    // Camera View Overlay
    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.7)' },
    frame: { position: 'absolute', borderWidth: 1, borderRadius: 16 },
    corner: { position: 'absolute' },
    faceHint: {
        position: 'absolute', left: 15, top: '15%', bottom: '15%', width: 60,
        borderWidth: 1, borderStyle: 'dashed', borderRadius: 8,
        alignItems: 'center', justifyContent: 'center',
    },

    cameraHeader: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
    },
    cameraIconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
    stepBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },

    statusContainer: {
        position: 'absolute', bottom: 180, left: 0, right: 0,
        alignItems: 'center',
    },
    statusBar: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10,
        borderRadius: 30, borderWidth: 1,
    },
    statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },

    cameraFooter: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: spacing.xl,
    },
    tipsRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', marginBottom: 20 },

    // Preview Mode
    previewHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.xl, paddingBottom: 15,
    },
    iconBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
    
    previewContainer: { flex: 1, padding: spacing.md },
    previewImage: { flex: 1, borderRadius: 20 },
    
    checklistBox: { margin: spacing.xl, padding: spacing.lg, borderRadius: 24, ...shadows.md },
    checklistRow: { flexDirection: 'row', justifyContent: 'space-around' },
    checkItem: { alignItems: 'center', width: 70 },
    checkCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },

    previewActions: {
        flexDirection: 'row', gap: 12, borderTopWidth: 1,
        paddingHorizontal: spacing.xl, paddingTop: 20,
    },
});
