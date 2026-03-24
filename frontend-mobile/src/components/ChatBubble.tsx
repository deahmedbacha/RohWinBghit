import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
    View,
    Text,
    Animated,
    Image,
    ActivityIndicator,
    TouchableOpacity,
    Modal,
    StyleSheet,
    Dimensions,
    Platform,
} from 'react-native';
import { CheckCheck, Play, Pause, MapPin } from 'lucide-react-native';
import dayjs from 'dayjs';

// ── Lazy load expo-av to avoid crashing on Expo Go (no native module) ──
let Audio: any = null;
try { Audio = require('expo-av').Audio; } catch { /* expo-av not available */ }

const { width: SCREEN_W } = Dimensions.get('window');

// ─────────────────────────────────────────────────────────────
// STATUS ICON
// ─────────────────────────────────────────────────────────────
const StatusIcon = ({ status, isRead }: { status?: string; isRead: boolean }) => {
    if (status === 'sending') return <ActivityIndicator size={10} color="#9ca3af" />;
    if (status === 'failed') return <Text style={{ color: '#ef4444', fontSize: 10 }}>!</Text>;
    if (isRead) return <CheckCheck size={13} color="#22c55e" />;
    return <CheckCheck size={13} color="#d1d5db" />;
};

// ─────────────────────────────────────────────────────────────
// IMAGE BUBBLE
// ─────────────────────────────────────────────────────────────
const ImageBubble = ({ uri, isOwn }: { uri: string; isOwn: boolean }) => {
    const [fullscreen, setFullscreen] = useState(false);
    const [loaded, setLoaded] = useState(false);

    return (
        <>
            <TouchableOpacity onPress={() => setFullscreen(true)} activeOpacity={0.9}>
                {!loaded && (
                    <View style={[styles.imgPlaceholder, { backgroundColor: isOwn ? '#16a34a' : '#f3f4f6' }]}>
                        <ActivityIndicator color={isOwn ? '#fff' : '#22c55e'} />
                    </View>
                )}
                <Image
                    source={{ uri }}
                    style={[styles.imageBubble, !loaded && { position: 'absolute', opacity: 0 }]}
                    resizeMode="cover"
                    onLoad={() => setLoaded(true)}
                />
            </TouchableOpacity>

            <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
                <TouchableOpacity
                    style={styles.fullscreenOverlay}
                    activeOpacity={1}
                    onPress={() => setFullscreen(false)}
                >
                    <Image source={{ uri }} style={styles.fullscreenImage} resizeMode="contain" />
                </TouchableOpacity>
            </Modal>
        </>
    );
};

// ─────────────────────────────────────────────────────────────
// AUDIO BUBBLE
// ─────────────────────────────────────────────────────────────
const AudioBubble = ({ uri, duration, isOwn }: { uri: string; duration?: number; isOwn: boolean }) => {
    const [sound, setSound] = useState<any>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [durationMs, setDurationMs] = useState((duration || 0) * 1000);
    const [posMs, setPosMs] = useState(0);
    const progressAnim = useRef(new Animated.Value(0)).current;

    const fg = isOwn ? '#fff' : '#22c55e';
    const bg = isOwn ? 'rgba(255,255,255,0.15)' : 'rgba(34,197,94,0.12)';

    const formatTime = (ms: number) => {
        const s = Math.floor(ms / 1000);
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };

    const toggle = useCallback(async () => {
        try {
            if (!Audio) return; // expo-av not available (Expo Go)
            if (!sound) {
                await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: false });
                const { sound: s, status } = await Audio.Sound.createAsync(
                    { uri },
                    { shouldPlay: true },
                    (st) => {
                        if (st.isLoaded) {
                            const pos = st.positionMillis ?? 0;
                            const dur = st.durationMillis ?? (durationMs || 1);
                            setPosMs(pos);
                            setProgress(pos / dur);
                            if (st.didJustFinish) {
                                setIsPlaying(false);
                                setProgress(0);
                                setPosMs(0);
                            }
                        }
                    }
                );
                if (status.isLoaded && status.durationMillis) setDurationMs(status.durationMillis);
                setSound(s);
                setIsPlaying(true);
            } else if (isPlaying) {
                await sound.pauseAsync();
                setIsPlaying(false);
            } else {
                await sound.playAsync();
                setIsPlaying(true);
            }
        } catch (e) {
            console.warn('[Audio] toggle error:', e);
        }
    }, [sound, isPlaying, uri, durationMs]);

    useEffect(() => {
        return () => { sound?.unloadAsync(); };
    }, [sound]);

    const barW = Math.max(160, Math.min(SCREEN_W * 0.55, 220));

    return (
        <View style={[styles.audioBubble, { width: barW }]}>
            <TouchableOpacity onPress={toggle} style={[styles.audioPlayBtn, { backgroundColor: bg }]}>
                {isPlaying
                    ? <Pause size={18} color={fg} fill={fg} />
                    : <Play size={18} color={fg} fill={fg} />
                }
            </TouchableOpacity>

            <View style={styles.audioTrack}>
                {/* Waveform bars (decorative) */}
                <View style={styles.waveContainer}>
                    {Array.from({ length: 24 }).map((_, i) => {
                        const filled = progress > i / 24;
                        const h = 4 + Math.abs(Math.sin(i * 0.8)) * 14;
                        return (
                            <View
                                key={i}
                                style={{
                                    width: 3,
                                    height: h,
                                    borderRadius: 2,
                                    backgroundColor: filled ? fg : (isOwn ? 'rgba(255,255,255,0.35)' : '#d1d5db'),
                                    marginHorizontal: 1,
                                }}
                            />
                        );
                    })}
                </View>
                <Text style={[styles.audioDuration, { color: isOwn ? 'rgba(255,255,255,0.8)' : '#6b7280' }]}>
                    {isPlaying ? formatTime(posMs) : formatTime(durationMs)}
                </Text>
            </View>
        </View>
    );
};

