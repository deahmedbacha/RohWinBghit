// screens/verification/IDCardCaptureScreen.tsx
// ML Kit on-device auto-capture — no manual button, no backend polling
import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Image, Alert, StatusBar, useWindowDimensions, Animated, Easing
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Zap, ZapOff, Camera as CameraIcon } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card } from '../../components/index';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImageManipulator from 'expo-image-manipulator';
// ML Kit is a native module — unavailable in Expo Go.
// We lazy-load it so the app degrades to manual capture instead of crashing.
let mlkitScan: ((uri: string) => Promise<any[]>) | null = null;
let ML_KIT_AVAILABLE = false;
try {
    const mlkit = require('@infinitered/react-native-mlkit-text-recognition');
    mlkitScan = mlkit.scan;
    ML_KIT_AVAILABLE = true;
} catch {
    console.warn('[IDCard] ML Kit not available — falling back to manual capture');
}
import http from '../../services/http';

type NavProp = NativeStackNavigationProp<any>;
type Step = 'front' | 'back';
type DetectionStatus = 'scanning' | 'detected' | 'captured' | 'transitioning';

interface ParsedCardData {
    card_last_name?: string;
    card_first_name?: string;
    card_dob?: string;
    card_expiry?: string;
    card_number?: string;
}

// ─── MRZ / CIN Detection Helpers ──────────────────────────────
const MRZ_LINE_RE = /^[A-Z0-9<]{30}$/;
const CIN_NUMBER_RE = /\b\d{9}\b/;
const KEYWORDS_LATIN = ['REPUBLIQUE', 'ALGERIENNE', 'CARTE NATIONALE', 'IDENTITE', 'DEMOCRATIQUE'];
const KEYWORDS_ARABIC = ['بطاقة', 'التعريف', 'الوطنية', 'الجمهورية', 'الجزائرية'];

function detectCIN(fullText: string): { detected: boolean; confidence: number } {
    const lines = fullText.split('\n').map(l => l.trim().replace(/\s/g, ''));
    let score = 0;

    // Check MRZ lines (strongest signal)
    const mrzLines = lines.filter(l => MRZ_LINE_RE.test(l));
    if (mrzLines.length >= 2) score += 3;
    else if (mrzLines.length === 1) score += 1.5;

    // Check Latin keywords
    const upperText = fullText.toUpperCase();
    const latinHits = KEYWORDS_LATIN.filter(kw => upperText.includes(kw)).length;
    if (latinHits >= 2) score += 2;
    else if (latinHits === 1) score += 1;

    // Check Arabic keywords
    const arabicHits = KEYWORDS_ARABIC.filter(kw => fullText.includes(kw)).length;
    if (arabicHits >= 2) score += 2;
    else if (arabicHits === 1) score += 1;

    // Check 9-digit CIN number
    if (CIN_NUMBER_RE.test(fullText)) score += 1.5;

    // Normalize to 0-1 confidence
    const confidence = Math.min(score / 5, 1);
    return { detected: confidence >= 0.4, confidence };
}

