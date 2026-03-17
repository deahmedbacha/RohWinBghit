// screens/verification/LivenessCaptureScreen.tsx
import React, { useState } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView,
    TouchableOpacity, StatusBar, ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, CheckCircle2, RefreshCcw } from 'lucide-react-native';
import { LivenessRecorder } from '../../components/LivenessRecorder';
import { useVerificationV2 } from '../../hooks/useVerificationV2';

type NavProp = NativeStackNavigationProp<any>;

export const LivenessCaptureScreen = () => {
    const navigation = useNavigation<NavProp>();
    const route = useRoute<any>();

    // Params passed from IDCardCapture
    const { cinRectoUri, cinVersoUri, role } = route.params || {};

    const { submit, step: submitStep, progress, error } = useVerificationV2(role || 'passenger');

    const [videoUri, setVideoUri] = useState<string | null>(null);
    const [videoError, setVideoError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleVideoComplete = (uri: string) => {
        setVideoUri(uri);
        setVideoError(null);
    };

    const handleRetake = () => {
        setVideoUri(null);
        setVideoError(null);
    };

    const handleSubmit = async () => {
        if (!videoUri || isSubmitting) return;
        setIsSubmitting(true);
        try {
            await submit(cinRectoUri, cinVersoUri, videoUri);
            navigation.navigate('VerificationPending');
        } catch (e: any) {
            navigation.navigate('VerificationRejected', {
                reason: e.message || 'Vérification échouée'
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    // ─── Uploading state ────────────────────────────────────────
    if (submitStep === 'uploading' || submitStep === 'processing') {
        return (
            <SafeAreaView style={styles.container}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#10B981" />
                    <Text style={styles.loadingTitle}>
                        {submitStep === 'uploading' ? 'Upload en cours...' : 'Analyse en cours...'}
                    </Text>
                    <Text style={styles.loadingSubtitle}>
                        {submitStep === 'uploading'
                            ? 'Téléchargement de vos documents'
                            : 'Notre IA vérifie votre identité'}
                    </Text>
                    <View style={styles.progressBar}>
                        <View style={[styles.progressFill, { width: `${progress}%` }]} />
                    </View>
                    <Text style={styles.progressText}>{progress}%</Text>
                </View>
            </SafeAreaView>
        );
    }

    // ─── Preview state (video captured, confirm before submit) ──
    if (videoUri) {
        return (
            <SafeAreaView style={styles.container}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <ChevronLeft color="#0F172A" size={24} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Vérification de vie</Text>
                    <View style={{ width: 40 }} />
                </View>

                <View style={styles.confirmContainer}>
                    <View style={styles.successCard}>
                        <CheckCircle2 color="#10B981" size={56} />
                        <Text style={styles.successTitle}>Vidéo enregistrée !</Text>
                        <Text style={styles.successSubtitle}>
                            La vidéo de 4 secondes a été capturée avec succès.
                            Prêt(e) à envoyer pour analyse ?
                        </Text>
                    </View>

                    {error && (
                        <View style={styles.errorBanner}>
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    )}

                    <View style={styles.btnRow}>
                        <TouchableOpacity
                            style={styles.retakeBtn}
                            onPress={handleRetake}
                            disabled={isSubmitting}
                        >
                            <RefreshCcw size={20} color="#64748B" />
                            <Text style={styles.retakeText}>Reprendre</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.submitBtn, isSubmitting && styles.disabled]}
                            onPress={handleSubmit}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <ActivityIndicator color="#fff" size="small" />
                            ) : (
                                <Text style={styles.submitBtnText}>Envoyer ✓</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    // ─── Default: show the liveness recorder ────────────────────
    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#000" />

            <View style={styles.cameraHeader}>
                <TouchableOpacity style={styles.backBtnDark} onPress={() => navigation.goBack()}>
                    <ChevronLeft color="#fff" size={24} />
                </TouchableOpacity>
                <Text style={styles.cameraHeaderTitle}>Vérification de vie</Text>
                <View style={{ width: 40 }} />
            </View>

            <LivenessRecorder
                onComplete={handleVideoComplete}
                onError={setVideoError}
            />

            {videoError && (
                <View style={styles.errorBannerBottom}>
                    <Text style={styles.errorText}>{videoError}</Text>
                    <TouchableOpacity onPress={handleRetake}>
                        <Text style={styles.retryLink}>Réessayer</Text>
                    </TouchableOpacity>
                </View>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },

    // Header on camera view
    cameraHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: 'rgba(0,0,0,0.8)',
    },
    backBtnDark: { padding: 8 },
    cameraHeaderTitle: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Inter-Bold',
    },

    // Header on white screens
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        backgroundColor: '#fff',
    },
    backBtn: { padding: 8 },
    headerTitle: {
        fontSize: 18,
        fontFamily: 'Inter-Bold',
        color: '#0F172A',
    },

    // Loading state
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 32,
    },
    loadingTitle: {
        fontSize: 20,
        fontFamily: 'Inter-Bold',
        color: '#0F172A',
        marginTop: 24,
        marginBottom: 8,
    },
    loadingSubtitle: {
        fontSize: 14,
        fontFamily: 'Inter-Regular',
        color: '#64748B',
        textAlign: 'center',
        marginBottom: 32,
    },
    progressBar: {
        width: '85%',
        height: 8,
        backgroundColor: '#E2E8F0',
        borderRadius: 4,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: '#10B981',
        borderRadius: 4,
    },
    progressText: {
        marginTop: 8,
        color: '#64748B',
        fontFamily: 'Inter-Medium',
        fontSize: 13,
    },

    // Confirm state
    confirmContainer: {
        flex: 1,
        backgroundColor: '#fff',
        padding: 24,
        justifyContent: 'center',
    },
    successCard: {
        alignItems: 'center',
        backgroundColor: '#F0FDF4',
        borderRadius: 20,
        padding: 32,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: '#BBF7D0',
    },
    successTitle: {
        fontSize: 22,
        fontFamily: 'Inter-Bold',
        color: '#0F172A',
        marginTop: 16,
        marginBottom: 8,
    },
    successSubtitle: {
        fontSize: 14,
        fontFamily: 'Inter-Regular',
        color: '#475569',
        textAlign: 'center',
        lineHeight: 22,
    },

    btnRow: { flexDirection: 'row', gap: 12 },
    retakeBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 12,
        gap: 8,
        paddingVertical: 14,
    },
    retakeText: { color: '#64748B', fontFamily: 'Inter-SemiBold', fontSize: 15 },
    submitBtn: {
        flex: 1,
        backgroundColor: '#10B981',
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
    },
    submitBtnText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 15 },
    disabled: { opacity: 0.5 },

    // Error states
    errorBanner: {
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
        borderWidth: 1,
        borderRadius: 10,
        padding: 12,
        marginBottom: 16,
    },
    errorBannerBottom: {
        backgroundColor: 'rgba(239,68,68,0.9)',
        padding: 12,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    errorText: { color: '#7F1D1D', fontSize: 13, flex: 1 },
    retryLink: { color: '#fff', fontWeight: 'bold', marginLeft: 8 },
});