// ─────────────────────────────────────────────────────────────
// LOCATION BUBBLE
// ─────────────────────────────────────────────────────────────
const LocationBubble = ({ lat, lng, isOwn }: { lat: number; lng: number; isOwn: boolean }) => {
    const mapUrl = `https://api.mapbox.com/styles/v1/mapbox/streets-v11/static/pin-s+22c55e(${lng},${lat})/${lng},${lat},13,0/240x120@2x?access_token=${process.env.EXPO_PUBLIC_MAPBOX_TOKEN}`;
    const [imgError, setImgError] = useState(false);

    return (
        <View style={styles.locationBubble}>
            {!imgError ? (
                <Image
                    source={{ uri: mapUrl }}
                    style={styles.locationMap}
                    resizeMode="cover"
                    onError={() => setImgError(true)}
                />
            ) : (
                <View style={[styles.locationMap, styles.locationMapFallback]}>
                    <MapPin size={32} color="#22c55e" />
                    <Text style={styles.locationCoords}>{lat.toFixed(4)}, {lng.toFixed(4)}</Text>
                </View>
            )}
            <View style={[styles.locationFooter, { backgroundColor: isOwn ? 'rgba(0,0,0,0.25)' : '#f9fafb' }]}>
                <MapPin size={12} color={isOwn ? '#fff' : '#22c55e'} />
                <Text style={[styles.locationLabel, { color: isOwn ? '#fff' : '#374151' }]}>
                    Position partagée · {lat.toFixed(4)}, {lng.toFixed(4)}
                </Text>
            </View>
        </View>
    );
};

// ─────────────────────────────────────────────────────────────
// MAIN ChatBubble
// ─────────────────────────────────────────────────────────────
interface ChatBubbleProps {
    message: {
        id: string | number;
        content?: string;
        message?: string;
        created_at?: string;
        createdAt?: string;
        read_at?: string;
        readAt?: string;
        delivered_at?: string;
        deliveredAt?: string;
        sender_id?: string;
        senderId?: string;
        status?: string;
        type?: string;
        metadata?: { lat?: number; lng?: number; duration?: number; live?: boolean };
    };
    user: { id: string };
    isFirstInGroup?: boolean;
    isLastInGroup?: boolean;
}

