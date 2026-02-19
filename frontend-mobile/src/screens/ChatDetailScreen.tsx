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
        },
    });

    const toggleAttach = () => {
        Animated.spring(attachAnim, {
            toValue: showAttach ? 0 : 1,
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
                        colors={['#1E293B', '#0F172A']}
                        style={[styles.bubble, styles.myBubble]}
                    >
                        <Typography variant="body" color={colors.textWhite}>{item.content}</Typography>
                        <View style={styles.bubbleFooter}>
                            <Typography variant="micro" color="rgba(255,255,255,0.6)">22:15</Typography>
                            <CheckCheck size={14} color={colors.primary} style={{ marginLeft: 4 }} />
                        </View>
                    </LinearGradient>
                ) : (
                    <View style={[styles.bubble, styles.otherBubble]}>
                        <Typography variant="body">{item.content}</Typography>
                        <Typography variant="micro" color={colors.textMuted} style={styles.otherTime}>22:16</Typography>
                    </View>
                )}
            </View>
        );
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Image
                    source={{ uri: otherUser.avatarUrl || `https://ui-avatars.com/api/?name=${otherUser.firstName}` }}
                    style={styles.headerAvatar}
                />
                <View style={styles.headerInfo}>
                    <Typography variant="bodyMedium">{otherUser.firstName} {otherUser.lastName}</Typography>
                    <Typography variant="micro" color={colors.primary}>En ligne</Typography>
                </View>
                <View style={styles.headerActions}>
                    <TouchableOpacity style={styles.actionBtn}>
                        <Phone size={20} color={colors.textPrimary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtn}>
                        <MoreVertical size={20} color={colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.chatArea}>
                {isLoading ? (
                    <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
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
                <Animated.View style={[styles.attachMenu, { transform: [{ translateY: attachAnim.interpolate({ inputRange: [0, 1], outputRange: [100, 0] }) }] }]}>
                    <TouchableOpacity style={styles.attachItem}><Camera size={24} color={colors.primary} /></TouchableOpacity>
                    <TouchableOpacity style={styles.attachItem}><ImageIcon size={24} color={colors.primary} /></TouchableOpacity>
                    <TouchableOpacity style={styles.attachItem}><MapPin size={24} color={colors.primary} /></TouchableOpacity>
                </Animated.View>
            )}

            <View style={styles.inputBar}>
                <TouchableOpacity style={styles.plusBtn} onPress={toggleAttach}>
                    <Plus size={24} color={colors.textMuted} />
                </TouchableOpacity>
                <TextInput
                    style={styles.input}
                    placeholder="Message..."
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
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingTop: 60,
        paddingBottom: spacing.md,
        backgroundColor: colors.backgroundCard,
        ...shadows.sm,
    },
    headerAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        marginLeft: spacing.md,
    },
    headerInfo: {
        flex: 1,
        marginLeft: spacing.md,
    },
    headerActions: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    actionBtn: {
        padding: spacing.xs,
    },
    chatArea: {
        flex: 1,
    },
    list: {
        padding: spacing.lg,
    },
    messageRow: {
        marginBottom: spacing.md,
        maxWidth: '85%',
    },
    myRow: {
        alignSelf: 'flex-end',
    },
    otherRow: {
        alignSelf: 'flex-start',
    },
    bubble: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
    },
    myBubble: {
        borderBottomRightRadius: 4,
    },
    otherBubble: {
        backgroundColor: colors.backgroundCard,
        borderBottomLeftRadius: 4,
        ...shadows.sm,
    },
    bubbleFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        marginTop: 4,
    },
    otherTime: {
        textAlign: 'right',
        marginTop: 4,
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        backgroundColor: colors.backgroundCard,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
        paddingBottom: Platform.OS === 'ios' ? 30 : spacing.md,
    },
    plusBtn: {
        padding: spacing.xs,
    },
    input: {
        flex: 1,
        backgroundColor: '#F1F5F9',
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: 8,
        marginHorizontal: spacing.md,
        maxHeight: 120,
        fontSize: 16,
    },
    sendBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.green,
    },
    sendBtnDisabled: {
        backgroundColor: colors.border,
        shadowOpacity: 0,
    },
    attachMenu: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: spacing.xxl,
        backgroundColor: colors.backgroundCard,
        paddingVertical: spacing.lg,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    attachItem: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#F0FDF4',
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default ChatDetailScreen;
