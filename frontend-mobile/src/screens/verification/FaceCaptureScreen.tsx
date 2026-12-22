import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, StatusBar, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Camera as CameraIcon, ChevronLeft } from 'lucide-react-native';
import Svg, { Defs, Rect, Mask, Ellipse } from 'react-native-svg';
import { Typography, Button } from '../../components/index';
import { spacing } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
// NOTE: expo-image-manipulator is NOT imported — the installed v55 native module
// is incompatible with SDK 54 and throws at runtime, killing the liveness loop.
// We control upload size via takePictureAsync quality instead.
import http from '../../services/http';
import { deleteTempFiles } from '../../utils/tempFiles';

const { width, height } = Dimensions.get('window');
const OVAL_WIDTH = 280;
const OVAL_HEIGHT = 380;
const OVAL_X = width / 2;
const OVAL_Y = height * 0.42;

type NavProp = NativeStackNavigationProp<any>;

const BG_COLOR = '#0A0A0A';
const PRIMARY_COLOR = '#22c55e';
const TEXT_PRIMARY = '#F8FAFC';

export const FaceCaptureScreen = () => {
    const { colors: C } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();
    const cameraRef = useRef<CameraView>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isLive, setIsLive] = useState(false);
    const [isMatched, setIsMatched] = useState(false);
    const [livenessScore, setLivenessScore] = useState(0);
    const [statusMsg, setStatusMsg] = useState('Vérification...');
    const isPollingRef = useRef(false);
    const isMountedRef = useRef(true);
    const consecutiveLiveRef = useRef(0); // require 2 consecutive live frames
    const matchOkRef = useRef(0);         // consecutive frames matching the ID portrait
    const mismatchRef = useRef(0);        // consecutive frames clearly NOT the ID person
    const impostorRef = useRef(false);    // impostor detected — loop stopped
    const autoCaptureRef = useRef(false); // auto-capture fires once per validation

    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    // 60 second timeout
    useEffect(() => {
        const timeout = setTimeout(() => {
            if (isMountedRef.current && !isLive && !isProcessing && !impostorRef.current) {
                Alert.alert('Délai expiré', 'Impossible de valider, réessayez dans de meilleures conditions');
                navigation.goBack();
            }
        }, 60000);
        return () => clearTimeout(timeout);
    }, [isLive, isProcessing, navigation]);

    const checkLiveness = useCallback(async () => {
        if (isPollingRef.current || !cameraRef.current || !isMountedRef.current || isProcessing || impostorRef.current) return;
        isPollingRef.current = true;
        let frameUri: string | undefined;
        try {
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.5, skipProcessing: true });
            frameUri = photo?.uri;
            if (!photo || !isMountedRef.current) return;

            const formData = new FormData();
            formData.append('image', { uri: photo.uri, type: 'image/jpeg', name: 'frame.jpg' } as any);

            const res = await http.post('/verification/check-liveness', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 8000,
            });

            if (!isMountedRef.current) return;

            const data = res.data?.data;
            const score = data?.score || 0;
            // Trust the server's decision; require an actual detected face
            const frameLive = !!(data?.live && data?.faceDetected);
            const matchRaw: number | null = typeof data?.matchRaw === 'number' ? data.matchRaw : null;
            setLivenessScore(score);

            // Debounce: 2 consecutive live frames to validate; a single borderline
            // miss doesn't immediately revoke (avoids button flicker)
            if (frameLive) {
                consecutiveLiveRef.current = Math.min(consecutiveLiveRef.current + 1, 4);
            } else {
                consecutiveLiveRef.current = Math.max(consecutiveLiveRef.current - 2, 0);
            }
            const live = consecutiveLiveRef.current >= 2;
            setIsLive(live);

            // ── Real-time match vs the ID portrait ──
            // same person raw >= 0.35; clear impostor < 0.20; the 0.20–0.35
            // ambiguous zone ALSO accumulates (slower) — otherwise a
            // borderline impostor (~0.25) leaves the screen stuck forever
            // on "Comparaison avec la pièce..."
            if (matchRaw !== null && data?.faceDetected) {
                if (matchRaw >= 0.35) {
                    matchOkRef.current = Math.min(matchOkRef.current + 1, 4);
                    mismatchRef.current = 0;
                } else if (matchRaw < 0.20) {
                    mismatchRef.current += 2;
                    matchOkRef.current = 0;
                } else {
                    mismatchRef.current += 1;
                    matchOkRef.current = Math.max(matchOkRef.current - 1, 0);
                }
            }
            // No ID embedding available (extraction pending/failed): don't block —
            // the final server-side verification still enforces the match
            const matched = matchRaw === null ? true : matchOkRef.current >= 2;
            setIsMatched(matched);

            // ── Early impostor exit: clear mismatches count double, ambiguous
            // frames count single — either way the user gets an answer within
            // ~4–8s instead of waiting forever. No upload, straight back to
            // the ID scan ──
            if (mismatchRef.current >= 10 && !impostorRef.current) {
                impostorRef.current = true;
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                Alert.alert(
                    'Identité non confirmée',
                    "Ce n'est pas vous sur cette pièce d'identité. Veuillez scanner VOTRE propre CIN ou permis de conduire.",
                    [{ text: 'Scanner ma pièce', onPress: () => navigation.replace('IDCardCapture') }],
                    { cancelable: false }
                );
                return;
            }

            if (live && matched) {
                setStatusMsg(matchRaw !== null ? 'Visage reconnu ✓' : 'Visage validé ✓');
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } else if (live && !matched) {
                setStatusMsg('Comparaison avec la pièce...');
            } else if (!data?.faceDetected) {
                setStatusMsg('Approchez votre visage');
            } else if (score < 0.40) {
                setStatusMsg('Plus de lumière sur votre visage');
            } else {
                setStatusMsg('Vérification...');
            }
        } catch (e: any) {
            console.warn('[FaceCapture] checkLiveness failed:', e?.message, e?.response?.status);
        } finally {
            isPollingRef.current = false;
            await deleteTempFiles(frameUri);
        }
    }, [isProcessing]);

    useEffect(() => {
        if (isProcessing) return;
        let active = true;
        const poll = async () => {
            if (!active) return;
            await checkLiveness();
            if (active) setTimeout(poll, 800);
        };
        const timer = setTimeout(poll, 800);
        return () => { active = false; clearTimeout(timer); };
    }, [checkLiveness, isProcessing]);

    // ── Auto-capture: as soon as the face is live AND matches the ID portrait,
    // snap and submit without any button press (hands-free, like the ID scan) ──
    useEffect(() => {
        if (!isLive || !isMatched || isProcessing || autoCaptureRef.current || impostorRef.current) return;
        setStatusMsg('Visage reconnu ✓ — capture...');
        const timer = setTimeout(() => {
            if (isMountedRef.current && !autoCaptureRef.current && !impostorRef.current) {
                autoCaptureRef.current = true;
                handleFinalCapture();
            }
        }, 600); // brief beat so the user sees the green state; cancelled if validation drops
        return () => clearTimeout(timer);
    }, [isLive, isMatched, isProcessing]);

    const handleFinalCapture = async () => {
        if (!cameraRef.current || isProcessing) return;
        setIsProcessing(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        let selfieUri: string | undefined;
        try {
            // Wait for any in-flight liveness frame to release the camera —
            // two concurrent takePictureAsync calls can fail or hang
            const waitStart = Date.now();
            while (isPollingRef.current && Date.now() - waitStart < 3000) {
                await new Promise(r => setTimeout(r, 100));
            }

            const finalPhoto = await cameraRef.current.takePictureAsync({ quality: 0.8 });
            selfieUri = finalPhoto?.uri;
            if (finalPhoto) {
                const formData = new FormData();
                formData.append('selfie', {
                    uri: finalPhoto.uri,
                    type: 'image/jpeg',
                    name: 'selfie.jpg'
                } as any);

                await http.post('/verification/upload-face', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    timeout: 120000, // 2 minutes for file uploads over mobile network
                });

                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                navigation.navigate('VerificationPending');
            }
        } catch (e: any) {
            console.error("Upload face error:", e?.response?.status, e?.message);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

            const code = e?.response?.data?.errors?.code;
            const serverMsg = e?.response?.data?.message;

            if (code === 'FACE_MISMATCH') {
                // Impostor attempt: the backend already reset the dossier —
                // send the user back to scan THEIR OWN document
                Alert.alert(
                    'Identité non confirmée',
                    "Ce n'est pas vous sur cette pièce d'identité. Veuillez scanner VOTRE propre CIN ou permis de conduire.",
                    [{ text: 'Scanner ma pièce', onPress: () => navigation.replace('IDCardCapture') }],
                    { cancelable: false }
                );
                return;
            }

            if (code === 'ID_UNREADABLE') {
                // The ID photo has no readable portrait — rescan the document
                Alert.alert(
                    'Pièce illisible',
                    serverMsg || 'La photo de votre pièce est illisible. Rescannez-la avec moins de reflets.',
                    [{ text: 'Rescanner', onPress: () => navigation.replace('IDCardCapture') }],
                    { cancelable: false }
                );
                return;
            }

            if (code === 'LIVENESS_FAILED' || code === 'NO_FACE') {
                // Bad capture — stay on this screen and let the loop revalidate
                setIsLive(false);
                setIsMatched(false);
                consecutiveLiveRef.current = 0;
                matchOkRef.current = 0;
                autoCaptureRef.current = false;
                Alert.alert('Photo non valide', serverMsg || 'Reprenez le selfie avec un meilleur éclairage.');
                return;
            }

            autoCaptureRef.current = false; // generic failure — allow another auto attempt
            Alert.alert('Erreur', serverMsg || 'Impossible d\'envoyer la photo. Réessayez.');
        } finally {
            setIsProcessing(false);
        }
    };

    if (!permission) return <View style={[styles.container, { backgroundColor: BG_COLOR }]} />;

    if (!permission.granted) {
        return (
            <View style={[styles.permissionContainer, { backgroundColor: BG_COLOR }]}>
                <View style={[styles.iconBox, { backgroundColor: PRIMARY_COLOR + '15' }]}>
                    <CameraIcon size={40} color={PRIMARY_COLOR} />
                </View>
                <Typography variant="h3" style={{ color: TEXT_PRIMARY, marginBottom: spacing.md, textAlign: 'center' }}>
                    Permission caméra requise
                </Typography>
                <Button label="Autoriser l'accès" onPress={requestPermission} size="lg" />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: BG_COLOR }]}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            
            <View style={styles.cameraContainer}>
                <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFillObject}
                    facing="front"
                    animateShutter={false}
                />

                <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
                    <Defs>
                        <Mask id="mask" x="0" y="0" height="100%" width="100%">
                            <Rect height="100%" width="100%" fill="#fff" />
                            <Ellipse cx={OVAL_X} cy={OVAL_Y} rx={OVAL_WIDTH / 2} ry={OVAL_HEIGHT / 2} fill="black" />
                        </Mask>
                    </Defs>
                    <Rect height="100%" width="100%" fill="rgba(0,0,0,0.7)" mask="url(#mask)" />
                    <Ellipse
                        cx={OVAL_X} cy={OVAL_Y}
                        rx={OVAL_WIDTH / 2} ry={OVAL_HEIGHT / 2}
                        stroke={isLive ? PRIMARY_COLOR : '#EF4444'}
                        strokeWidth="4"
                        strokeDasharray="10, 10"
                        fill="transparent"
                    />
                </Svg>

                <View style={[styles.header, { paddingTop: Math.max(insets.top, 50) + 15 }]}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                        <ChevronLeft color="#FFF" size={28} />
                    </TouchableOpacity>
                    <Typography variant="h4" style={{ color: '#FFF' }}>Vérification du visage</Typography>
                    <View style={{ width: 44 }} />
                </View>

                <View style={styles.statusSection}>
                    <View style={[styles.statusPill, { borderColor: isLive ? PRIMARY_COLOR : '#EF4444' }]}>
                        <View style={[styles.statusDot, { backgroundColor: isLive ? PRIMARY_COLOR : '#EF4444' }]} />
                        <Typography variant="bodyMedium" style={{ color: isLive ? PRIMARY_COLOR : '#EF4444' }}>{statusMsg}</Typography>
                    </View>
                    {/* Real-time confidence: green >= 65% (threshold), amber while detecting */}
                    <View style={styles.scorePill}>
                        <View style={[styles.scoreBarTrack]}>
                            <View style={[styles.scoreBarFill, {
                                width: `${Math.min(Math.round(livenessScore * 100), 100)}%`,
                                backgroundColor: livenessScore >= 0.65 ? PRIMARY_COLOR : livenessScore >= 0.45 ? '#FACC15' : '#EF4444',
                            }]} />
                        </View>
                        <Typography variant="caption" style={{ color: '#FFF', fontVariant: ['tabular-nums'], minWidth: 38, textAlign: 'right' }}>
                            {Math.round(livenessScore * 100)}%
                        </Typography>
                    </View>
                </View>

                <View style={[styles.cameraFooter, { paddingBottom: insets.bottom + 30 }]}>
                    {((isLive && isMatched) || isProcessing) && (
                        <Button
                            label={isProcessing ? "Envoi..." : "Prendre Selfie"}
                            onPress={handleFinalCapture}
                            loading={isProcessing}
                            fullWidth
                            size="lg"
                            style={{ backgroundColor: PRIMARY_COLOR }}
                            textStyle={{ color: '#0A0A0A', fontWeight: 'bold' }}
                        />
                    )}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    cameraContainer: { flex: 1, position: 'relative' },
    permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
    iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
    header: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
    },
    iconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
    statusSection: {
        position: 'absolute', bottom: 180, left: 0, right: 0,
        alignItems: 'center',
    },
    statusPill: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10,
        borderRadius: 30, borderWidth: 1, backgroundColor: 'rgba(0,0,0,0.6)'
    },
    statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
    scorePill: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        marginTop: 10, paddingHorizontal: 16, paddingVertical: 8,
        borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)',
        width: 200,
    },
    scoreBarTrack: {
        flex: 1, height: 6, borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden',
    },
    scoreBarFill: { height: '100%', borderRadius: 3 },
    cameraFooter: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: spacing.xl,
    },
});

export default FaceCaptureScreen;
