import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Dimensions, SafeAreaView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { ChevronLeft, RefreshCcw } from 'lucide-react-native';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { API_URL } from '../../constants/config';

const { width: SCREEN_W } = Dimensions.get('window');
const FRAME_W = SCREEN_W * 0.85;
const FRAME_H = FRAME_W * 0.63; // ratio exact CIN algérienne (85.6×54mm)

const CORNER_SIZE = 24;
const CORNER_THICKNESS = 4;

type CardStatus = 'idle' | 'good' | 'too_far' | 'bad_angle';
type NavProp = NativeStackNavigationProp<any>;

export const IDCardCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();
    const [step, setStep] = useState<'front' | 'back'>('front');
    const [frontUri, setFrontUri] = useState<string | null>(null);
    const [previewUri, setPreviewUri] = useState<string | null>(null);
    
    const [isCapturing, setIsCapturing] = useState(false);
    const [cardStatus, setCardStatus] = useState<CardStatus>('idle');

    const cameraRef = useRef<CameraView>(null);
    const user = useAuthStore(state => state.user);
    const role = user?.role || 'passenger';

    // ─────────────────────────────────────────────────────────────────
    // Real-time API Polling (Recto only)
    // ─────────────────────────────────────────────────────────────────
    useEffect(() => {
        if (previewUri || isCapturing) return;

        if (step === 'back') {
            // Le verso n'a pas de visage, validation immédiate (ou manuelle)
            setCardStatus('good');
            return;
        }

        setCardStatus('idle');
        let isPolling = true;

        const pollDetection = async () => {
            if (!isPolling || !cameraRef.current || isCapturing || previewUri || step !== 'front') return;

            try {
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.2, // Très basse qualité juste pour la détection
                    skipProcessing: true,
                });

                if (!photo) return;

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
                        setCardStatus('idle');
                    } else if (!result.isCentered) {
                        setCardStatus('bad_angle');
                    } else if (!result.isCloseEnough) {
                        setCardStatus('too_far');
                    } else {
                        setCardStatus('good');
                    }
                }
            } catch (e) {
                // Silently ignore network errors during background polling
            }

            if (isPolling) {
                 // Polling toutes les 1.5s
                setTimeout(pollDetection, 1500);
            }
        };

        const timeoutId = setTimeout(pollDetection, 1000);

        return () => {
            isPolling = false;
            clearTimeout(timeoutId);
        };
    }, [step, isCapturing, previewUri]);


    if (!permission) {
        return <View style={styles.container} />; // loading
    }

    if (!permission.granted) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.permissionContainer}>
                    <Text style={styles.permissionText}>Nous avons besoin d'accéder à votre caméra pour la vérification.</Text>
                    <Button title="Autoriser la caméra" onPress={requestPermission} />
                </View>
            </SafeAreaView>
        );
    }

    const handleCapture = async () => {
        if (!cameraRef.current || isCapturing || cardStatus !== 'good') return;
        
        setIsCapturing(true);
        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.95, // Haute qualité pour l'IA et l'OCR
                skipProcessing: false,
                exif: true,
            });
            if (photo) setPreviewUri(photo.uri);
        } catch (e) {
            console.error('[IDCardScanner] capture error:', e);
        } finally {
            setIsCapturing(false);
        }
    };

    const handleConfirm = () => {
        if (step === 'front') {
            setFrontUri(previewUri);
            setPreviewUri(null);
            setStep('back');
        } else {
            navigation.navigate('LivenessCapture', {
                cinRectoUri: frontUri!,
                cinVersoUri: previewUri,
                role: role
            });
        }
    };

    const frameColor = {
        idle:      '#FFFFFF',
        good:      '#00FF88',  // Vert = parfait
        too_far:   '#FF9500',  // Orange = trop loin
        bad_angle: '#FF3B30',  // Rouge = mauvais angle
    }[cardStatus];

    const statusMessage = {
        idle:      step === 'front' ? 'Placez le RECTO et centrez le visage' : 'Centrez le VERSO de la carte',
        good:      'Parfait — appuyez pour capturer',
        too_far:   'Rapprochez la carte',
        bad_angle: 'Tenez la carte bien droite',
    }[cardStatus];

    const canCapture = cardStatus === 'good' && !isCapturing;

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <ChevronLeft color="#0F172A" size={24} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>
                    {step === 'front' ? 'Recto CIN' : 'Verso CIN'}
                </Text>
                <Text style={styles.stepText}>{step === 'front' ? '1/2' : '2/2'}</Text>
            </View>

            {previewUri ? (
                <View style={styles.previewContainer}>
                    <Image source={{ uri: previewUri }} style={styles.previewImage} />
                    <View style={styles.actionCard}>
                        <Text style={styles.actionTitle}>Photo claire et lisible ?</Text>
                        <View style={styles.btnRow}>
                            <TouchableOpacity style={styles.retakeBtn} onPress={() => setPreviewUri(null)}>
                                <RefreshCcw size={20} color="#64748B" />
                                <Text style={styles.retakeText}>Reprendre</Text>
                            </TouchableOpacity>
                            <Button
                                title={step === 'front' ? "Confirmer le recto" : "Confirmer et Suivant"}
                                onPress={handleConfirm}
                                style={{ flex: 1, paddingVertical: 14 }}
                            />
                        </View>
                    </View>
                </View>
            ) : (
                <View style={styles.cameraContainer}>
                    <CameraView ref={cameraRef} style={StyleSheet.absoluteFillObject} facing="back" />
                    
                    {/* Dark Overlays & Custom Target Frame */}
                    <View style={styles.overlayWrapper}>
                        {/* Top Overlay */}
                        <View style={styles.overlayTop}>
                            {step === 'back' && (
                                <Text style={styles.overlayHintText}>
                                    Nécessaire pour vérifier votre adresse et la validité de la carte.
                                </Text>
                            )}
                        </View>

                        {/* Middle Row with side overlays and transparent hole */}
                        <View style={{ flexDirection: 'row', height: FRAME_H }}>
                            <View style={styles.overlaySide} />
                            
                            <View style={[styles.frame, { borderColor: frameColor, width: FRAME_W }]}>
                                {/* Coins */}
                                <View style={[styles.corner, styles.cornerTL]} />
                                <View style={[styles.corner, styles.cornerTR]} />
                                <View style={[styles.corner, styles.cornerBL]} />
                                <View style={[styles.corner, styles.cornerBR]} />

                                {/* Cadre Visage (Indicateur visuel pour le recto) */}
                                {step === 'front' && (
                                    <View style={[styles.faceZone, { borderColor: frameColor === '#FFFFFF' ? 'rgba(255,255,255,0.35)' : frameColor }]}>
                                        <Text style={[styles.faceZoneText, { color: frameColor === '#FFFFFF' ? 'rgba(255,255,255,0.7)' : frameColor }]}>visage</Text>
                                    </View>
                                )}
                            </View>

                            <View style={styles.overlaySide} />
                        </View>

                        {/* Bottom Overlay with Status Badge */}
                        <View style={styles.overlayBottom}>
                            <View style={[styles.statusBadge, { borderColor: frameColor }]}>
                                <View style={[styles.statusDot, { backgroundColor: frameColor }]} />
                                <Text style={[styles.statusText, { color: frameColor }]}>{statusMessage}</Text>
                            </View>
                        </View>
                    </View>

                    {/* Bottom Action Area */}
                    <View style={styles.bottomActions}>
                        <TouchableOpacity
                            style={[
                                styles.captureBtnInner,
                                canCapture ? { borderColor: frameColor } : { borderColor: '#475569' }
                            ]}
                            onPress={handleCapture}
                            disabled={!canCapture}
                            activeOpacity={0.8}
                        >
                            <View style={[
                                styles.captureBtnCore,
                                canCapture ? { backgroundColor: frameColor } : { backgroundColor: '#334155' }
                            ]} />
                        </TouchableOpacity>
                        <Text style={[styles.captureHint, !canCapture && { color: '#64748B' }]}>
                            {isCapturing ? 'Capture...' : 'Appuyez pour capturer'}
                        </Text>
                    </View>
                </View>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    permissionText: { fontSize: 16, marginBottom: 20, textAlign: 'center', color: '#0F172A', fontFamily: 'Inter-Medium' },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        justifyContent: 'space-between',
        backgroundColor: '#FFFFFF',
        zIndex: 10
    },
    backBtn: { padding: 8 },
    headerTitle: { fontSize: 18, fontFamily: 'Inter-Bold', color: '#0F172A' },
    stepText: { fontSize: 16, fontFamily: 'Inter-SemiBold', color: '#10B981' },

    cameraContainer: { flex: 1, position: 'relative' },
    
    // ─── OVERLAYS ──────────────────────────────────────────────────────────
    overlayWrapper: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
    },
    overlayTop: { 
        flex: 1, 
        backgroundColor: 'rgba(0,0,0,0.75)', 
        justifyContent: 'flex-end', 
        alignItems: 'center',
        paddingBottom: 24
    },
    overlaySide: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)' },
    overlayBottom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', paddingTop: 24, alignItems: 'center' },
    overlayHintText: {
        color: '#10B981',
        fontSize: 14,
        fontFamily: 'Inter-Medium',
        textAlign: 'center',
        paddingHorizontal: 32,
    },

    // ─── CADRE DE LA CARTE ─────────────────────────────────────────────────
    frame: {
        borderWidth: 2, 
        borderRadius: 12,
        position: 'relative',
        backgroundColor: 'transparent'
    },
    corner: {
        position: 'absolute',
        width: CORNER_SIZE, 
        height: CORNER_SIZE,
    },
    cornerTL: {
        top: -CORNER_THICKNESS, left: -CORNER_THICKNESS,
        borderTopWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS,
        borderColor: '#fff', borderTopLeftRadius: 12,
    },
    cornerTR: {
        top: -CORNER_THICKNESS, right: -CORNER_THICKNESS,
        borderTopWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS,
        borderColor: '#fff', borderTopRightRadius: 12,
    },
    cornerBL: {
        bottom: -CORNER_THICKNESS, left: -CORNER_THICKNESS,
        borderBottomWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS,
        borderColor: '#fff', borderBottomLeftRadius: 12,
    },
    cornerBR: {
        bottom: -CORNER_THICKNESS, right: -CORNER_THICKNESS,
        borderBottomWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS,
        borderColor: '#fff', borderBottomRightRadius: 12,
    },
    faceZone: {
        position: 'absolute', 
        left: 20, 
        top: '15%',
        width: 70, 
        bottom: '20%',
        borderWidth: 1.5,
        borderRadius: 8, 
        justifyContent: 'flex-end',
        alignItems: 'center', 
        paddingBottom: 6,
    },
    faceZoneText: {
        fontSize: 10, 
        fontFamily: 'Inter-Medium'
    },

    // ─── STATUS BADGE ──────────────────────────────────────────────────────
    statusBadge: {
        flexDirection: 'row', 
        alignItems: 'center', 
        gap: 8,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 20, 
        paddingVertical: 10,
        borderRadius: 24, 
        borderWidth: 1.5,
    },
    statusDot:  { width: 10, height: 10, borderRadius: 5 },
    statusText: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

    // ─── ACTIONS (Bas) ─────────────────────────────────────────────────────
    bottomActions: {
        position: 'absolute',
        bottom: 0, width: '100%',
        paddingBottom: 40,
        paddingTop: 20,
        alignItems: 'center',
        backgroundColor: '#000000',
    },
    captureBtnInner: {
        width: 76, height: 76,
        borderRadius: 38,
        borderWidth: 4,
        justifyContent: 'center', alignItems: 'center',
        marginBottom: 12,
        backgroundColor: '#000'
    },
    captureBtnCore: {
        width: 58, height: 58,
        borderRadius: 29,
    },
    captureHint: { color: '#FFFFFF', fontFamily: 'Inter-Medium', fontSize: 14 },

    // ─── PREVIEW ───────────────────────────────────────────────────────────
    previewContainer: { flex: 1, backgroundColor: '#000' },
    previewImage: { flex: 1, resizeMode: 'contain' },
    actionCard: {
        backgroundColor: '#FFF',
        padding: 24,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    actionTitle: { fontSize: 18, fontFamily: 'Inter-Bold', color: '#0F172A', marginBottom: 20, textAlign: 'center' },
    btnRow: { flexDirection: 'row', gap: 12 },
    retakeBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12,
        gap: 8, paddingVertical: 14
    },
    retakeText: { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 16 }
});
