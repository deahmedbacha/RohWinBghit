import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
    View,
    StyleSheet,
    FlatList,
    TextInput,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    Image,
    ActivityIndicator,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    Phone,
    MoreVertical,
    Plus,
    Send,
    Camera,
    Image as ImageIcon,
    MapPin,
    AlertCircle,
    RefreshCw,
} from 'lucide-react-native';
import { ChatBubble } from '../components/ChatBubble';
import { colors, spacing, shadows } from '../constants/theme';
import { Typography } from '../components/common/Typography';
import { chatApi, userApi } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { socketSend, socketOn, socketOff, isSocketConnected } from '../hooks/useSocket';

// ─────────────────────────────────────────────────────────────
// CONSTANTES
// ─────────────────────────────────────────────────────────────
const SEND_TIMEOUT_MS = 15_000;

// ─────────────────────────────────────────────────────────────
// TYPING BUBBLE
// ─────────────────────────────────────────────────────────────
const TypingBubble = React.memo(() => {
    const dot1 = useRef(new Animated.Value(0)).current;
    const dot2 = useRef(new Animated.Value(0)).current;
    const dot3 = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const anim = (dot: Animated.Value, delay: number) =>
            Animated.loop(
                Animated.sequence([
                    Animated.timing(dot, { toValue: 1, duration: 300, delay, useNativeDriver: true }),
                    Animated.timing(dot, { toValue: 0, duration: 300, delay: 0, useNativeDriver: true }),
                ])
            ).start();
        anim(dot1, 0);
        anim(dot2, 150);
        anim(dot3, 300);
    }, []);

    const dotStyle = (dot: Animated.Value) => ({
        width: 7, height: 7, borderRadius: 4,
        backgroundColor: '#999', marginHorizontal: 2,
        opacity: dot,
        transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
    });

    return (
        <View style={{ alignItems: 'flex-start', marginLeft: 14, marginBottom: 8 }}>
            <View style={styles.typingBubble}>
                <Animated.View style={dotStyle(dot1)} />
                <Animated.View style={dotStyle(dot2)} />
                <Animated.View style={dotStyle(dot3)} />
            </View>
        </View>
    );
});

// ─────────────────────────────────────────────────────────────
// FAILED ROW
// ─────────────────────────────────────────────────────────────
const FailedMessageRow = React.memo(({ msg, onRetry }: { msg: any; onRetry: (msg: any) => void }) => (
    <View style={styles.failedRow}>
        <AlertCircle size={14} color={colors.danger || '#EF4444'} />
        <Typography variant="micro" color={colors.danger || '#EF4444'} style={{ marginHorizontal: 6 }}>
            Échec d'envoi
        </Typography>
        <TouchableOpacity onPress={() => onRetry(msg)} style={styles.retryBtn}>
            <RefreshCw size={12} color={colors.primary} />
            <Typography variant="micro" color={colors.primary} style={{ marginLeft: 4 }}>
                Réessayer
            </Typography>
        </TouchableOpacity>
    </View>
));