function parseMRZ(fullText: string): ParsedCardData {
    const lines = fullText.split('\n').map(l => l.trim().replace(/\s/g, ''));
    const mrzLines = lines.filter(l => MRZ_LINE_RE.test(l));
    const data: ParsedCardData = {};

    // Try to extract 9-digit ID
    const idMatch = fullText.match(CIN_NUMBER_RE);
    if (idMatch) data.card_number = idMatch[0];

    if (mrzLines.length >= 2) {
        // Algerian CIN MRZ: Line 1 = ID type + country + name, Line 2 = doc number + DOB + expiry
        const line1 = mrzLines[0];
        const line2 = mrzLines[1];

        // Line 1: ID[country]<<[SURNAME]<<[GIVEN]<<<...
        const nameSection = line1.substring(5); // skip IDZZA or similar
        const nameParts = nameSection.split('<<').filter(Boolean);
        if (nameParts.length >= 1) {
            data.card_last_name = nameParts[0].replace(/</g, ' ').trim();
        }
        if (nameParts.length >= 2) {
            data.card_first_name = nameParts[1].replace(/</g, ' ').trim();
        }

        // Line 2: [doc_number][check]DZA[DOB][check][sex][expiry][check]...
        if (line2.length >= 20) {
            const dobStr = line2.substring(13, 19); // YYMMDD
            const expiryStr = line2.substring(21, 27); // YYMMDD
            if (/^\d{6}$/.test(dobStr)) {
                data.card_dob = `${dobStr.substring(0, 2)}/${dobStr.substring(2, 4)}/${dobStr.substring(4, 6)}`;
            }
            if (/^\d{6}$/.test(expiryStr)) {
                data.card_expiry = `${expiryStr.substring(0, 2)}/${expiryStr.substring(2, 4)}/${expiryStr.substring(4, 6)}`;
            }
            // Doc number is typically first 9 chars
            if (!data.card_number) {
                data.card_number = line2.substring(0, 9).replace(/</g, '');
            }
        }
    }

    return data;
}

// ─── Progress Steps Component ─────────────────────────────────
const ProgressBar = ({ step }: { step: Step }) => {
    const { colors: C } = useTheme();
    const steps = [
        { key: 'front', label: 'Recto' },
        { key: 'back', label: 'Verso' },
        { key: 'face', label: 'Visage' },
    ];
    const currentIdx = step === 'front' ? 0 : 1;

    return (
        <View style={progressStyles.container}>
            {steps.map((s, i) => {
                const isActive = i === currentIdx;
                const isDone = i < currentIdx;
                const bg = isDone ? C.success : isActive ? C.primary : 'rgba(255,255,255,0.2)';
                return (
                    <View key={s.key} style={progressStyles.stepRow}>
                        <View style={[progressStyles.dot, { backgroundColor: bg }]}>
                            {isDone && <Text style={progressStyles.check}>✓</Text>}
                        </View>
                        <Text style={[progressStyles.label, { color: isActive || isDone ? '#FFF' : 'rgba(255,255,255,0.5)' }]}>
                            {s.label}
                        </Text>
                        {i < steps.length - 1 && (
                            <View style={[progressStyles.line, { backgroundColor: isDone ? C.success : 'rgba(255,255,255,0.15)' }]} />
                        )}
                    </View>
                );
            })}
        </View>
    );
};

// ─── Animated Corner Component ────────────────────────────────
const AnimatedCorner = ({ pos, color, size = 28 }: { pos: 'TL' | 'TR' | 'BL' | 'BR'; color: string; size?: number }) => {
    const T = 3;
    const posMap: Record<string, any> = {
        TL: { top: -T, left: -T, borderTopWidth: T, borderLeftWidth: T, borderTopLeftRadius: 14 },
        TR: { top: -T, right: -T, borderTopWidth: T, borderRightWidth: T, borderTopRightRadius: 14 },
        BL: { bottom: -T, left: -T, borderBottomWidth: T, borderLeftWidth: T, borderBottomLeftRadius: 14 },
        BR: { bottom: -T, right: -T, borderBottomWidth: T, borderRightWidth: T, borderBottomRightRadius: 14 },
    };
    return <View style={[{ position: 'absolute', width: size, height: size, borderColor: color }, posMap[pos]]} />;
};

