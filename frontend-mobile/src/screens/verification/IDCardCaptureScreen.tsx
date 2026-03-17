import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Dimensions, SafeAreaView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { ChevronLeft, RefreshCcw } from 'lucide-react-native';
import { Button } from '../../components/common/Button';
import { useAuthStore } from '../../store/authStore';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

const { width } = Dimensions.get('window');
const FRAME_WIDTH = width * 0.85;
const FRAME_HEIGHT = FRAME_WIDTH * 0.63; // ID Card aspect ratio ~1.58

type NavProp = NativeStackNavigationProp<any>;

export const IDCardCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();
    const [step, setStep] = useState<'front' | 'back'>('front');
    const [frontUri, setFrontUri] = useState<string | null>(null);
    const [previewUri, setPreviewUri] = useState<string | null>(null);

    const cameraRef = useRef<CameraView>(null);
    const user = useAuthStore(state => state.user);
    const role = user?.role || 'passenger';

    if (!permission) {
        return <View style={styles.container} />; // loading
    }

    if (!permission.granted) {
        return (
            <View style={styles.permissionContainer}>
                <Text style={styles.permissionText}>Nous avons besoin d'accéder à votre caméra</Text>
                <Button title="Autoriser" onPress={requestPermission} />
            </View>
        );
    }

    const handleCapture = async () => {
        if (cameraRef.current) {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.85,
                skipProcessing: false,
            });
            setPreviewUri(photo.uri);
        }
    };

    const handleRetake = () => {
        setPreviewUri(null);
    };

    const handleConfirm = async () => {
        if (step === 'front') {
            setFrontUri(previewUri);
            setPreviewUri(null);
            setStep('back');
        } else {
            navigation.navigate('LivenessCapture', {
                cinRectoUri: frontUri!,
                cinVersoUri: previewUri,
                role: role // Use the actual user role
            });
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <ChevronLeft color="#0F172A" size={24} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Scannez votre CIN</Text>
                <Text style={styles.stepText}>{step === 'front' ? '1/2' : '2/2'}</Text>
            </View>

            {previewUri ? (
                <View style={styles.previewContainer}>
                    <Image source={{ uri: previewUri }} style={styles.previewImage} />
                    <View style={styles.actionCard}>
                        <Text style={styles.actionTitle}>Photo claire et lisible ?</Text>
                        <View style={styles.btnRow}>
                            <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake}>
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
                    <CameraView
                        ref={cameraRef}
                        style={StyleSheet.absoluteFillObject}
                        facing="back"
                    />

                    {/* Overlay Box */}
                    <View style={styles.overlay}>
                        <View style={styles.frameInstruction}>
                            <Text style={styles.overlayText}>
                                {step === 'front' ? 'Placez le RECTO de votre carte' : 'Placez le VERSO de votre carte'}
                            </Text>
                            {step === 'back' && (
                                <Text style={styles.overlaySubtitle}>
                                    Nécessaire pour vérifier votre adresse et la validité
                                </Text>
                            )}
                        </View>

                        <View style={[styles.targetFrame, { width: FRAME_WIDTH, height: FRAME_HEIGHT }]}>
                            {/* Corner markers */}
                            <View style={[styles.corner, styles.tl]} />
                            <View style={[styles.corner, styles.tr]} />
                            <View style={[styles.corner, styles.bl]} />
                            <View style={[styles.corner, styles.br]} />
                        </View>
                    </View>

                    {/* Bottom Card */}
                    <View style={styles.bottomCard}>
                        <TouchableOpacity style={styles.captureBtnInner} onPress={handleCapture}>
                             <View style={styles.captureBtnCore} />
                        </TouchableOpacity>
                        <Text style={styles.captureHint}>Appuyez pour capturer</Text>
                    </View>
                </View>
            )}

        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    permissionText: { fontSize: 16, marginBottom: 20, textAlign: 'center', color: '#0F172A' },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        justifyContent: 'space-between'
    },
    backBtn: { padding: 8 },
    headerTitle: { fontSize: 18, fontFamily: 'Inter-Bold', color: '#0F172A' },
    stepText: { fontSize: 16, fontFamily: 'Inter-SemiBold', color: '#10B981' },

    cameraContainer: { flex: 1, position: 'relative' },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    frameInstruction: {
        position: 'absolute',
        top: '12%',
        backgroundColor: 'rgba(0,0,0,0.8)',
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 16,
        alignItems: 'center',
        width: '80%',
    },
    overlayText: {
        color: '#FFF',
        fontSize: 17,
        fontFamily: 'Inter-Bold',
        textAlign: 'center'
    },
    overlaySubtitle: {
        color: '#10B981',
        fontSize: 13,
        fontFamily: 'Inter-Medium',
        marginTop: 6,
        textAlign: 'center'
    },
    targetFrame: {
        borderWidth: 2,
        borderColor: 'transparent',
        backgroundColor: 'transparent',
    },
    corner: { position: 'absolute', width: 40, height: 40, borderColor: '#10B981', borderWidth: 4 },
    tl: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 16 },
    tr: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 16 },
    bl: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 16 },
    br: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 16 },

    bottomCard: {
        padding: 32,
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        alignItems: 'center',
        position: 'absolute',
        bottom: 0, width: '100%'
    },
    captureBtnInner: {
        width: 72, height: 72,
        borderRadius: 36,
        borderWidth: 4,
        borderColor: '#0F172A',
        justifyContent: 'center', alignItems: 'center',
        marginBottom: 8
    },
    captureBtnCore: {
        width: 56, height: 56,
        borderRadius: 28,
        backgroundColor: '#0F172A'
    },
    captureHint: { color: '#64748B', fontFamily: 'Inter-Medium' },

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