// ─────────────────────────────────────────────────────────────
// MAIN SCREEN
// ─────────────────────────────────────────────────────────────
const ChatDetailScreen = () => {
    const route = useRoute();
    const navigation = useNavigation<any>();
    // 1. Un chat ne doit JAMAIS deviner le receiver
    const params = (route.params as any) || {};
    const receiverId = params.receiverId;
    const tripId = params.tripId;
    const initialChatId = params.chatId;
    const initialOtherUser = params.otherUser;

    // 2. SI PAS DE receiver → STOP
    if (!receiverId && !initialChatId) {
        console.error('[CHAT] FATAL: Missing receiverId or chatId');
        return (
            <SafeAreaView style={styles.centered}>
                <AlertCircle size={48} color={colors.danger} />
                <Typography variant="body" style={{ marginTop: 12 }}>
                    Erreur: Destinataire requis
                </Typography>
                <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 20 }}>
                    <Typography color={colors.primary}>Retour</Typography>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    const [chatId, setChatId] = useState<string | null>(initialChatId ?? null);
    const [otherUser, setOtherUser] = useState<any>(
        initialOtherUser && typeof initialOtherUser === 'object' 
            ? initialOtherUser 
            : { id: initialOtherUser || receiverId }
    );
    const [isOnline, setIsOnline] = useState(false);

    const { user: currentUser } = useAuthStore();
    
    // 3. SI NOM MANQUANT → FETCH PROFILE
    useEffect(() => {
        const rid = otherUser?.id || receiverId;
        if (!rid) return;

        // If we only have ID and no name, fetch it
        const fName = otherUser?.firstName || otherUser?.first_name;
        const fulName = otherUser?.fullName || otherUser?.full_name;

        if (!fName && !fulName) {
            userApi.getPublicProfile(rid)
                .then(res => {
                    const profileData = res.data.data;
                    if (profileData) {
                        setOtherUser((prev: any) => ({ ...prev, ...profileData }));
                    }
                })
                .catch(err => {
                    console.warn('[CHAT] Fetching user info failed:', err.message);
                });
        }
    }, [otherUser?.id, receiverId]);

    const [message, setMessage] = useState('');
    const [showAttach, setShowAttach] = useState(false);
    const [isTyping, setIsTyping] = useState(false);

    const queryClient = useQueryClient();
    const flatListRef = useRef<FlatList>(null);
    const attachAnim = useRef(new Animated.Value(0)).current;
    const isNearBottom = useRef(true);
    const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const sendTimeouts = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
    const initiating = useRef(false);

    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);

    // ── Nom d'affichage résolu ────────────────────────────────
    const displayName = useMemo(() => {
        if (!otherUser) return 'Utilisateur';
        
        // Handle various naming field conventions
        const fName = otherUser.firstName || otherUser.first_name || otherUser.firstname;
        const lName = otherUser.lastName || otherUser.last_name || otherUser.lastname;
        const nameParts = [fName, lName].filter(Boolean).join(' ').trim();
        
        return (
            otherUser.fullName ||
            otherUser.full_name ||
            nameParts ||
            otherUser.username ||
            otherUser.display_name ||
            otherUser.email ||
            'Utilisateur'
        );
    }, [otherUser]);


    const avatarFallback = useMemo(() =>
        encodeURIComponent(displayName !== 'Utilisateur' ? displayName : 'U'),
        [displayName]);

    // ─────────────────────────────────────────────────────────
    // SOLUTION PROPRE POUR CHAT INEXISTANT (INIT AUTO)
    // ─────────────────────────────────────────────────────────
    useEffect(() => {
        const initChat = async () => {
            if (!chatId && receiverId && !initiating.current) {
                initiating.current = true;
                try {
                    console.log('[CHAT] Initiating chat with:', receiverId);
                    const res = await chatApi.initiate(receiverId, tripId ?? null);
                    const chatData = res.data.data;
                    
                    setChatId(chatData.id);
                    if (chatData.otherUser) {
                        setOtherUser((prev: any) => ({ ...prev, ...chatData.otherUser }));
                    }

                    
                    // Update navigation params to avoid re-initiating
                    navigation.setParams({ chatId: chatData.id });
                } catch (err: any) {
                    console.error("[CHAT] Init chat failed", err.message);
                } finally {
                    initiating.current = false;
                }
            }
        };

        initChat();
    }, [receiverId, chatId]);


    // ─────────────────────────────────────────────────────────
    // SOCKET BINDINGS
    // join + read dans le même effect → pas de race condition
    // ─────────────────────────────────────────────────────────
    useEffect(() => {
        if (!currentUser?.id || !chatId) return;

        socketSend('join', { userId: currentUser.id, chatId });
        socketSend('chat:read', { chatId, senderId: otherUser?.id });

        const updateCache = (updater: (oldMsgs: any[]) => any[]) =>
            queryClient.setQueryData(['messages', chatId], (old: any) => {
                const existingMsgs = old?.messages ?? (Array.isArray(old) ? old : []);
                return {
                    ...old,
                    messages: updater(existingMsgs)
                };
            });

        const handleReceive = (msg: any) => {
            if (String(msg.chat_id ?? msg.chatId) !== String(chatId)) return;
            updateCache(prev => {
                const existingIdx = prev.findIndex(m =>
                    String(m.id) === String(msg.id) ||
                    (m.content === msg.content &&
                        String(m.sender_id ?? m.senderId) === String(msg.sender_id ?? msg.senderId) &&
                        Math.abs(new Date(m.created_at ?? m.createdAt).getTime() - new Date(msg.created_at ?? msg.createdAt).getTime()) < 5000)
                );
                if (existingIdx !== -1) {
                    const next = [...prev];
                    next[existingIdx] = { ...next[existingIdx], ...msg, status: 'sent' };
                    return next;
                }
                return [...prev, { ...msg, status: 'sent' }];
            });
        };

        const handleSent = (msg: any) => {
            const tid = msg.tempId;
            if (tid && sendTimeouts.current.has(tid)) {
                clearTimeout(sendTimeouts.current.get(tid)!);
                sendTimeouts.current.delete(tid);
            }
            updateCache(prev => {
                const exists = prev.some(m => String(m.id) === String(tid) || String(m.id) === String(msg.id));
                if (!exists) return [...prev, { ...msg, status: 'sent' }];
                return prev.map(m =>
                    (String(m.id) === String(tid) || String(m.id) === String(msg.id))
                        ? { ...msg, id: msg.id, status: 'sent' }
                        : m
                );
            });
        };

        const handleTyping = (d: any) => { if (String(d.senderId) === String(otherUser?.id)) setIsTyping(true); };
        const handleStopTyping = (d: any) => { if (String(d.senderId) === String(otherUser?.id)) setIsTyping(false); };

        const handleRead = () => {
            updateCache(prev =>
                prev.map(m =>
                    String(m.sender_id ?? m.senderId) === String(currentUser.id)
                        ? { ...m, readAt: new Date().toISOString(), read_at: new Date().toISOString() }
                        : m
                )
            );
        };

        const handleDelivered = (data: any) => {
            if (!Array.isArray(data.messageIds)) return;
            updateCache(prev =>
                prev.map(m =>
                    data.messageIds.includes(m.id)
                        ? { ...m, deliveredAt: new Date().toISOString(), delivered_at: new Date().toISOString() }
                        : m
                )
            );
        };

        const handleOnline = (d: any) => { if (String(d.userId) === String(otherUser?.id)) setIsOnline(true); };
        const handleOffline = (d: any) => { if (String(d.userId) === String(otherUser?.id)) setIsOnline(false); };

        socketOn('chat:receive', handleReceive);
        socketOn('chat:sent', handleSent);
        socketOn('chat:typing', handleTyping);
        socketOn('chat:stopTyping', handleStopTyping);
        socketOn('chat:read', handleRead);
        socketOn('chat:delivered', handleDelivered);
        socketOn('user:online', handleOnline);
        socketOn('user:offline', handleOffline);

        return () => {
            socketOff('chat:receive', handleReceive);
            socketOff('chat:sent', handleSent);
            socketOff('chat:typing', handleTyping);
            socketOff('chat:stopTyping', handleStopTyping);
            socketOff('chat:read', handleRead);
            socketOff('chat:delivered', handleDelivered);
            socketOff('user:online', handleOnline);
            socketOff('user:offline', handleOffline);
            sendTimeouts.current.forEach(t => clearTimeout(t));
            sendTimeouts.current.clear();
        };
    }, [currentUser?.id, chatId, otherUser?.id]);

    // ─────────────────────────────────────────────────────────
    // DATA FETCH & PAGINATION
    // ─────────────────────────────────────────────────────────
    const { data: messagesData, isLoading } = useQuery({
        queryKey: ['messages', chatId],
        queryFn: async () => {
            const res = await chatApi.getMessages(chatId!, { page: 1, limit: 20 });
            return res.data.data;
        },
        enabled: !!chatId,
    });

    const messages = messagesData?.messages ?? [];


    useEffect(() => {
        if (messagesData?.pagination) {
            setHasMore(messagesData.pagination.hasMore ?? false);
        }
    }, [messagesData?.pagination]);

    const loadOlderMessages = useCallback(async () => {
        if (!hasMore || isLoadingMore || !chatId) return;
        setIsLoadingMore(true);
        try {
            const nextPage = page + 1;
            const res = await chatApi.getMessages(chatId, { page: nextPage, limit: 20 });
            const result = res.data.data;
            setHasMore(result.pagination?.hasMore ?? false);
            setPage(nextPage);
            queryClient.setQueryData(['messages', chatId], (old: any) => {
                const current = old?.messages ?? [];
                const currentIds = new Set(current.map((m: any) => String(m.id)));
                const older = (result.messages ?? []).filter((m: any) => !currentIds.has(String(m.id)));
                return { ...old, messages: [...older, ...current] };
            });
        } catch (e) {
            console.warn('[Chat] loadOlderMessages error:', e);
        } finally {
            setIsLoadingMore(false);
        }
    }, [hasMore, isLoadingMore, chatId, page, queryClient]);

    // ─────────────────────────────────────────────────────────
    // ENVOI DE MESSAGE
    // ─────────────────────────────────────────────────────────
    const sendMessageMutation = useMutation({
        mutationFn: async ({ content, tempId, type = 'text' }: { content: string; tempId: string; type?: string }) => {
            if (!chatId) return Promise.reject('Chat non initialisé');
            
            // STRICT + DETERMINISTIC: receiverId is the only source
            if (!receiverId) return Promise.reject('Destinataire requis');
            if (!isSocketConnected()) return Promise.reject('Socket non connecté');

            socketSend('chat:send', { chatId, receiverId, content, tempId, type });


            const timeout = setTimeout(() => {
                queryClient.setQueryData(['messages', chatId], (old: any) => {
                    const current = old?.messages ?? [];
                    return {
                        ...old,
                        messages: current.map((m: any) =>
                            String(m.id) === String(tempId) && (m.status === 'sending' || m.status === 'uploading')
                                ? { ...m, status: 'failed' }
                                : m
                        )
                    };
                });
                sendTimeouts.current.delete(tempId);
            }, SEND_TIMEOUT_MS);
            sendTimeouts.current.set(tempId, timeout);

            return { tempId, content, type };
        },
        onMutate: async ({ content, tempId, type = 'text' }) => {
            if (type === 'text') setMessage('');
            await queryClient.cancelQueries({ queryKey: ['messages', chatId] });
            const previousData: any = queryClient.getQueryData(['messages', chatId]);

            queryClient.setQueryData(['messages', chatId], {
                ...previousData,
                messages: [
                    ...(previousData?.messages ?? []),
                    {
                        id: tempId,
                        chat_id: chatId,
                        sender_id: currentUser?.id,
                        content,
                        created_at: new Date().toISOString(),
                        status: 'sending',
                        type,
                    },
                ]
            });

            if (isNearBottom.current) {
                setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
            }
            return { previousData };
        },
        onError: (err: any, _vars, ctx) => {
            console.error('[Chat] SEND ERROR:', err);
            if (ctx?.previousData) {
                queryClient.setQueryData(['messages', chatId], ctx.previousData);
            }
        },
    });

    const retryMessage = useCallback((failedMsg: any) => {
        queryClient.setQueryData(['messages', chatId], (old: any) => ({
            ...old,
            messages: (old?.messages ?? []).filter((m: any) => String(m.id) !== String(failedMsg.id))
        }));
        const tempId = `temp-${Date.now()}`;
        sendMessageMutation.mutate({ content: failedMsg.content, tempId, type: failedMsg.type || 'text' });
    }, [chatId, queryClient, sendMessageMutation]);

    const uploadAndSendImage = useCallback(async (uri: string) => {
        if (!chatId) return;
        const tempId = `temp-${Date.now()}`;

        // Optimistic UI: Add as 'uploading'
        queryClient.setQueryData(['messages', chatId], (old: any) => ({
            ...old,
            messages: [
                ...(old?.messages ?? []),
                {
                    id: tempId,
                    chat_id: chatId,
                    sender_id: currentUser?.id,
                    content: uri,
                    created_at: new Date().toISOString(),
                    status: 'uploading',
                    type: 'image'
                }
            ]
        }));
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

        try {
            const formData = new FormData();
            const filename = uri.split('/').pop() || 'image.jpg';
            const match = /\.(\w+)$/.exec(filename);
            const mimeType = match ? `image/${match[1]}` : `image/jpeg`;

            formData.append('chat_media', {
                uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
                name: filename,
                type: mimeType,
            } as any);

            const { data } = await chatApi.uploadMedia(formData);
            
            // Remove uploading placeholder and send via socket via mutation
            queryClient.setQueryData(['messages', chatId], (old: any) => ({
                ...old,
                messages: (old?.messages ?? []).filter(m => String(m.id) !== String(tempId))
            }));

            sendMessageMutation.mutate({ content: data.url, tempId, type: 'image' });
        } catch (error) {
            console.error('[Chat] Image upload failed:', error);
            queryClient.setQueryData(['messages', chatId], (old: any) => ({
                ...old,
                messages: (old?.messages ?? []).map(m => 
                    String(m.id) === String(tempId) ? { ...m, status: 'failed' } : m
                )
            }));
        }
    }, [chatId, currentUser?.id, queryClient, sendMessageMutation]);

    const handlePickImage = useCallback(async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') return;

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.7,
        });

        if (!result.canceled && result.assets?.[0]) {
            setShowAttach(false);
            uploadAndSendImage(result.assets[0].uri);
        }
    }, [uploadAndSendImage]);

    // ─────────────────────────────────────────────────────────
    // UI HELPERS
    // ─────────────────────────────────────────────────────────
    const sortedMessages = useMemo(() => {
        const seen = new Set<string>();
        return [...messages]
            .filter(m => { if (seen.has(String(m.id))) return false; seen.add(String(m.id)); return true; })
            .sort((a, b) => new Date(a.created_at ?? a.createdAt ?? 0).getTime() - new Date(b.created_at ?? b.createdAt ?? 0).getTime());
    }, [messages]);

    const listData = useMemo(() =>
        isTyping ? [...sortedMessages, { id: 'typing-indicator', type: 'typing' }] : sortedMessages,
        [sortedMessages, isTyping]);

    const renderMessage = useCallback(({ item, index }: { item: any; index: number }) => {
        if (item.type === 'typing') return <TypingBubble />;

        const prev = sortedMessages[index - 1];
        const next = sortedMessages[index + 1];
        const sid = String(item.sender_id ?? item.senderId ?? '');

        return (
            <View>
                <ChatBubble
                    message={item}
                    user={currentUser}
                    isFirstInGroup={!prev || String(prev.sender_id ?? prev.senderId) !== sid}
                    isLastInGroup={!next || String(next.sender_id ?? next.senderId) !== sid}
                />
                {item.status === 'failed' && (
                    <FailedMessageRow msg={item} onRetry={retryMessage} />
                )}
            </View>
        );
    }, [sortedMessages, currentUser, retryMessage]);

    const toggleAttach = useCallback(() => {
        Animated.spring(attachAnim, {
            toValue: showAttach ? 0 : 1,
            friction: 10, tension: 50,
            useNativeDriver: true,
        }).start();
        setShowAttach(v => !v);
    }, [showAttach, attachAnim]);

    const handleChangeText = useCallback((text: string) => {
        setMessage(text);
        if (!chatId || !receiverId) return;
        socketSend('chat:typing', { chatId, receiverId });
        if (typingTimeout.current) clearTimeout(typingTimeout.current);
        typingTimeout.current = setTimeout(() => {
            socketSend('chat:stopTyping', { chatId, receiverId });
        }, 1000);
    }, [chatId, receiverId]);


    const handleScroll = useCallback((e: any) => {
        const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
        isNearBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 100;
        if (contentOffset.y < 60 && hasMore && !isLoadingMore) {
            loadOlderMessages();
        }
    }, [hasMore, isLoadingMore, loadOlderMessages]);

    // ─────────────────────────────────────────────────────────
    // LOADER INITIAL
    // ─────────────────────────────────────────────────────────
    if (!chatId) {
        return (
            <SafeAreaView style={styles.centered}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Typography variant="body" style={{ marginTop: 12, color: colors.textSecondary }}>
                    Initialisation du chat...
                </Typography>
            </SafeAreaView>
        );
    }

    // ─────────────────────────────────────────────────────────
    // RENDER
    // ─────────────────────────────────────────────────────────
    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
            >
                {/* HEADER */}
                <View style={styles.headerWrapper}>
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                            <ArrowLeft size={24} color={colors.textPrimary} />
                        </TouchableOpacity>

                        <View style={styles.headerAvatarContainer}>
                            <Image
                                source={{ uri: otherUser?.avatarUrl ?? `https://ui-avatars.com/api/?name=${avatarFallback}&background=random` }}
                                style={styles.headerAvatar}
                            />
                            {isOnline && <View style={styles.onlineDot} />}
                        </View>

                        <View style={styles.headerInfo}>
                            <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>
                                {displayName}
                            </Typography>
                            <Typography
                                variant="micro"
                                color={isOnline ? colors.success : colors.textSecondary}
                                style={{ fontWeight: '600' }}
                            >
                                {isOnline ? 'En ligne' : 'Hors ligne'}
                            </Typography>
                        </View>

                        <View style={styles.headerActions}>
                            <TouchableOpacity style={styles.iconBtn}>
                                <Phone size={20} color={colors.textPrimary} />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.iconBtn}>
                                <MoreVertical size={20} color={colors.textPrimary} />
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* MESSAGES */}
                <View style={styles.chatArea}>
                    {isLoading ? (
                        <View style={styles.loadingBox}>
                            <ActivityIndicator color={colors.primary} />
                        </View>
                    ) : (
                        <FlatList
                            ref={flatListRef}
                            data={listData}
                            keyExtractor={(item: any, idx) => (item?.id ?? idx).toString()}
                            renderItem={renderMessage}
                            contentContainerStyle={styles.listContent}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            initialNumToRender={15}
                            windowSize={10}
                            maxToRenderPerBatch={10}
                            updateCellsBatchingPeriod={30}
                            removeClippedSubviews={Platform.OS === 'android'}
                            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
                            ListHeaderComponent={
                                isLoadingMore
                                    ? <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 8 }} />
                                    : null
                            }
                            onContentSizeChange={() => {
                                if (isNearBottom.current) {
                                    flatListRef.current?.scrollToEnd({ animated: true });
                                }
                            }}
                            onScroll={handleScroll}
                            scrollEventThrottle={16}
                        />
                    )}
                </View>

                {/* ATTACH MENU */}
                {showAttach && (
                    <Animated.View
                        style={[
                            styles.attachMenu,
                            { transform: [{ translateY: attachAnim.interpolate({ inputRange: [0, 1], outputRange: [150, 0] }) }] },
                        ]}
                    >
                        <View style={styles.attachGrid}>
                            {[
                                { icon: <Camera size={24} color="#6366F1" />, label: 'Caméra', bg: '#EEF2FF' },
                                { icon: <ImageIcon size={24} color="#10B981" />, label: 'Galerie', bg: '#F0FDF4', onPress: handlePickImage },
                                { icon: <MapPin size={24} color="#F59E0B" />, label: 'Lieu', bg: '#FFF7ED' },
                            ].map(({ icon, label, bg, onPress }) => (
                                <TouchableOpacity key={label} style={styles.attachItem} onPress={onPress}>
                                    <View style={[styles.attachIconBox, { backgroundColor: bg }]}>{icon}</View>
                                    <Typography variant="micro">{label}</Typography>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </Animated.View>
                )}

                {/* INPUT BAR */}
                <View style={styles.inputContainer}>
                    <View style={styles.inputBar}>
                        <TouchableOpacity style={styles.plusBtn} onPress={toggleAttach}>
                            <Plus size={24} color={showAttach ? colors.primary : colors.textMuted} />
                        </TouchableOpacity>
                        <TextInput
                            style={styles.input}
                            placeholder="Écrivez votre message..."
                            placeholderTextColor={colors.textMuted}
                            value={message}
                            onChangeText={handleChangeText}
                            multiline
                        />
                        <TouchableOpacity
                            style={[styles.sendBtn, (!message.trim() || !chatId) && styles.sendBtnDisabled]}
                            onPress={() => {
                                const trimmed = message.trim();
                                if (!trimmed) return;
                                const tempId = `temp-${Date.now()}`;
                                sendMessageMutation.mutate({ content: trimmed, tempId });
                            }}
                            disabled={!message.trim() || !chatId}
                        >
                            <Send size={20} color={colors.textWhite} />
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.backgroundLight },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.backgroundLight },
    container: { flex: 1, backgroundColor: colors.backgroundLight },
    headerWrapper: {
        backgroundColor: colors.backgroundCard,
        paddingTop: Platform.OS === 'ios' ? 50 : 30,
        ...shadows.sm,
        zIndex: 10,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    backBtn: { padding: spacing.sm, marginLeft: -spacing.sm },
    headerAvatarContainer: { position: 'relative', marginLeft: spacing.sm },
    headerAvatar: {
        width: 44, height: 44, borderRadius: 22,
        borderWidth: 2, borderColor: colors.primaryLight + '40',
    },
    onlineDot: {
        position: 'absolute', bottom: 0, right: 0,
        width: 12, height: 12, borderRadius: 6,
        backgroundColor: colors.success,
        borderWidth: 2, borderColor: colors.backgroundCard,
    },
    headerInfo: { flex: 1, marginLeft: spacing.md },
    headerActions: { flexDirection: 'row', gap: spacing.sm },
    iconBtn: {
        width: 40, height: 40,
        justifyContent: 'center', alignItems: 'center',
        borderRadius: 20, backgroundColor: colors.backgroundLight,
    },
    chatArea: { flex: 1 },
    loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    listContent: { padding: 16, paddingBottom: 20 },
    typingBubble: {
        backgroundColor: '#f1f1f1',
        borderRadius: 18, borderTopLeftRadius: 4,
        paddingHorizontal: 14, paddingVertical: 10,
        flexDirection: 'row', alignItems: 'center',
    },
    failedRow: {
        flexDirection: 'row', alignItems: 'center',
        alignSelf: 'flex-end',
        marginRight: 16, marginTop: -4, marginBottom: 6,
    },
    retryBtn: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 8, paddingVertical: 3,
        borderRadius: 999, borderWidth: 1, borderColor: colors.primary,
    },
    inputContainer: {
        paddingHorizontal: spacing.xl, paddingVertical: 10,
        backgroundColor: colors.backgroundCard,
        borderTopWidth: 1, borderTopColor: colors.border,
    },
    inputBar: {
        flexDirection: 'row', alignItems: 'flex-end',
        backgroundColor: colors.backgroundLight,
        borderRadius: 28, paddingHorizontal: 8, paddingVertical: 8,
        borderWidth: 1, borderColor: colors.border,
    },
    plusBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center', borderRadius: 20 },
    input: {
        flex: 1, paddingHorizontal: 12, paddingVertical: 8,
        maxHeight: 100, fontSize: 16, color: colors.textPrimary,
        textAlignVertical: 'center',
    },
    sendBtn: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: colors.primary,
        justifyContent: 'center', alignItems: 'center',
        ...shadows.primary,
    },
    sendBtnDisabled: { backgroundColor: colors.border, shadowOpacity: 0 },
    attachMenu: {
        backgroundColor: colors.backgroundCard,
        borderTopWidth: 1, borderTopColor: colors.border,
        paddingTop: spacing.lg, paddingBottom: spacing.xxl,
    },
    attachGrid: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: spacing.xl },
    attachItem: { alignItems: 'center' },
    attachIconBox: {
        width: 56, height: 56, borderRadius: 28,
        justifyContent: 'center', alignItems: 'center', marginBottom: 8,
    },
});

export default ChatDetailScreen;