// ─── Main Screen ──────────────────────────────────────────────
export const IDCardCaptureScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();
    const { width: W, height: H } = useWindowDimensions();

    const FRAME_W = W * 0.88;
    const FRAME_H = FRAME_W * (54 / 85.6);
    const FRAME_TOP = Math.max(0, (H - FRAME_H) / 2 - 60);
    const FRAME_LEFT = (W - FRAME_W) / 2;

    // ── State ──
    const [step, setStep] = useState<Step>('front');
    const [detectionStatus, setDetectionStatus] = useState<DetectionStatus>('scanning');
    const [statusText, setStatusText] = useState('Placez le RECTO de votre CIN dans le cadre');
    const [frontUri, setFrontUri] = useState<string | null>(null);
    const [backUri, setBackUri] = useState<string | null>(null);
    const [parsedData, setParsedData] = useState<ParsedCardData>({});
    const [torchOn, setTorchOn] = useState(false);
    const [showFallback, setShowFallback] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [previewUri, setPreviewUri] = useState<string | null>(null);

    // ── Refs ──
    const cameraRef = useRef<CameraView>(null);
    const isMountedRef = useRef(true);
    const isProcessingRef = useRef(false);
    const confirmCountRef = useRef(0); // require 2 consecutive detections before capture

    // ── Animations ──
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const flipProgress = useRef(new Animated.Value(0)).current;

    const user = useAuthStore(state => state.user);
    const role = user?.role || 'passenger';

    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    // Pulse animation for the frame when detected
    useEffect(() => {
        if (detectionStatus === 'detected') {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.02, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [detectionStatus]);

    // ── Fallback timeout (or immediate if no ML Kit) ──
    useEffect(() => {
        if (detectionStatus === 'captured' || detectionStatus === 'transitioning') return;
        if (!ML_KIT_AVAILABLE) {
            // No native module → show manual capture button immediately
            setShowFallback(true);
            return;
        }
        setShowFallback(false);
        const timer = setTimeout(() => {
            if (isMountedRef.current && detectionStatus === 'scanning') {
                setShowFallback(true);
            }
        }, 45000);
        return () => clearTimeout(timer);
    }, [step, detectionStatus]);

    // ── Main scan loop (600ms) — only runs when ML Kit is available ──
    useEffect(() => {
        if (!ML_KIT_AVAILABLE) return; // no native module → manual capture only
        if (detectionStatus === 'captured' || detectionStatus === 'transitioning' || isUploading) return;

        let active = true;

        const scanFrame = async () => {
            if (!active || isProcessingRef.current || !cameraRef.current || !isMountedRef.current) return;
            if (detectionStatus === 'captured' || detectionStatus === 'transitioning') return;

            isProcessingRef.current = true;
            try {
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.3,
                    skipProcessing: true,
                });
                if (!photo || !active || !isMountedRef.current) return;

                // Resize for fast ML Kit processing
                const resized = await ImageManipulator.manipulateAsync(
                    photo.uri,
                    [{ resize: { width: 640 } }],
                    { compress: 0.4, format: ImageManipulator.SaveFormat.JPEG }
                );

                // Run ML Kit text recognition on-device
                const results = await mlkitScan!(resized.uri);
                if (!active || !isMountedRef.current) return;

                // Combine all recognized text
                const fullText = results.map((block: any) => block.text || '').join('\n');
                console.log(`[MLKit] Recognized ${fullText.length} chars`);

                const { detected, confidence } = detectCIN(fullText);

                if (detected) {
                    confirmCountRef.current += 1;
                    setStatusText(step === 'front' ? 'Carte détectée...' : 'Verso détecté...');
                    setDetectionStatus('detected');

                    // Require 2 consecutive positive detections to auto-capture
                    if (confirmCountRef.current >= 2) {
                        console.log(`[MLKit] Auto-capture! confidence=${confidence.toFixed(2)}`);
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        setDetectionStatus('captured');

                        // Parse MRZ data from the recognized text
                        if (step === 'front') {
                            const card = parseMRZ(fullText);
                            setParsedData(prev => ({ ...prev, ...card }));
                        }

                        // Take a high-quality capture for upload
                        const finalPhoto = await cameraRef.current!.takePictureAsync({
                            quality: 0.9,
                            skipProcessing: false,
                        });

                        if (finalPhoto && isMountedRef.current) {
                            if (step === 'front') {
                                setFrontUri(finalPhoto.uri);
                                setStatusText('✓ Recto capturé');
                                // Transition to verso after a brief delay
                                setTimeout(() => {
                                    if (isMountedRef.current) {
                                        setDetectionStatus('transitioning');
                                        setTimeout(() => {
                                            if (isMountedRef.current) {
                                                setStep('back');
                                                setDetectionStatus('scanning');
                                                setStatusText('Placez le VERSO de votre CIN dans le cadre');
                                                confirmCountRef.current = 0;
                                            }
                                        }, 2500);
                                    }
                                }, 1000);
                            } else {
                                setBackUri(finalPhoto.uri);
                                setStatusText('✓ Verso capturé');
                                // Both sides done → upload
                                setTimeout(() => {
                                    if (isMountedRef.current) {
                                        uploadBothSides(frontUri!, finalPhoto.uri);
                                    }
                                }, 800);
                            }
                        }
                    }
                } else {
                    confirmCountRef.current = 0;
                    if (detectionStatus !== 'captured' && detectionStatus !== 'transitioning') {
                        setDetectionStatus('scanning');
                        setStatusText(step === 'front'
                            ? 'Placez le RECTO de votre CIN dans le cadre'
                            : 'Placez le VERSO de votre CIN dans le cadre'
                        );
                    }
                }
            } catch (err: any) {
                console.warn('[MLKit] scan error:', err.message);
            } finally {
                isProcessingRef.current = false;
            }
        };

        const interval = setInterval(scanFrame, 600);
        // Kick off one immediately
        setTimeout(scanFrame, 300);

        return () => {
            active = false;
            clearInterval(interval);
        };
    }, [step, detectionStatus, isUploading, frontUri]);

    // ── Upload both sides + parsed data ──
    const uploadBothSides = async (recto: string, verso: string) => {
        setIsUploading(true);
        try {
            const formData = new FormData();
            formData.append('cin_recto', {
                uri: recto,
                type: 'image/jpeg',
                name: 'recto.jpg',
            } as any);
            formData.append('cin_verso', {
                uri: verso,
                type: 'image/jpeg',
                name: 'verso.jpg',
            } as any);

            // Append parsed card data
            if (parsedData.card_last_name) formData.append('card_last_name', parsedData.card_last_name);
            if (parsedData.card_first_name) formData.append('card_first_name', parsedData.card_first_name);
            if (parsedData.card_dob) formData.append('card_dob', parsedData.card_dob);
            if (parsedData.card_expiry) formData.append('card_expiry', parsedData.card_expiry);
            if (parsedData.card_number) formData.append('card_number', parsedData.card_number);

            await http.post('/verification/upload-cin', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 120_000,
            });

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            navigation.navigate('FaceCapture');
        } catch (err: any) {
            console.error('[Upload] CIN error:', err.message);
            Alert.alert('Erreur', "Impossible d'envoyer la pièce d'identité. Réessayez.");
            // Allow retry
            setDetectionStatus('scanning');
            setStep('front');
            setFrontUri(null);
            setBackUri(null);
            confirmCountRef.current = 0;
        } finally {
            setIsUploading(false);
        }
    };

    // ── Manual fallback capture ──
    const manualCapture = useCallback(async () => {
        if (!cameraRef.current) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
            if (!photo || !isMountedRef.current) return;

            setDetectionStatus('captured');
            if (step === 'front') {
                setFrontUri(photo.uri);
                setStatusText('✓ Recto capturé');
                setTimeout(() => {
                    if (isMountedRef.current) {
                        setDetectionStatus('transitioning');
                        setShowFallback(false);
                        setTimeout(() => {
                            if (isMountedRef.current) {
                                setStep('back');
                                setDetectionStatus('scanning');
                                setStatusText('Placez le VERSO de votre CIN dans le cadre');
                                confirmCountRef.current = 0;
                            }
                        }, 2500);
                    }
                }, 800);
            } else {
                setBackUri(photo.uri);
                setStatusText('✓ Verso capturé');
                setTimeout(() => {
                    if (isMountedRef.current) {
                        uploadBothSides(frontUri!, photo.uri);
                    }
                }, 800);
            }
        } catch {
            Alert.alert('Erreur', 'Capture échouée. Réessayez.');
        }
    }, [step, frontUri]);

    // ── Derived values ──
    const frameColor = useMemo(() => {
        switch (detectionStatus) {
            case 'detected': return '#22c55e';
            case 'captured': return '#22c55e';
            case 'transitioning': return '#22c55e';
            default: return '#FFFFFF';
        }
    }, [detectionStatus]);

    const statusColor = useMemo(() => {
        switch (detectionStatus) {
            case 'detected': return '#22c55e';
            case 'captured': return '#22c55e';
            case 'scanning': return '#FFFFFF';
            case 'transitioning': return '#FACC15';
            default: return '#FFFFFF';
        }
    }, [detectionStatus]);

    // ── Permission screen ──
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

    // ── Flip transition overlay ──
    if (detectionStatus === 'transitioning') {
        return (
            <View style={[styles.root, { backgroundColor: '#0A0A0A' }]}>
                <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
                <View style={styles.transitionOverlay}>
                    <View style={styles.flipIconContainer}>
                        <Animated.View style={[styles.flipCard, {
                            transform: [{ rotateY: flipProgress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }]
                        }]}>
                            <View style={styles.flipCardInner}>
                                <Text style={styles.flipEmoji}>🪪</Text>
                            </View>
                        </Animated.View>
                    </View>
                    <Typography variant="h3" style={{ color: '#FFF', marginTop: 30, textAlign: 'center' }}>
                        Retournez votre carte
                    </Typography>
                    <Typography variant="body" style={{ color: 'rgba(255,255,255,0.6)', marginTop: 10, textAlign: 'center' }}>
                        Présentez le verso de votre CIN
                    </Typography>
                    <ProgressBar step="back" />
                </View>
            </View>
        );
    }

    // ── Camera screen ──
    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torchOn}
            />

            {/* Dark overlay bands */}
            <View style={[styles.band, { top: 0, height: FRAME_TOP }]} />
            <View style={[styles.band, { top: FRAME_TOP + FRAME_H, bottom: 0 }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, left: 0, width: FRAME_LEFT }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, right: 0, width: FRAME_LEFT }]} />

            {/* Card frame guide */}
            <Animated.View style={[styles.frame, {
                width: FRAME_W, height: FRAME_H,
                top: FRAME_TOP, left: FRAME_LEFT,
                borderColor: frameColor,
                transform: [{ scale: pulseAnim }],
            }]}>
                <AnimatedCorner pos="TL" color={frameColor} />
                <AnimatedCorner pos="TR" color={frameColor} />
                <AnimatedCorner pos="BL" color={frameColor} />
                <AnimatedCorner pos="BR" color={frameColor} />

                {detectionStatus === 'captured' && (
                    <View style={styles.checkOverlay}>
                        <Text style={styles.bigCheck}>✓</Text>
                    </View>
                )}
            </Animated.View>

            {/* Header */}
            <View style={[styles.header, { paddingTop: Math.max(insets.top, 50) + 15 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
                    <ChevronLeft color="#FFF" size={26} />
                </TouchableOpacity>

                <ProgressBar step={step} />

                <TouchableOpacity onPress={() => setTorchOn(t => !t)} style={styles.headerBtn}>
                    {torchOn ? <Zap color="#FACC15" size={22} /> : <ZapOff color="#FFF" size={22} />}
                </TouchableOpacity>
            </View>

            {/* Status indicator */}
            <View style={styles.statusContainer}>
                <View style={[styles.statusPill, { borderColor: statusColor + '40' }]}>
                    {detectionStatus === 'scanning' && (
                        <View style={[styles.scanDot, { backgroundColor: statusColor }]} />
                    )}
                    {detectionStatus === 'detected' && (
                        <Text style={{ color: statusColor, fontSize: 14, marginRight: 8 }}>⬤</Text>
                    )}
                    {detectionStatus === 'captured' && (
                        <Text style={{ color: statusColor, fontSize: 16, marginRight: 8 }}>✓</Text>
                    )}
                    <Typography variant="bodyMedium" style={{ color: statusColor }}>
                        {statusText}
                    </Typography>
                </View>
            </View>

            {/* Footer — only shows fallback button or uploading state */}
            <View style={[styles.footer, { paddingBottom: insets.bottom + 30 }]}>
                {isUploading && (
                    <View style={styles.uploadingPill}>
                        <Typography variant="bodyMedium" style={{ color: '#FFF' }}>
                            Envoi en cours...
                        </Typography>
                    </View>
                )}

                {showFallback && !isUploading && detectionStatus === 'scanning' && (
                    <View>
                        <Typography variant="caption" style={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginBottom: 12 }}>
                            Détection automatique impossible
                        </Typography>
                        <Button
                            label="Capturer manuellement"
                            onPress={manualCapture}
                            fullWidth
                            size="lg"
                            leftIcon={<CameraIcon size={20} color="#FFF" />}
                        />
                    </View>
                )}

                {!showFallback && !isUploading && detectionStatus === 'scanning' && (
                    <View style={styles.tipsRow}>
                        <Typography variant="caption" style={{ color: 'rgba(255,255,255,0.5)' }}>
                            Capture automatique • Fond uni • Bonne lumière
                        </Typography>
                    </View>
                )}
            </View>
        </View>
    );
};

