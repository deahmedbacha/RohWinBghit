import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { format, isToday, isYesterday } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { resolveMediaUrl } from '../../utils/media';

interface ChatProps {
    noLayout?: boolean;
}

const ChatLayout: React.FC<{ user: any, noLayout?: boolean, children: React.ReactNode }> = ({ user, noLayout, children }) => {
    if (noLayout) return <React.Fragment>{children}</React.Fragment>;
    return <React.Fragment>{children}</React.Fragment>;
};

/* ── Helper: format date label for message groups ───────────── */
const formatDateLabel = (dateStr: string) => {
    const d = new Date(dateStr);
    if (isToday(d)) return "Aujourd'hui";
    if (isYesterday(d)) return 'Hier';
    return format(d, 'EEEE dd MMMM', { locale: fr });
};

/* ── Helper: group messages by date ─────────────────────────── */
const groupMessagesByDate = (msgs: any[]) => {
    const groups: { date: string; messages: any[] }[] = [];
    let currentDate = '';
    for (const msg of msgs) {
        const d = format(new Date(msg.created_at), 'yyyy-MM-dd');
        if (d !== currentDate) {
            currentDate = d;
            groups.push({ date: d, messages: [msg] });
        } else {
            groups[groups.length - 1].messages.push(msg);
        }
    }
    return groups;
};

