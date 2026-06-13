import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, StatusBar, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Camera as CameraIcon, ChevronLeft, Check, UserCheck, SwitchCamera } from 'lucide-react-native';
import Svg, { Defs, Rect, Mask, Ellipse } from 'react-native-svg';
import { Typography, Button } from '../../components/index';
import { spacing } from '../../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useSocket, socketOn, socketOff } from '../../hooks/useSocket';
import { checkinApi } from '../../services/api';

const { width, height } = Dimensions.get('window');
const OVAL_WIDTH = 280;
const OVAL_HEIGHT = 380;
const OVAL_X = width / 2;
const OVAL_Y = height * 0.42;

const BG_COLOR = '#0A0A0A';
const PRIMARY_COLOR = '#22c55e';
const TEXT_PRIMARY = '#F8FAFC';

type Params = {
    bookingId: string;
    role: 'driver' | 'passenger';
    peer?: { id: string; name?: string; photo?: string | null };
};

/**
 * Mutual face verification at boarding. The DRIVER scans the PASSENGER's
 * face and vice-versa — each frame is compared server-side against the
 * other person's verified KYC selfie embedding. Back camera: you film
 * the person in front of you, not yourself.
 */
export const CheckinFaceScanScreen = () => {
    useSocket();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const { bookingId, role, peer } = (route.params || {}) as Params;
    const peerLabel = peer?.name || (role === 'driver' ? 'le passager' : 'le conducteur');

    const [permission, requestPermission] = useCameraPermissions();
    const cameraRef = useRef<CameraView>(null);
    const [facing, setFacing] = useState<'back' | 'front'>('back');
    const [matchScore, setMatchScore] = useState(0);
    const [statusMsg, setStatusMsg] = useState('Recherche du visage...');
    const [mySideDone, setMySideDone] = useState(false);
    const [peerDone, setPeerDone] = useState(false);
    const [complete, setComplete] = useState(false);

    const isPollingRef = useRef(false);
    const isMountedRef = useRef(true);
    const matchOkRef = useRef(0);     // consecutive matched frames (cosmetic debounce)
    const doneRef = useRef(false);    // my side persisted server-side — stop sending
    const completeRef = useRef(false);

    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    const finish = useCallback(() => {
        if (completeRef.current) return;
        completeRef.current = true;
        setComplete(true);
        setStatusMsg('Embarquement confirmé ✓');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setTimeout(() => { if (isMountedRef.current) navigation.goBack(); }, 1600);
    }, [navigation]);

    // Live updates from the other phone
    useEffect(() => {
        const onPeer = (p: any) => {
            if (p?.bookingId !== bookingId) return;
            setPeerDone(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        };
        const onComplete = (p: any) => { if (p?.bookingId === bookingId) finish(); };
        socketOn('checkin:peer-verified', onPeer);
        socketOn('checkin:complete', onComplete);
        return () => {
            socketOff('checkin:peer-verified', onPeer);
            socketOff('checkin:complete', onComplete);
        };
    }, [bookingId, finish]);

    const sendFrame = useCallback(async () => {
        if (isPollingRef.current || !cameraRef.current || !isMountedRef.current || doneRef.current || completeRef.current) return;
        isPollingRef.current = true;
        try {
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.5, skipProcessing: true });
            if (!photo || !isMountedRef.current) return;

            const formData = new FormData();
            formData.append('image', { uri: photo.uri, type: 'image/jpeg', name: 'frame.jpg' } as any);
            const res = await checkinApi.verifyFace(bookingId, formData);
            if (!isMountedRef.current) return;

            const data = res.data?.data;
            console.log('[CheckinScan] face=', data?.faceDetected, 'matchRaw=', typeof data?.matchRaw === 'number' ? data.matchRaw.toFixed(3) : '-', 'side=', data?.sideVerified, 'both=', data?.bothVerified);
            setMatchScore(typeof data?.matchScore === 'number' ? data.matchScore : 0);

            if (data?.bothVerified) { finish(); return; }

            if (data?.sideVerified) {
                doneRef.current = true;
                setMySideDone(true);
                setStatusMsg(`Visage de ${peerLabel} vérifié ✓ — en attente de l'autre vérification...`);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                return;
            }

            if (data?.matched) {
                matchOkRef.current += 1;
                setStatusMsg('Visage reconnu ✓');
            } else if (!data?.faceDetected) {
                matchOkRef.current = 0;
                setStatusMsg(`Cadrez le visage de ${peerLabel}`);
            } else {
                matchOkRef.current = 0;
                setStatusMsg('Visage non reconnu — rapprochez-vous');
            }
        } catch (e: any) {
            const code = e?.response?.data?.errors?.code;
            if (code === 'NO_ACTIVE_SESSION') {
                Alert.alert('Session expirée', 'Rescannez le billet pour recommencer.', [
                    { text: 'OK', onPress: () => navigation.goBack() },
                ]);
                doneRef.current = true;
                return;
            }
            if (code === 'NO_FACE_EMBEDDING') {
                Alert.alert('Identité non vérifiée', e?.response?.data?.message || 'Cette personne doit vérifier son identité dans l\'application.', [
                    { text: 'OK', onPress: () => navigation.goBack() },
                ]);
                doneRef.current = true;
                return;
            }
            console.warn('[CheckinScan] frame failed:', e?.message, e?.response?.status);
        } finally {
            isPollingRef.current = false;
        }
    }, [bookingId, peerLabel, navigation, finish]);

    // ~800ms frame loop, stops once this side is verified
    useEffect(() => {
        let active = true;
        const poll = async () => {
            if (!active) return;
            await sendFrame();
            if (active) setTimeout(poll, 800);
        };
        const timer = setTimeout(poll, 600);
        return () => { active = false; clearTimeout(timer); };
    }, [sendFrame]);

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

    const ovalColor = complete || mySideDone ? PRIMARY_COLOR : matchOkRef.current > 0 ? '#FACC15' : '#EF4444';

    return (
        <View style={[styles.container, { backgroundColor: BG_COLOR }]}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

            <View style={styles.cameraContainer}>
                <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFillObject}
                    facing={facing}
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
                        stroke={ovalColor}
                        strokeWidth="4"
                        strokeDasharray="10, 10"
                        fill="transparent"
                    />
                </Svg>

                <View style={[styles.header, { paddingTop: Math.max(insets.top, 50) + 15 }]}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                        <ChevronLeft color="#FFF" size={28} />
                    </TouchableOpacity>
                    <Typography variant="h4" style={{ color: '#FFF' }}>
                        {role === 'driver' ? 'Vérifier le passager' : 'Vérifier le conducteur'}
                    </Typography>
                    <TouchableOpacity
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setFacing(f => (f === 'back' ? 'front' : 'back'));
                        }}
                        style={styles.iconBtn}
                    >
                        <SwitchCamera color="#FFF" size={22} />
                    </TouchableOpacity>
                </View>

                {/* Who to scan */}
                <View style={[styles.peerCard, { top: Math.max(insets.top, 50) + 75 }]}>
                    {peer?.photo ? (
                        <Image source={{ uri: peer.photo }} style={styles.peerAvatar} contentFit="cover" />
                    ) : (
                        <View style={[styles.peerAvatar, styles.peerAvatarFallback]}>
                            <UserCheck size={18} color="#FFF" />
                        </View>
                    )}
                    <Typography variant="caption" style={{ color: '#FFF', flex: 1 }}>
                        Pointez la caméra vers le visage de {peerLabel}
                    </Typography>
                </View>

                <View style={styles.statusSection}>
                    <View style={[styles.statusPill, { borderColor: ovalColor }]}>
                        <View style={[styles.statusDot, { backgroundColor: ovalColor }]} />
                        <Typography variant="bodyMedium" style={{ color: ovalColor }}>{statusMsg}</Typography>
                    </View>
                    {!mySideDone && !complete && (
                        <View style={styles.scorePill}>
                            <View style={styles.scoreBarTrack}>
                                <View style={[styles.scoreBarFill, {
                                    width: `${Math.min(Math.round(matchScore * 100), 100)}%`,
                                    backgroundColor: matchScore >= 0.65 ? PRIMARY_COLOR : matchScore >= 0.45 ? '#FACC15' : '#EF4444',
                                }]} />
                            </View>
                            <Typography variant="caption" style={{ color: '#FFF', fontVariant: ['tabular-nums'], minWidth: 38, textAlign: 'right' }}>
                                {Math.round(matchScore * 100)}%
                            </Typography>
                        </View>
                    )}
                </View>

                {/* Dual progress: my scan / peer's scan */}
                <View style={[styles.progressRow, { paddingBottom: insets.bottom + 30 }]}>
                    <View style={[styles.progressStep, (mySideDone || complete) && styles.progressStepDone]}>
                        <Check size={16} color={mySideDone || complete ? '#0A0A0A' : 'rgba(255,255,255,0.5)'} />
                        <Typography variant="micro" style={{ color: mySideDone || complete ? '#0A0A0A' : 'rgba(255,255,255,0.7)', fontWeight: '700' }}>
                            {role === 'driver' ? 'Passager vérifié' : 'Conducteur vérifié'}
                        </Typography>
                    </View>
                    <View style={[styles.progressStep, (peerDone || complete) && styles.progressStepDone]}>
                        <Check size={16} color={peerDone || complete ? '#0A0A0A' : 'rgba(255,255,255,0.5)'} />
                        <Typography variant="micro" style={{ color: peerDone || complete ? '#0A0A0A' : 'rgba(255,255,255,0.7)', fontWeight: '700' }}>
                            {role === 'driver' ? 'Il vous a vérifié' : 'Il vous a vérifié'}
                        </Typography>
                    </View>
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
    peerCard: {
        position: 'absolute', left: spacing.xl, right: spacing.xl,
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 16, padding: 10,
    },
    peerAvatar: { width: 36, height: 36, borderRadius: 18 },
    peerAvatarFallback: { backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
    statusSection: {
        position: 'absolute', bottom: 170, left: 0, right: 0,
        alignItems: 'center',
    },
    statusPill: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10,
        borderRadius: 30, borderWidth: 1, backgroundColor: 'rgba(0,0,0,0.6)', maxWidth: width - 40,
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
    progressRow: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        flexDirection: 'row', gap: 10, paddingHorizontal: spacing.xl,
    },
    progressStep: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, paddingVertical: 12,
    },
    progressStepDone: { backgroundColor: PRIMARY_COLOR },
});

export default CheckinFaceScanScreen;
