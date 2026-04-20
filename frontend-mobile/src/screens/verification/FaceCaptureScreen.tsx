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
import * as ImageManipulator from 'expo-image-manipulator';
import http from '../../services/http';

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
    const [livenessScore, setLivenessScore] = useState(0);
    const [statusMsg, setStatusMsg] = useState('Vérification...');
    const isPollingRef = useRef(false);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    // 60 second timeout
    useEffect(() => {
        const timeout = setTimeout(() => {
            if (isMountedRef.current && !isLive && !isProcessing) {
                Alert.alert('Délai expiré', 'Impossible de valider, réessayez dans de meilleures conditions');
                navigation.goBack();
            }
        }, 60000);
        return () => clearTimeout(timeout);
    }, [isLive, isProcessing, navigation]);

    const checkLiveness = useCallback(async () => {
        if (isPollingRef.current || !cameraRef.current || !isMountedRef.current || isProcessing) return;
        isPollingRef.current = true;
        try {
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.3, skipProcessing: true });
            if (!photo || !isMountedRef.current) return;

            const manipResult = await ImageManipulator.manipulateAsync(
                photo.uri,
                [{ resize: { width: 640 } }],
                { compress: 0.3, format: ImageManipulator.SaveFormat.JPEG }
            );

            const formData = new FormData();
            formData.append('image', { uri: manipResult.uri, type: 'image/jpeg', name: 'frame.jpg' } as any);

            const res = await http.post('/verification/check-liveness', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 8000,
            });

            if (!isMountedRef.current) return;

            const data = res.data?.data;
            const score = data?.score || 0;
            const live = score >= 0.65;
            console.log('[FaceCapture] score=', score.toFixed(2), 'live=', live, 'faceDetected=', data?.faceDetected);
            setLivenessScore(score);
            setIsLive(live);

            if (live) {
                setStatusMsg('Visage validé ✓');
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } else if (!data?.faceDetected) {
                setStatusMsg('Approchez votre visage');
            } else if (score < 0.45) {
                setStatusMsg('Mauvais éclairage');
            } else {
                setStatusMsg('Vérification...');
            }
        } catch (e: any) {
            console.warn('[FaceCapture] checkLiveness failed:', e?.message, e?.response?.status, e?.response?.data);
        } finally {
            isPollingRef.current = false;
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

    const handleFinalCapture = async () => {
        if (!cameraRef.current || isProcessing) return;
        setIsProcessing(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        try {
            const finalPhoto = await cameraRef.current.takePictureAsync({ quality: 0.8 });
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
            console.error("Upload face error:", e);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert("Erreur", "Impossible de uploader la photo. Réessayez.");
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
                </View>

                <View style={[styles.cameraFooter, { paddingBottom: insets.bottom + 30 }]}>
                    {(isLive || isProcessing) && (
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
    cameraFooter: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: spacing.xl,
    },
});

export default FaceCaptureScreen;