// ─── Styles ───────────────────────────────────────────────────
const progressStyles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        marginHorizontal: 10,
    },
    stepRow: { flexDirection: 'row', alignItems: 'center' },
    dot: {
        width: 22, height: 22, borderRadius: 11,
        alignItems: 'center', justifyContent: 'center',
    },
    check: { color: '#FFF', fontSize: 11, fontWeight: '700' },
    label: { fontSize: 11, fontWeight: '600', marginLeft: 4, marginRight: 4 },
    line: { width: 20, height: 2, borderRadius: 1, marginHorizontal: 2 },
});

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
    iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },

    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.65)' },
    frame: { position: 'absolute', borderWidth: 1.5, borderRadius: 16 },

    checkOverlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(34,197,94,0.15)', borderRadius: 14,
    },
    bigCheck: { fontSize: 60, color: '#22c55e' },

    header: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
    },
    headerBtn: {
        width: 44, height: 44, borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignItems: 'center', justifyContent: 'center',
    },

    statusContainer: {
        position: 'absolute', bottom: 180, left: 0, right: 0,
        alignItems: 'center',
    },
    statusPill: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 20, paddingVertical: 10,
        borderRadius: 30, borderWidth: 1,
        backgroundColor: 'rgba(0,0,0,0.55)',
    },
    scanDot: {
        width: 8, height: 8, borderRadius: 4, marginRight: 10,
    },

    footer: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: spacing.xl,
    },
    tipsRow: { alignItems: 'center', marginBottom: 10 },
    uploadingPill: {
        alignSelf: 'center',
        paddingHorizontal: 24, paddingVertical: 12,
        borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)',
        marginBottom: 10,
    },

    // Transition screen
    transitionOverlay: {
        flex: 1, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: 40,
    },
    flipIconContainer: { width: 120, height: 80, perspective: 1000 as any },
    flipCard: { width: 120, height: 80 },
    flipCardInner: {
        width: 120, height: 80, borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    },
    flipEmoji: { fontSize: 40 },
});

export default IDCardCaptureScreen;