export const ChatBubble = ({ message, user, isFirstInGroup = true, isLastInGroup = true }: ChatBubbleProps) => {
    const scale = useRef(new Animated.Value(0.92)).current;

    useEffect(() => {
        Animated.spring(scale, {
            toValue: 1,
            friction: 6,
            tension: 120,
            useNativeDriver: true,
        }).start();
    }, [message.id]);

    const messageSenderId = String(message.sender_id || message.senderId || '');
    const isOwn = messageSenderId === String(user?.id);
    const content = message.content || message.message || '';
    const timestamp = message.created_at || message.createdAt || new Date().toISOString();
    const isRead = Boolean(message.read_at || (message as any).readAt);
    const isDelivered = Boolean(message.delivered_at || (message as any).deliveredAt);
    const msgType = message.type || 'text';
    const metadata = message.metadata || {};

    const isImage = msgType === 'image';
    const isAudio = msgType === 'audio';
    const isLocation = msgType === 'location';
    const hasPadding = !isImage && !isLocation;

    const bubbleBg = isOwn ? '#22c55e' : '#ffffff';
    const borderR = {
        borderTopLeftRadius: isOwn ? 18 : (isFirstInGroup ? 18 : 6),
        borderTopRightRadius: isOwn ? (isFirstInGroup ? 18 : 6) : 18,
        borderBottomLeftRadius: isOwn ? 18 : (isLastInGroup ? 18 : 6),
        borderBottomRightRadius: isOwn ? (isLastInGroup ? 18 : 6) : 18,
    };

    return (
        <View style={{
            width: '100%',
            paddingHorizontal: 10,
            marginTop: isFirstInGroup ? 10 : 2,
            marginBottom: isLastInGroup ? 6 : 0,
            alignItems: isOwn ? 'flex-end' : 'flex-start',
        }}>
            <Animated.View style={[{
                backgroundColor: bubbleBg,
                ...borderR,
                paddingVertical: hasPadding ? 10 : (isAudio ? 8 : 4),
                paddingHorizontal: hasPadding ? 14 : (isAudio ? 8 : 4),
                borderWidth: isOwn ? 0 : 1,
                borderColor: '#e5e7eb',
                maxWidth: isImage || isLocation ? 260 : '80%',
                alignSelf: isOwn ? 'flex-end' : 'flex-start',
                transform: [{ scale }],
                shadowColor: '#000',
                shadowOpacity: 0.07,
                shadowRadius: 4,
                elevation: 2,
                overflow: 'hidden',
            }]}>
                {/* Tail */}
                {isLastInGroup && (
                    <View style={{
                        position: 'absolute',
                        bottom: 4,
                        right: isOwn ? -3 : undefined,
                        left: isOwn ? undefined : -3,
                        width: 10,
                        height: 10,
                        backgroundColor: isOwn ? '#22c55e' : '#fff',
                        transform: [{ rotate: '45deg' }],
                        zIndex: -1,
                        borderBottomLeftRadius: 2,
                        borderBottomWidth: isOwn ? 0 : 1,
                        borderLeftWidth: isOwn ? 0 : 1,
                        borderColor: '#e5e7eb',
                    }} />
                )}

                {/* Uploading placeholder */}
                {message.status === 'uploading' && (
                    <View style={styles.imgPlaceholder}>
                        <ActivityIndicator color={isOwn ? '#fff' : '#22c55e'} />
                        <Text style={{ color: isOwn ? 'rgba(255,255,255,0.7)' : '#9ca3af', fontSize: 11, marginTop: 4 }}>
                            Envoi en cours...
                        </Text>
                    </View>
                )}

                {/* IMAGE */}
                {isImage && message.status !== 'uploading' && (
                    <ImageBubble uri={content} isOwn={isOwn} />
                )}

                {/* AUDIO */}
                {isAudio && message.status !== 'uploading' && (
                    <AudioBubble uri={content} duration={metadata.duration} isOwn={isOwn} />
                )}

                {/* LOCATION */}
                {isLocation && (
                    <LocationBubble
                        lat={metadata.lat ?? parseFloat(content?.split(',')[0] ?? '0')}
                        lng={metadata.lng ?? parseFloat(content?.split(',')[1] ?? '0')}
                        isOwn={isOwn}
                    />
                )}

                {/* TEXT */}
                {!isImage && !isAudio && !isLocation && message.status !== 'uploading' && (
                    <Text style={{ color: isOwn ? '#fff' : '#1f2937', fontSize: 15, lineHeight: 21 }}>
                        {content}
                    </Text>
                )}

                {/* Timestamp + status */}
                {isLastInGroup && message.status !== 'uploading' && (
                    <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        alignSelf: 'flex-end',
                        marginTop: isImage || isLocation ? 0 : 4,
                        paddingHorizontal: isImage || isLocation ? 8 : 0,
                        paddingVertical: isImage || isLocation ? 4 : 0,
                        backgroundColor: isImage || isLocation ? 'rgba(0,0,0,0.3)' : 'transparent',
                        borderRadius: 10,
                        position: isImage || isLocation ? 'absolute' : 'relative',
                        bottom: isImage || isLocation ? 6 : undefined,
                        right: isImage || isLocation ? 6 : undefined,
                    }}>
                        <Text style={{ fontSize: 10, color: (isOwn || isImage || isLocation) ? '#e5e5e5' : '#6b7280' }}>
                            {dayjs(timestamp).format('HH:mm')}
                        </Text>
                        {isOwn && (
                            <View style={{ marginLeft: 4 }}>
                                <StatusIcon
                                    status={message.status}
                                    isRead={isRead}
                                />
                            </View>
                        )}
                    </View>
                )}
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    imgPlaceholder: {
        width: 200,
        height: 150,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 12,
    },
    imageBubble: {
        width: 220,
        height: 160,
        borderRadius: 14,
        backgroundColor: '#f3f4f6',
    },
    fullscreenOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.95)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    fullscreenImage: {
        width: '100%',
        height: '85%',
    },
    // Audio
    audioBubble: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 4,
    },
    audioPlayBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    audioTrack: {
        flex: 1,
    },
    waveContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 24,
        marginBottom: 4,
    },
    audioDuration: {
        fontSize: 10,
        fontWeight: '600',
    },
    // Location
    locationBubble: {
        width: 240,
        borderRadius: 14,
        overflow: 'hidden',
    },
    locationMap: {
        width: '100%',
        height: 120,
    },
    locationMapFallback: {
        backgroundColor: '#f0fdf4',
        justifyContent: 'center',
        alignItems: 'center',
    },
    locationCoords: {
        fontSize: 10,
        color: '#6b7280',
        marginTop: 4,
    },
    locationFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        gap: 4,
    },
    locationLabel: {
        fontSize: 11,
        fontWeight: '600',
        flex: 1,
    },
});
