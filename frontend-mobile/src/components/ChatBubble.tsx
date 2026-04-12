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
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '../context/ThemeContext';

// ── Lazy load expo-av to avoid crashing on Expo Go (no native module) ──
let Audio: any = null;
try { Audio = require('expo-av').Audio; } catch { /* expo-av not available */ }

const { width: SCREEN_W } = Dimensions.get('window');

// ─────────────────────────────────────────────────────────────
// STATUS ICON
// ─────────────────────────────────────────────────────────────
const StatusIcon = ({ status, isRead }: { status?: string; isRead: boolean }) => {
    if (status === 'sending') return <ActivityIndicator size={10} color="rgba(255,255,255,0.7)" />;
    if (status === 'failed') return <Text style={{ color: '#ef4444', fontSize: 11, fontWeight: 'bold' }}>!</Text>;
    if (isRead) return <CheckCheck size={14} color="#34d399" />;
    return <CheckCheck size={14} color="rgba(255,255,255,0.6)" />;
};

// ─────────────────────────────────────────────────────────────
// IMAGE BUBBLE
// ─────────────────────────────────────────────────────────────
const ImageBubble = ({ uri, isOwn }: { uri: string; isOwn: boolean }) => {
    const { colors: C, isDark } = useTheme();
    const [fullscreen, setFullscreen] = useState(false);
    const [loaded, setLoaded] = useState(false);

    return (
        <>
            <TouchableOpacity onPress={() => setFullscreen(true)} activeOpacity={0.9} style={styles.imageWrapper}>
                {!loaded && (
                    <View style={[styles.imgPlaceholder, { backgroundColor: isOwn ? 'rgba(0,0,0,0.2)' : (isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9') }]}>
                        <ActivityIndicator color={isOwn ? '#fff' : C.primary} />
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
                <View style={styles.fullscreenOverlay}>
                    <TouchableOpacity
                        style={StyleSheet.absoluteFill}
                        activeOpacity={1}
                        onPress={() => setFullscreen(false)}
                    />
                    <Image source={{ uri }} style={styles.fullscreenImage} resizeMode="contain" />
                </View>
            </Modal>
        </>
    );
};

// ─────────────────────────────────────────────────────────────
// AUDIO BUBBLE
// ─────────────────────────────────────────────────────────────
const AudioBubble = ({ uri, duration, isOwn }: { uri: string; duration?: number; isOwn: boolean }) => {
    const { colors: C, isDark } = useTheme();
    const [sound, setSound] = useState<any>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [durationMs, setDurationMs] = useState((duration || 0) * 1000);
    const [posMs, setPosMs] = useState(0);

    const fg = isOwn ? '#fff' : C.primary;
    const bg = isOwn ? 'rgba(255,255,255,0.2)' : (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(16,185,129,0.1)');

    const formatTime = (ms: number) => {
        const s = Math.max(0, Math.floor(ms / 1000));
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };

    const toggle = useCallback(async () => {
        try {
            if (!Audio) return; // expo-av not available (Expo Go)
            if (!uri || typeof uri !== 'string' || uri.trim() === '') {
                console.warn('[Audio] Invalid URI:', uri);
                return;
            }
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
                    : <Play size={18} color={fg} fill={fg} style={{ marginLeft: 2 }} />
                }
            </TouchableOpacity>

            <View style={styles.audioTrack}>
                <View style={[styles.waveContainer, { opacity: isOwn ? 0.9 : 0.8 }]}>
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
                                    backgroundColor: filled ? fg : (isOwn ? 'rgba(255,255,255,0.3)' : (isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1')),
                                    marginHorizontal: 1,
                                }}
                            />
                        );
                    })}
                </View>
                <Text style={[styles.audioDuration, { color: isOwn ? 'rgba(255,255,255,0.9)' : C.textSecondary }]}>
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
    const { colors: C, isDark } = useTheme();
    const mapStyle = isDark ? 'dark-v11' : 'streets-v11';
    const mapUrl = `https://api.mapbox.com/styles/v1/mapbox/${mapStyle}/static/pin-s+10b981(${lng},${lat})/${lng},${lat},14,0/240x120@2x?access_token=${process.env.EXPO_PUBLIC_MAPBOX_TOKEN}`;
    const [imgError, setImgError] = useState(false);

    return (
        <View style={[styles.locationBubble, { borderColor: isOwn ? 'transparent' : C.border, borderWidth: isOwn ? 0 : 1 }]}>
            {!imgError ? (
                <Image
                    source={{ uri: mapUrl }}
                    style={styles.locationMap}
                    resizeMode="cover"
                    onError={() => setImgError(true)}
                />
            ) : (
                <View style={[styles.locationMap, styles.locationMapFallback, { backgroundColor: isOwn ? 'rgba(0,0,0,0.15)' : C.surface }]}>
                    <MapPin size={32} color={isOwn ? '#fff' : C.primary} />
                    <Text style={[styles.locationCoords, { color: isOwn ? 'rgba(255,255,255,0.8)' : C.textSecondary }]}>
                        {lat.toFixed(4)}, {lng.toFixed(4)}
                    </Text>
                </View>
            )}
            <View style={[styles.locationFooter, { backgroundColor: isOwn ? 'rgba(0,0,0,0.2)' : (isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc') }]}>
                <MapPin size={14} color={isOwn ? '#fff' : C.primary} />
                <Text style={[styles.locationLabel, { color: isOwn ? '#fff' : C.textPrimary }]} numberOfLines={1}>
                    Position partagée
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
    const { colors: C, isDark } = useTheme();
    const scale = useRef(new Animated.Value(0.92)).current;

    useEffect(() => {
        Animated.spring(scale, {
            toValue: 1,
            friction: 6,
            tension: 100,
            useNativeDriver: true,
        }).start();
    }, [message.id]);

    const messageSenderId = String(message.sender_id || message.senderId || '');
    const isOwn = messageSenderId === String(user?.id);
    const content = message.content || message.message || '';
    const timestamp = message.created_at || message.createdAt || new Date().toISOString();
    const isRead = Boolean(message.read_at || (message as any).readAt);
    const msgType = message.type || 'text';
    const metadata = message.metadata || {};

    const isImage = msgType === 'image';
    const isAudio = msgType === 'audio';
    const isLocation = msgType === 'location';
    const isMedia = isImage || isLocation;
    const hasPadding = !isMedia;

    const borderR = {
        borderTopLeftRadius: isOwn ? 18 : (isFirstInGroup ? 18 : 6),
        borderTopRightRadius: isOwn ? (isFirstInGroup ? 18 : 6) : 18,
        borderBottomLeftRadius: isOwn ? 18 : (isLastInGroup ? 18 : 6),
        borderBottomRightRadius: isOwn ? (isLastInGroup ? 18 : 6) : 18,
    };

    // Styling logic
    const wrapperBg = isOwn ? undefined : (isDark ? 'rgba(255,255,255,0.06)' : C.surface);
    const textColor = isOwn ? '#ffffff' : C.textPrimary;
    const timeColor = isMedia ? 'rgba(255,255,255,0.9)' : (isOwn ? 'rgba(255,255,255,0.75)' : C.textSecondary);

    const OuterWrapper = isOwn ? LinearGradient : View;
    const wrapperProps = isOwn 
        ? { colors: ['#047857', '#059669'], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } }
        : { style: { backgroundColor: wrapperBg } };

    return (
        <View style={[
            styles.bubbleContainer,
            { alignItems: isOwn ? 'flex-end' : 'flex-start', marginTop: isFirstInGroup ? 10 : 2, marginBottom: isLastInGroup ? 6 : 0 }
        ]}>
            <Animated.View style={[
                styles.bubbleWrapper,
                { transform: [{ scale }], alignSelf: isOwn ? 'flex-end' : 'flex-start', maxWidth: isMedia ? 260 : '80%' },
                !isOwn && shadows.xs, 
            ]}>
                <OuterWrapper
                    {...wrapperProps as any}
                    style={[{
                        ...borderR,
                        paddingVertical: hasPadding ? 10 : (isAudio ? 8 : 4),
                        paddingHorizontal: hasPadding ? 14 : (isAudio ? 8 : 4),
                        borderWidth: isOwn ? 0 : 1,
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                        overflow: 'hidden',
                    }]}
                >
                    {/* Uploading indicator */}
                    {message.status === 'uploading' && (
                        <View style={[styles.imgPlaceholder, { backgroundColor: isOwn ? 'rgba(255,255,255,0.1)' : C.background }]}>
                            <ActivityIndicator color={isOwn ? '#fff' : C.primary} />
                            <Text style={{ color: isOwn ? 'rgba(255,255,255,0.8)' : C.textSecondary, fontSize: 11, marginTop: 6, fontWeight: '500' }}>
                                Envoi...
                            </Text>
                        </View>
                    )}

                    {/* MEDIA CONTENTS */}
                    {isImage && message.status !== 'uploading' && (
                        <ImageBubble uri={content} isOwn={isOwn} />
                    )}

                    {isAudio && message.status !== 'uploading' && (
                        <AudioBubble uri={content} duration={metadata.duration} isOwn={isOwn} />
                    )}

                    {isLocation && (
                        <LocationBubble
                            lat={metadata.lat ?? parseFloat(content?.split(',')[0] ?? '0')}
                            lng={metadata.lng ?? parseFloat(content?.split(',')[1] ?? '0')}
                            isOwn={isOwn}
                        />
                    )}

                    {/* TEXT */}
                    {!isMedia && !isAudio && message.status !== 'uploading' && (
                        <Text style={{ color: textColor, fontSize: 15, lineHeight: 22 }}>
                            {content}
                        </Text>
                    )}

                    {/* METADATA: Timestamp & Status */}
                    {isLastInGroup && message.status !== 'uploading' && (
                        <View style={[
                            styles.metaRow,
                            isMedia && styles.metaRowOverlay
                        ]}>
                            <Text style={[{ fontSize: 10, fontWeight: '500' }, { color: timeColor }]}>
                                {dayjs(timestamp).format('HH:mm')}
                            </Text>
                            {isOwn && (
                                <View style={{ marginLeft: 5 }}>
                                    <StatusIcon status={message.status} isRead={isRead} />
                                </View>
                            )}
                        </View>
                    )}
                </OuterWrapper>
            </Animated.View>
        </View>
    );
};

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────
const shadows = {
    xs: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    }
};

const styles = StyleSheet.create({
    bubbleContainer: {
        width: '100%',
        paddingHorizontal: 12,
    },
    bubbleWrapper: {
        borderRadius: 18,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-end',
        marginTop: 4,
    },
    metaRowOverlay: {
        position: 'absolute',
        bottom: 8,
        right: 8,
        backgroundColor: 'rgba(0,0,0,0.4)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        marginTop: 0,
    },
    imgPlaceholder: {
        width: 200,
        height: 150,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 14,
    },
    imageWrapper: {
        borderRadius: 14,
        overflow: 'hidden',
    },
    imageBubble: {
        width: 220,
        height: 160,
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
        paddingVertical: 6,
        paddingHorizontal: 2,
    },
    audioPlayBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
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
        marginBottom: 6,
    },
    audioDuration: {
        fontSize: 11,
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
        justifyContent: 'center',
        alignItems: 'center',
    },
    locationCoords: {
        fontSize: 11,
        marginTop: 6,
        fontWeight: '500',
    },
    locationFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 6,
    },
    locationLabel: {
        fontSize: 12,
        fontWeight: '600',
        flex: 1,
    },
});