const Chat: React.FC<ChatProps> = ({ noLayout }) => {
    const { userId: targetUserId } = useParams<{ userId: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useAuthStore();
    const [activeChat, setActiveChat] = useState<any>(null);
    const [messageInput, setMessageInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [isMobileListVisible, setIsMobileListVisible] = useState(!targetUserId);

    // Media states
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [isUploading, setIsUploading] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<BlobPart[]>([]);
    const timerRef = useRef<any>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const isDriver = user?.role === 'driver';

    // Fetch all user chats
    const { data: chats, isLoading: chatsLoading } = useQuery({
        queryKey: ['chats'],
        queryFn: async () => {
            const response = await chatApi.getChats();
            return response.data.data;
        },
        refetchInterval: 5000
    });

    // Initialize/Find chat
    useEffect(() => {
        const initChat = async () => {
            if (targetUserId && chats) {
                const existing = chats.find((c: any) => c.otherUser?.id?.toString() === targetUserId.toString());

                if (existing) {
                    setActiveChat(existing);
                    setIsMobileListVisible(false);
                } else {
                    try {
                        const response = await chatApi.initiate(targetUserId);
                        setActiveChat(response.data.data || response.data);
                        setIsMobileListVisible(false);
                        queryClient.invalidateQueries({ queryKey: ['chats'] });
                    } catch (error) {
                        console.error('Failed to initiate chat', error);
                        navigate(isDriver ? '/driver' : '/passenger/my-bookings');
                    }
                }
            }
        };
        initChat();
    }, [targetUserId, chats, navigate, queryClient, isDriver]);

    // Fetch messages
    const { data: messages, isLoading: messagesLoading } = useQuery({
        queryKey: ['messages', activeChat?.id],
        queryFn: async () => {
            if (!activeChat?.id) return [];
            const response = await chatApi.getMessages(activeChat.id);
            return response.data.data.messages || [];
        },
        enabled: !!activeChat?.id,
        refetchInterval: 3000
    });

    const sendMessageMutation = useMutation({
        mutationFn: (content: string) => chatApi.sendMessage(activeChat.id, content),
        onSuccess: () => {
            setMessageInput('');
            queryClient.invalidateQueries({ queryKey: ['messages', activeChat.id] });
            queryClient.invalidateQueries({ queryKey: ['chats'] });
        },
        onError: () => toast.error('Impossible d\'envoyer le message.')
    });

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSendMessage = (e: React.FormEvent) => {
        e.preventDefault();
        if (messageInput.trim() && activeChat) {
            sendMessageMutation.mutate(messageInput);
        }
    };

    const handleChatSelect = (chat: any) => {
        setActiveChat(chat);
        setIsMobileListVisible(false);
        const basePath = isDriver ? '/driver/messages' : '/passenger/messages';
        navigate(`${basePath}/${chat.otherUser?.id}`);
    };

    // Media Handling Functions
    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data);
            };

            mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                stream.getTracks().forEach(track => track.stop());
                
                if (audioChunksRef.current.length > 0 && audioBlob.size > 0 && activeChat) {
                    await uploadAndSendMedia(audioBlob, `audio-${Date.now()}.webm`);
                }
                cleanupRecordingSession();
            };

            mediaRecorder.start();
            setIsRecording(true);
            setRecordingTime(0);
            timerRef.current = setInterval(() => setRecordingTime(prev => prev + 1), 1000);
        } catch (error) {
            console.error('Error accessing microphone', error);
            toast.error('Accès au microphone refusé ou impossible.');
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
    };

    const cancelRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            audioChunksRef.current = []; // Clear to avoid uploading
            mediaRecorderRef.current.stop(); // This triggers onstop, which checks if chunks is empty.
        }
        cleanupRecordingSession();
    };

    const cleanupRecordingSession = () => {
        setIsRecording(false);
        setRecordingTime(0);
        if (timerRef.current) clearInterval(timerRef.current);
    }

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !activeChat) return;

        await uploadAndSendMedia(file, file.name);
        e.target.value = ''; // Reset input
    };

    const uploadAndSendMedia = async (blob: Blob, filename: string) => {
        if (!activeChat) return;
        setIsUploading(true);
        try {
            const formData = new FormData();
            formData.append('chat_media', blob, filename);
            const { data } = await chatApi.uploadMedia(formData);
            const url = data.data?.url || data.url;

            const isAudio = blob.type.startsWith('audio');
            const typeVar = isAudio ? 'audio' : 'image';
            const metadata = isAudio ? { duration: recordingTime } : undefined;

            await chatApi.sendMessage(activeChat.id, url, typeVar, metadata);
            queryClient.invalidateQueries({ queryKey: ['messages', activeChat.id] });
            queryClient.invalidateQueries({ queryKey: ['chats'] });
        } catch (error) {
            console.error('Media upload failed', error);
            toast.error("L'envoi du média a échoué.");
        } finally {
            setIsUploading(false);
        }
    };

    const messageGroups = messages ? groupMessagesByDate(messages) : [];

    return (
        <ChatLayout user={user} noLayout={noLayout}>
            <div className="max-w-6xl mx-auto px-4 py-6 pb-24">

                {/* ── Page Header ──────────────────────────────── */}
                <div className="mb-6">
                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight italic">
                        Mes <span className="text-brand-green">Messages</span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">
                        {chats?.length || 0} conversation{(chats?.length || 0) !== 1 ? 's' : ''}
                    </p>
                </div>

                {/* ── Main Container ──────────────────────────── */}
                <div className="h-[calc(100vh-14rem)] flex gap-4 overflow-hidden">

                    {/* ═══ Conversations List ═══════════════════ */}
                    <div className={`w-full md:w-[340px] shrink-0 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden ${isMobileListVisible ? 'block' : 'hidden md:flex'}`}>

                        {/* Search bar */}
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl px-4 py-3 border border-slate-100 dark:border-slate-700/50">
                                <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-lg">search</span>
                                <input
                                    type="text"
                                    placeholder="Rechercher une conversation..."
                                    className="flex-1 bg-transparent text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
                                />
                            </div>
                        </div>

                        {/* Conversations */}
                        <div className="flex-1 overflow-y-auto p-3 space-y-1">
                            {chatsLoading ? (
                                <div className="space-y-3 p-2">
                                    {[1, 2, 3, 4].map(i => (
                                        <div key={i} className="flex items-center gap-3 p-3 animate-pulse">
                                            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 shrink-0" />
                                            <div className="flex-1 space-y-2">
                                                <div className="h-3.5 w-24 bg-slate-100 dark:bg-slate-800 rounded-full" />
                                                <div className="h-3 w-36 bg-slate-100 dark:bg-slate-800 rounded-full" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : chats?.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                                    <div className="w-20 h-20 rounded-3xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center mb-5 border border-slate-100 dark:border-slate-800">
                                        <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-600">forum</span>
                                    </div>
                                    <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Aucune conversation</h3>
                                    <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed max-w-[200px]">
                                        Réservez un trajet pour commencer à discuter avec votre conducteur.
                                    </p>
                                </div>
                            ) : (
                                chats?.map((chat: any) => {
                                    const isActive = activeChat?.id === chat.id;
                                    const hasUnread = chat.unreadCount > 0 && !isActive;
                                    return (
                                        <button
                                            key={chat.id}
                                            onClick={() => handleChatSelect(chat)}
                                            className={`w-full p-3.5 rounded-2xl flex items-center gap-3.5 transition-all duration-200 group relative ${isActive
                                                ? 'bg-brand-green/5 dark:bg-brand-green/10 border border-brand-green/20 dark:border-brand-green/20 shadow-sm'
                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent'
                                                }`}
                                        >
                                            {/* Avatar */}
                                            <div className="relative shrink-0">
                                                <img
                                                    src={chat.otherUser?.avatarUrl && chat.otherUser.avatarUrl !== 'null' ? resolveMediaUrl(chat.otherUser.avatarUrl) : `https://ui-avatars.com/api/?name=${chat.otherUser?.firstName || 'U'}+${chat.otherUser?.lastName || 'N'}&background=10b981&color=fff&size=80`}
                                                    alt={chat.otherUser?.firstName || 'User'}
                                                    className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white dark:ring-slate-900 shadow-md"
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        target.onerror = null;
                                                        target.src = `https://ui-avatars.com/api/?name=${chat.otherUser?.firstName || 'U'}+${chat.otherUser?.lastName || 'N'}&background=10b981&color=fff&size=80`;
                                                    }}
                                                />
                                                {/* Online dot */}
                                                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-900" />
                                                {/* Unread badge */}
                                                {hasUnread && (
                                                    <div className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-brand-green rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center text-[9px] font-black text-white shadow-lg shadow-brand-green/30">
                                                        {chat.unreadCount}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Info */}
                                            <div className="flex-1 text-left overflow-hidden min-w-0">
                                                <div className="flex justify-between items-center mb-0.5">
                                                    <h3 className={`text-sm font-bold truncate ${isActive ? 'text-brand-green dark:text-brand-green' : 'text-slate-900 dark:text-white'}`}>
                                                        {chat.otherUser?.fullName || 'Utilisateur'}
                                                    </h3>
                                                    <span className={`text-[10px] font-bold shrink-0 ml-2 ${isActive ? 'text-brand-green' : 'text-slate-400 dark:text-slate-500'}`}>
                                                        {chat.lastMessage && format(new Date(chat.lastMessage.createdAt), 'HH:mm')}
                                                    </span>
                                                </div>
                                                <p className={`text-xs truncate ${hasUnread ? 'font-bold text-slate-800 dark:text-slate-200' : 'font-medium text-slate-400 dark:text-slate-500'}`}>
                                                    {chat.lastMessage ? (
                                                        <div className="flex items-center gap-1">
                                                            {chat.lastMessage.senderId === user?.id && <span className="text-slate-400 dark:text-slate-500">Vous: </span>}
                                                            {chat.lastMessage.type === 'audio' ? (
                                                                <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500 italic"><span className="material-symbols-outlined text-[12px]">mic</span> Audio</span>
                                                            ) : chat.lastMessage.type === 'image' ? (
                                                                <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500 italic"><span className="material-symbols-outlined text-[12px]">image</span> Image</span>
                                                            ) : chat.lastMessage.type === 'location' ? (
                                                                <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500 italic"><span className="material-symbols-outlined text-[12px]">location_on</span> Position</span>
                                                            ) : (
                                                                <span>{chat.lastMessage.content}</span>
                                                            )}
                                                        </div>
                                                    ) : <span className="italic text-slate-400 dark:text-slate-500">Nouvelle conversation</span>}
                                                </p>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* ═══ Chat Window ═══════════════════════════ */}
                    <div className={`flex-1 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col relative ${!isMobileListVisible ? 'block' : 'hidden md:flex'}`}>

                        {/* Subtle background pattern */}
                        <div className="absolute inset-0 zellige-pattern opacity-[0.015] dark:opacity-[0.03] pointer-events-none" />

                        {activeChat ? (
                            <>
                                {/* ── Chat Header ──────────────────────── */}
                                <div className="relative z-20 px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl flex items-center justify-between">
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        {/* Back button (mobile) */}
                                        <button
                                            onClick={() => setIsMobileListVisible(true)}
                                            className="md:hidden w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors border border-slate-100 dark:border-slate-700"
                                        >
                                            <span className="material-symbols-outlined text-lg">arrow_back</span>
                                        </button>

                                        {/* Avatar */}
                                        <div className="relative shrink-0">
                                            <img
                                                src={activeChat.otherUser?.avatarUrl && activeChat.otherUser.avatarUrl !== 'null' ? resolveMediaUrl(activeChat.otherUser.avatarUrl) : `https://ui-avatars.com/api/?name=${activeChat.otherUser?.firstName || 'D'}+${activeChat.otherUser?.lastName || 'N'}&background=10b981&color=fff&size=80`}
                                                alt={activeChat.otherUser?.firstName || 'User'}
                                                className="w-11 h-11 rounded-2xl object-cover ring-2 ring-white dark:ring-slate-900 shadow-md"
                                                onError={(e) => {
                                                    const target = e.target as HTMLImageElement;
                                                    target.onerror = null;
                                                    target.src = `https://ui-avatars.com/api/?name=${activeChat.otherUser?.firstName || 'D'}+${activeChat.otherUser?.lastName || 'N'}&background=10b981&color=fff&size=80`;
                                                }}
                                            />
                                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-900" />
                                        </div>

                                        {/* Name */}
                                        <div className="truncate">
                                            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate tracking-tight">{activeChat.otherUser?.fullName || 'Utilisateur'}</h3>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                                <span className="text-[10px] font-bold text-emerald-500 dark:text-emerald-400 uppercase tracking-wider">En ligne</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Header actions */}
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors border border-slate-100 dark:border-slate-700">
                                            <span className="material-symbols-outlined text-[18px]">call</span>
                                        </button>
                                        <button className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors border border-slate-100 dark:border-slate-700">
                                            <span className="material-symbols-outlined text-[18px]">more_vert</span>
                                        </button>
                                    </div>
                                </div>

                                {/* ── Messages Area ────────────────────── */}
                                <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6 relative z-10">
                                    {messagesLoading ? (
                                        <div className="flex justify-center items-center h-full">
                                            <div className="relative">
                                                <div className="w-12 h-12 border-4 border-slate-100 dark:border-slate-800 border-t-brand-green rounded-full animate-spin" />
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <span className="material-symbols-outlined text-brand-green text-sm animate-pulse">chat</span>
                                                </div>
                                            </div>
                                        </div>
                                    ) : messages?.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center h-full text-center">
                                            <div className="w-16 h-16 rounded-3xl bg-brand-green/5 dark:bg-brand-green/10 flex items-center justify-center mb-4 border border-brand-green/10 dark:border-brand-green/20">
                                                <span className="material-symbols-outlined text-3xl text-brand-green">waving_hand</span>
                                            </div>
                                            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Dites bonjour ! 👋</h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-[220px] leading-relaxed">
                                                Commencez la conversation avec {activeChat.otherUser?.fullName?.split(' ')[0] || 'votre contact'}.
                                            </p>
                                        </div>
                                    ) : (
                                        messageGroups.map((group) => (
                                            <div key={group.date}>
                                                {/* Date separator */}
                                                <div className="flex items-center justify-center mb-5">
                                                    <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800" />
                                                    <span className="px-4 py-1.5 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-full shadow-sm mx-3 capitalize">
                                                        {formatDateLabel(group.date)}
                                                    </span>
                                                    <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800" />
                                                </div>

                                                {/* Messages */}
                                                <div className="space-y-3">
                                                    {group.messages.map((msg: any) => {
                                                        const isMe = msg.sender_id === user?.id;
                                                        return (
                                                            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
                                                                {/* Other user avatar (only for received) */}
                                                                {!isMe && (
                                                                    <img
                                                                        src={activeChat.otherUser?.avatarUrl && activeChat.otherUser.avatarUrl !== 'null' ? resolveMediaUrl(activeChat.otherUser.avatarUrl) : `https://ui-avatars.com/api/?name=${activeChat.otherUser?.firstName || 'U'}&background=10b981&color=fff&size=32`}
                                                                        alt=""
                                                                        className="w-7 h-7 rounded-xl object-cover mr-2.5 mt-auto mb-1 shrink-0 ring-1 ring-slate-100 dark:ring-slate-800 shadow-sm"
                                                                        onError={(e) => {
                                                                            const target = e.target as HTMLImageElement;
                                                                            target.onerror = null;
                                                                            target.src = `https://ui-avatars.com/api/?name=${activeChat.otherUser?.firstName || 'U'}&background=10b981&color=fff&size=32`;
                                                                        }}
                                                                    />
                                                                )}

                                                                <div className={`max-w-[75%] md:max-w-[60%] relative ${isMe ? 'order-1' : ''}`}>
                                                                    <div className={`px-4 py-3 rounded-2xl shadow-sm transition-shadow group-hover:shadow-md ${isMe
                                                                        ? 'bg-brand-green text-white rounded-br-md'
                                                                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 rounded-bl-md border border-slate-100 dark:border-slate-700/50'
                                                                        }`}>
                                                                        
                                                                        {msg.type === 'audio' ? (
                                                                            <div className="flex flex-col gap-2 min-w-[200px]">
                                                                                <div className="flex items-center gap-2">
                                                                                    <span className="material-symbols-outlined text-lg">mic</span>
                                                                                    {msg.metadata?.duration && <span className="text-xs font-bold">{formatTime(msg.metadata.duration)}</span>}
                                                                                </div>
                                                                                <audio controls src={resolveMediaUrl(msg.content)} className="w-[200px] h-8 rounded-full [&::-webkit-media-controls-panel]:bg-white/20" />
                                                                            </div>
                                                                        ) : msg.type === 'image' ? (
                                                                            <a href={resolveMediaUrl(msg.content)} target="_blank" rel="noopener noreferrer" className="block max-w-sm rounded overflow-hidden mt-1 cursor-pointer">
                                                                                <img src={resolveMediaUrl(msg.content)} alt="Attachment" className="max-w-[240px] max-h-[300px] object-cover rounded-xl" />
                                                                            </a>
                                                                        ) : msg.type === 'location' ? (
                                                                            <div className="flex items-center gap-2 bg-black/10 dark:bg-black/30 p-2 rounded-xl text-sm font-medium">
                                                                                <span className="material-symbols-outlined shrink-0 text-xl text-red-500">location_on</span>
                                                                                <a href={`https://www.google.com/maps/search/?api=1&query=${msg.content}`} target="_blank" rel="noopener noreferrer" className="underline hover:text-white/80">Position partagée</a>
                                                                            </div>
                                                                        ) : (
                                                                            <p className="text-[13px] md:text-sm font-medium leading-relaxed break-words whitespace-pre-wrap">{msg.content}</p>
                                                                        )}

                                                                        <div className={`flex items-center gap-1.5 mt-1.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
                                                                            <span className={`text-[9px] font-bold tracking-wider ${isMe ? 'text-white/60' : 'text-slate-400 dark:text-slate-500'}`}>
                                                                                {format(new Date(msg.created_at), 'HH:mm')}
                                                                            </span>
                                                                            {isMe && (
                                                                                <span className="material-symbols-outlined text-[12px] text-white/50">done_all</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                    <div ref={messagesEndRef} />
                                </div>

                                {/* ── Input Area ───────────────────────── */}
                                <div className="relative z-20 p-4 border-t border-slate-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
                                    {isUploading && (
                                        <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md z-30 flex items-center justify-center gap-2">
                                            <div className="w-4 h-4 border-2 border-brand-green border-t-transparent rounded-full animate-spin"></div>
                                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Envoi du média en cours...</span>
                                        </div>
                                    )}

                                    <form onSubmit={handleSendMessage} className="flex items-center gap-3">
                                        {/* Hidden File Input */}
                                        <input 
                                            type="file" 
                                            ref={fileInputRef} 
                                            className="hidden" 
                                            accept="image/*" 
                                            onChange={handleFileSelect} 
                                        />

                                        {/* Attachment */}
                                        <button 
                                            type="button" 
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={isRecording || isUploading}
                                            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 dark:text-slate-500 transition-colors border border-slate-100 dark:border-slate-700 disabled:opacity-50"
                                        >
                                            <span className="material-symbols-outlined text-lg">attach_file</span>
                                        </button>

                                        {/* Input or Voice Recording Progress */}
                                        {!isRecording ? (
                                            <div className="flex-1 relative">
                                                <input
                                                    type="text"
                                                    value={messageInput}
                                                    onChange={(e) => setMessageInput(e.target.value)}
                                                    placeholder="Écrivez votre message..."
                                                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50 focus:border-brand-green/40 focus:ring-4 focus:ring-brand-green/10 rounded-2xl pl-5 pr-12 py-3.5 outline-none transition-all text-sm font-medium text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                                                />
                                            </div>
                                        ) : (
                                            <div className="flex-1 flex items-center justify-between bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 rounded-2xl pl-5 pr-3 py-2 animate-pulse">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-bounce"></span>
                                                    <span className="text-red-500 font-bold text-sm">{formatTime(recordingTime)}</span>
                                                    <span className="text-red-500/80 text-xs font-medium ml-2">Enregistrement audio...</span>
                                                </div>
                                                <button type="button" onClick={cancelRecording} className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 flex items-center justify-center hover:bg-red-100 transition-colors">
                                                    <span className="material-symbols-outlined text-red-500 text-sm">close</span>
                                                </button>
                                            </div>
                                        )}

                                        {/* Send Button or Voice Button */}
                                        {messageInput.trim() ? (
                                            <button
                                                type="submit"
                                                disabled={isUploading || sendMessageMutation.isPending}
                                                className="w-11 h-11 shrink-0 rounded-xl bg-brand-green text-white flex items-center justify-center hover:bg-brand-dark transition-all shadow-lg shadow-brand-green/20 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none active:scale-95"
                                            >
                                                <span className="material-symbols-outlined text-lg">send</span>
                                            </button>
                                        ) : !isRecording ? (
                                            <button
                                                type="button"
                                                onClick={startRecording}
                                                disabled={isUploading || !!messageInput.trim()}
                                                className="w-11 h-11 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800 text-brand-green flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-slate-200 dark:border-slate-700 active:scale-95"
                                            >
                                                <span className="material-symbols-outlined text-lg">mic</span>
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={stopRecording}
                                                className="w-11 h-11 shrink-0 rounded-xl bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-all shadow-lg shadow-red-500/30 active:scale-95"
                                            >
                                                <span className="material-symbols-outlined text-lg">stop</span>
                                            </button>
                                        )}
                                    </form>
                                </div>
                            </>
                        ) : (
                            /* ── Empty State (no chat selected) ─────── */
                            <div className="flex-1 flex flex-col items-center justify-center text-center px-10 relative z-10">
                                <div className="w-24 h-24 rounded-[2rem] bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center mb-6 border border-slate-100 dark:border-slate-800 shadow-sm">
                                    <span className="material-symbols-outlined text-5xl text-slate-300 dark:text-slate-600">forum</span>
                                </div>
                                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2 tracking-tight">
                                    Vos <span className="text-brand-green">Messages</span>
                                </h3>
                                <p className="max-w-xs text-sm font-medium text-slate-400 dark:text-slate-500 leading-relaxed">
                                    Sélectionnez une conversation dans la liste pour commencer à discuter.
                                </p>
                                <div className="mt-8 flex items-center gap-2 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                                    <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-sm">info</span>
                                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                                        {chats?.length || 0} conversation{(chats?.length || 0) !== 1 ? 's' : ''} active{(chats?.length || 0) !== 1 ? 's' : ''}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </ChatLayout>
    );
};

export default Chat;
