import React, { useState, useEffect, useRef } from 'react';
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
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    Phone,
    MoreVertical,
    Plus,
    Send,
    CheckCheck,
    Camera,
    Image as ImageIcon,
    MapPin
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, typography, shadows } from '../constants/theme';
import { Typography } from '../components/common/Typography';
import { chatApi } from '../services/api';
import { useAuthStore } from '../store/authStore';

const ChatDetailScreen = () => {
    const route = useRoute();
    const navigation = useNavigation<any>();
    const { chatId: initialChatId, otherUser: initialOtherUser } = route.params as any || {};
    const [chatId, setChatId] = useState<string | null>(initialChatId);
    const { user: currentUser } = useAuthStore();
    const [message, setMessage] = useState('');
    const [showAttach, setShowAttach] = useState(false);
    const queryClient = useQueryClient();
    const flatListRef = useRef<FlatList>(null);
    const attachAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (!chatId && initialOtherUser?.id) {
            chatApi.initiate(initialOtherUser.id).then(res => setChatId(res.data.data.id));
        }
    }, [chatId, initialOtherUser]);

    const { data: messages, isLoading } = useQuery({
        queryKey: ['messages', chatId],
        queryFn: async () => {
            const res = await chatApi.getMessages(chatId!);
            return res.data.data;
        },
        enabled: !!chatId,
        refetchInterval: 5000,
    });

    const otherUser = initialOtherUser || {};

    const sendMessageMutation = useMutation({
        mutationFn: (content: string) => chatApi.sendMessage(chatId!, content),
        onSuccess: () => {
            setMessage('');
            queryClient.invalidateQueries({ queryKey: ['messages', chatId] });
            setTimeout(() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true }), 100);
        },
    });

    const toggleAttach = () => {
        Animated.spring(attachAnim, {
            toValue: showAttach ? 0 : 1,
            friction: 10,
            tension: 50,
            useNativeDriver: true,
        }).start();
        setShowAttach(!showAttach);
    };

    const renderMessage = ({ item }: { item: any }) => {
        const isMine = item.senderId === currentUser?.id;
        return (
            <View style={[styles.messageRow, isMine ? styles.myRow : styles.otherRow]}>
                {isMine ? (
                    <LinearGradient
                        colors={['#10B981', '#059669']}
                        style={[styles.bubble, styles.myBubble]}
                    >
                        <Typography variant="body" color={colors.textWhite}>{item.content}</Typography>
                        <View style={styles.bubbleFooter}>
                            <Typography variant="micro" color="rgba(255,255,255,0.7)">22:15</Typography>
                            <CheckCheck size={14} color={colors.textWhite} style={{ marginLeft: 4 }} opacity={0.8} />
                        </View>
                    </LinearGradient>
                ) : (
                    <View style={[styles.bubble, styles.otherBubble]}>
                        <Typography variant="body" color={colors.textPrimary}>{item.content}</Typography>
                        <Typography variant="micro" color={colors.textMuted} style={styles.otherTime}>22:16</Typography>
                    </View>
                )}
            </View>
        );
    };

    const renderHeader = () => (
        <View style={styles.headerWrapper}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <View style={styles.headerAvatarContainer}>
                    <Image
                        source={{ uri: otherUser.avatarUrl || `https://ui-avatars.com/api/?name=${otherUser.firstName}` }}
                        style={styles.headerAvatar}
                    />
                    <View style={styles.onlineDot} />
                </View>
                <View style={styles.headerInfo}>
                    <Typography variant="bodyMedium" style={{ fontWeight: '700' }}>{otherUser.firstName} {otherUser.lastName}</Typography>
                    <Typography variant="micro" color={colors.primary} style={{ fontWeight: '600' }}>En ligne actuellement</Typography>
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
    );

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={0}
        >
            {renderHeader()}

            <View style={styles.chatArea}>
                {isLoading ? (
                    <View style={styles.loadingBox}>
                        <ActivityIndicator color={colors.primary} />
                    </View>
                ) : (
                    <FlatList
                        ref={flatListRef}
                        data={messages}
                        keyExtractor={(item, index) => (item?.id || index).toString()}
                        renderItem={renderMessage}
                        contentContainerStyle={styles.list}
                        inverted
                        showsVerticalScrollIndicator={false}
                    />
                )}
            </View>

            {showAttach && (
                <Animated.View style={[styles.attachMenu, { transform: [{ translateY: attachAnim.interpolate({ inputRange: [0, 1], outputRange: [150, 0] }) }] }]}>
                    <View style={styles.attachGrid}>
                        <TouchableOpacity style={styles.attachItem}>
                            <View style={[styles.attachIconBox, { backgroundColor: '#EEF2FF' }]}>
                                <Camera size={24} color="#6366F1" />
                            </View>
                            <Typography variant="micro">Caméra</Typography>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.attachItem}>
                            <View style={[styles.attachIconBox, { backgroundColor: '#F0FDF4' }]}>
                                <ImageIcon size={24} color="#10B981" />
                            </View>
                            <Typography variant="micro">Galerie</Typography>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.attachItem}>
                            <View style={[styles.attachIconBox, { backgroundColor: '#FFF7ED' }]}>
                                <MapPin size={24} color="#F59E0B" />
                            </View>
                            <Typography variant="micro">Lieu</Typography>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            )}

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
                        onChangeText={setMessage}
                        multiline
                    />
                    <TouchableOpacity
                        style={[styles.sendBtn, !message.trim() && styles.sendBtnDisabled]}
                        onPress={() => sendMessageMutation.mutate(message)}
                        disabled={!message.trim()}
                    >
                        <Send size={20} color={colors.textWhite} />
                    </TouchableOpacity>
                </View>
            </View>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.backgroundLight,
    },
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
    backBtn: {
        padding: spacing.sm,
        marginLeft: -spacing.sm,
    },
    headerAvatarContainer: {
        position: 'relative',
        marginLeft: spacing.sm,
    },
    headerAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: colors.primaryLight + '40',
    },
    onlineDot: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: colors.success,
        borderWidth: 2,
        borderColor: colors.backgroundCard,
    },
    headerInfo: {
        flex: 1,
        marginLeft: spacing.md,
    },
    headerActions: {
        flexDirection: 'row',
        gap: spacing.sm,
    },
    iconBtn: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 20,
        backgroundColor: colors.backgroundLight,
    },
    chatArea: {
        flex: 1,
    },
    loadingBox: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    list: {
        padding: spacing.xl,
        paddingBottom: spacing.lg,
    },
    messageRow: {
        marginBottom: spacing.lg,
        maxWidth: '80%',
    },
    myRow: {
        alignSelf: 'flex-end',
    },
    otherRow: {
        alignSelf: 'flex-start',
    },
    bubble: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 20,
        ...shadows.sm,
    },
    myBubble: {
        borderBottomRightRadius: 4,
    },
    otherBubble: {
        backgroundColor: colors.backgroundCard,
        borderBottomLeftRadius: 4,
        borderWidth: 1,
        borderColor: colors.border,
    },
    bubbleFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        marginTop: 4,
    },
    otherTime: {
        marginTop: 4,
        fontSize: 10,
    },
    inputContainer: {
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
        backgroundColor: colors.backgroundCard,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingBottom: Platform.OS === 'ios' ? 40 : spacing.lg,
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        backgroundColor: colors.backgroundLight,
        borderRadius: 28,
        paddingHorizontal: 8,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: colors.border,
    },
    plusBtn: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 20,
    },
    input: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        maxHeight: 100,
        fontSize: 16,
        color: colors.textPrimary,
        textAlignVertical: 'center',
    },
    sendBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.bordeaux,
    },
    sendBtnDisabled: {
        backgroundColor: colors.border,
        shadowOpacity: 0,
    },
    attachMenu: {
        backgroundColor: colors.backgroundCard,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingTop: spacing.lg,
        paddingBottom: spacing.xxl,
    },
    attachGrid: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingHorizontal: spacing.xl,
    },
    attachItem: {
        alignItems: 'center',
    },
    attachIconBox: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
});

export default ChatDetailScreen;
