import React, { useState, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, StatusBar, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { Camera as CameraIcon, ChevronLeft, QrCode } from 'lucide-react-native';
import Svg, { Defs, Rect, Mask } from 'react-native-svg';
import { Typography, Button } from '../../components/index';
import { spacing } from '../../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { checkinApi } from '../../services/api';

const { width, height } = Dimensions.get('window');
const BOX = Math.min(width * 0.7, 280);
const BOX_X = (width - BOX) / 2;
const BOX_Y = height * 0.32;

const BG_COLOR = '#0A0A0A';
const PRIMARY_COLOR = '#22c55e';

/**
 * Driver scans the passenger's ticket QR (server-issued check-in token).
 * On success both parties move to the mutual face verification.
 */
export const TicketScanScreen = () => {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const [permission, requestPermission] = useCameraPermissions();
    const [busy, setBusy] = useState(false);
    const scannedRef = useRef(false); // onBarcodeScanned fires repeatedly

    const handleScan = async ({ data }: { data: string }) => {
        if (scannedRef.current || !data) return;
        scannedRef.current = true;
        setBusy(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        try {
            const res = await checkinApi.scan(data);
            const result = res.data?.data;

            if (result?.alreadyCheckedIn) {
                Alert.alert('Déjà embarqué', `${result.passenger?.name || 'Ce passager'} a déjà été vérifié.`, [
                    { text: 'OK', onPress: () => navigation.goBack() },
                ]);
                return;
            }

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            navigation.replace('CheckinFaceScan', {
                bookingId: result.bookingId,
                role: 'driver',
                peer: result.passenger,
            });
        } catch (e: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            const code = e?.response?.data?.errors?.code;
            const msg = e?.response?.data?.message;
            const retry = () => { scannedRef.current = false; setBusy(false); };

            if (code === 'NO_FACE_EMBEDDING') {
                const who = e?.response?.data?.errors?.who;
                Alert.alert(
                    'Identité non vérifiée',
                    who === 'driver'
                        ? 'Vous devez vérifier votre identité (visage) avant d\'embarquer des passagers.'
                        : 'Ce passager doit d\'abord vérifier son identité dans l\'application.',
                    [{ text: 'OK', onPress: () => navigation.goBack() }]
                );
                return;
            }
            Alert.alert('Scan impossible', msg || 'QR code invalide ou expiré.', [
                { text: 'Réessayer', onPress: retry },
                { text: 'Annuler', style: 'cancel', onPress: () => navigation.goBack() },
            ]);
        }
    };

    if (!permission) return <View style={[styles.container, { backgroundColor: BG_COLOR }]} />;

    if (!permission.granted) {
        return (
            <View style={[styles.permissionContainer, { backgroundColor: BG_COLOR }]}>
                <View style={[styles.iconBox, { backgroundColor: PRIMARY_COLOR + '15' }]}>
                    <CameraIcon size={40} color={PRIMARY_COLOR} />
                </View>
                <Typography variant="h3" style={{ color: '#F8FAFC', marginBottom: spacing.md, textAlign: 'center' }}>
                    Permission caméra requise
                </Typography>
                <Button label="Autoriser l'accès" onPress={requestPermission} size="lg" />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: BG_COLOR }]}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

            <CameraView
                style={StyleSheet.absoluteFillObject}
                facing="back"
                animateShutter={false}
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={busy ? undefined : handleScan}
            />

            <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                    <Mask id="mask" x="0" y="0" height="100%" width="100%">
                        <Rect height="100%" width="100%" fill="#fff" />
                        <Rect x={BOX_X} y={BOX_Y} width={BOX} height={BOX} rx={24} fill="black" />
                    </Mask>
                </Defs>
                <Rect height="100%" width="100%" fill="rgba(0,0,0,0.7)" mask="url(#mask)" />
                <Rect
                    x={BOX_X} y={BOX_Y} width={BOX} height={BOX} rx={24}
                    stroke={PRIMARY_COLOR} strokeWidth="3" strokeDasharray="14, 10" fill="transparent"
                />
            </Svg>

            <View style={[styles.header, { paddingTop: Math.max(insets.top, 50) + 15 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                    <ChevronLeft color="#FFF" size={28} />
                </TouchableOpacity>
                <Typography variant="h4" style={{ color: '#FFF' }}>Scanner un billet</Typography>
                <View style={{ width: 44 }} />
            </View>

            <View style={[styles.hint, { top: BOX_Y + BOX + 30 }]}>
                {busy ? (
                    <ActivityIndicator color={PRIMARY_COLOR} />
                ) : (
                    <>
                        <QrCode size={18} color="#FFF" />
                        <Typography variant="caption" style={{ color: '#FFF' }}>
                            Cadrez le QR code du billet du passager
                        </Typography>
                    </>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
    iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
    header: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
    },
    iconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
    hint: {
        position: 'absolute', left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    },
});

export default TicketScanScreen;
