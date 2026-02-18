import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';
import PassengerLayout from '../../components/layout/PassengerLayout';
import DriverLayout from '../../components/layout/DriverLayout';

interface ChatProps {
    noLayout?: boolean;
}

const ChatLayout: React.FC<{ user: any, noLayout?: boolean, children: React.ReactNode }> = ({ user, noLayout, children }) => {
    if (noLayout) return <React.Fragment>{children}</React.Fragment>;
    if (user?.role === 'driver') return <DriverLayout>{children}</DriverLayout>;
    return <React.Fragment>{children}</React.Fragment>;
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

    const isDriver = user?.role === 'driver';
    // const accentColor = isDriver ? 'brand-orange' : 'brand-green'; 
    // const accentText = isDriver ? 'text-brand-orange' : 'text-brand-green';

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
                const existing = chats.find((c: any) => c.otherUser.id === targetUserId);

                if (existing) {
                    setActiveChat(existing);
                    setIsMobileListVisible(false);
                } else {
                    try {
                        const response = await chatApi.initiate(targetUserId);
                        setActiveChat(response.data.data);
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
            return response.data.data;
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
        navigate(`${basePath}/${chat.otherUser.id}`);
    };

    return (
        <ChatLayout user={user} noLayout={noLayout}>
            <div className={`h-[calc(100vh-8rem)] max-w-7xl mx-auto p-4 flex gap-6 font-sans text-slate-800 animate-fade-in-up`}>

                {/* Conversations List Panel */}
                <div className={`w-full md:w-1/3 bg-white rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden flex flex-col ${isMobileListVisible ? 'block' : 'hidden md:flex'}`}>
                    <div className="p-6 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
                        <h2 className={`text-2xl font-extrabold tracking-tight text-slate-900`}>MESSAGERIE</h2>
                        <div className={`w-10 h-10 rounded-full bg-white flex items-center justify-center border border-slate-100 shadow-sm text-slate-400`}>
                            <span className="material-symbols-outlined">more_vert</span>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-2">
                        {chatsLoading ? (
                            <div className="flex justify-center py-10">
                                <div className="w-8 h-8 border-4 border-slate-200 border-t-brand-green rounded-full animate-spin"></div>
                            </div>
                        ) : chats?.length === 0 ? (
                            <div className="text-center py-20 text-slate-400 flex flex-col items-center">
                                <span className="material-symbols-outlined text-4xl mb-2 opacity-50">chat_bubble_outline</span>
                                <p className="text-xs font-bold uppercase tracking-widest">Aucune Conversation</p>
                            </div>
                        ) : (
                            chats?.map((chat: any) => {
                                const isActive = activeChat?.id === chat.id;
                                return (
                                    <button
                                        key={chat.id}
                                        onClick={() => handleChatSelect(chat)}
                                        className={`w-full p-4 rounded-2xl flex items-center gap-4 transition-all group ${isActive
                                            ? 'bg-slate-50 border border-slate-200 shadow-sm'
                                            : 'hover:bg-slate-50 border border-transparent hover:border-slate-100'
                                            }`}
                                    >
                                        <div className="relative">
                                            <img
                                                src={chat.otherUser.avatarUrl || `https://ui-avatars.com/api/?name=${chat.otherUser.firstName}+${chat.otherUser.lastName}&background=random`}
                                                alt={chat.otherUser.firstName}
                                                className="w-12 h-12 rounded-[1rem] object-cover ring-2 ring-white shadow-sm"
                                            />
                                            {chat.unreadCount > 0 && !isActive && (
                                                <div className={`absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-bold text-white shadow-md`}>
                                                    {chat.unreadCount}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1 text-left overflow-hidden">
                                            <div className="flex justify-between items-center mb-1">
                                                <h3 className={`font-extrabold text-sm truncate ${isActive ? 'text-slate-900' : 'text-slate-700'}`}>{chat.otherUser.fullName}</h3>
                                                <span className={`text-[10px] font-bold ${isActive ? 'text-brand-green' : 'text-slate-400'}`}>
                                                    {chat.lastMessage && format(new Date(chat.lastMessage.createdAt), 'HH:mm')}
                                                </span>
                                            </div>
                                            <p className={`text-xs truncate font-medium ${isActive ? 'text-slate-600' : 'text-slate-400'}`}>
                                                {chat.lastMessage ? (
                                                    <>
                                                        {chat.lastMessage.senderId === user?.id && <span className="opacity-70">Vous: </span>}
                                                        {chat.lastMessage.content}
                                                    </>
                                                ) : <span className="italic opacity-50">Nouvelle conversation</span>}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Chat Window Panel */}
                <div className={`flex-1 bg-white rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden flex flex-col relative ${!isMobileListVisible ? 'block' : 'hidden md:flex'}`}>
                    <div className="mapcn-pattern absolute inset-0 opacity-[0.02] pointer-events-none"></div>
                    {activeChat ? (
                        <>
                            {/* Chat Header */}
                            <div className="p-4 border-b border-slate-50 flex items-center justify-between bg-white/80 backdrop-blur-md absolute top-0 left-0 right-0 z-20 rounded-t-[2.5rem]">
                                <div className="flex items-center gap-4">
                                    <button
                                        onClick={() => setIsMobileListVisible(true)}
                                        className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600"
                                    >
                                        <span className="material-symbols-outlined">arrow_back</span>
                                    </button>
                                    <div className="relative">
                                        <img
                                            src={activeChat.otherUser.avatarUrl || `https://ui-avatars.com/api/?name=${activeChat.otherUser.firstName}+${activeChat.otherUser.lastName}&background=random`}
                                            alt={activeChat.otherUser.firstName}
                                            className="w-10 h-10 rounded-[1rem] object-cover ring-2 ring-white shadow-sm"
                                        />
                                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white shadow-sm"></div>
                                    </div>
                                    <div>
                                        <h3 className="font-extrabold text-lg text-slate-900 tracking-tight">{activeChat.otherUser.fullName}</h3>
                                        <p className="text-[9px] font-bold text-green-500 uppercase tracking-widest flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                            En ligne
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 hover:bg-brand-green/10 hover:text-brand-green text-slate-400 transition-colors">
                                        <span className="material-symbols-outlined">call</span>
                                    </button>
                                    <button className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-400 transition-colors">
                                        <span className="material-symbols-outlined">info</span>
                                    </button>
                                </div>
                            </div>

                            {/* Messages Area */}
                            <div className="flex-1 overflow-y-auto p-6 pt-24 space-y-6 bg-slate-50/30">
                                {messagesLoading ? (
                                    <div className="flex justify-center h-full items-center">
                                        <div className="w-10 h-10 border-4 border-slate-200 border-t-brand-orange rounded-full animate-spin"></div>
                                    </div>
                                ) : (
                                    messages?.map((msg: any) => {
                                        const isMe = msg.sender_id === user?.id;
                                        return (
                                            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                                <div className={`max-w-[75%] p-4 rounded-2xl relative group shadow-sm ${isMe
                                                    ? 'bg-brand-orange text-white rounded-br-none'
                                                    : 'bg-white text-slate-700 rounded-bl-none border border-slate-100'
                                                    }`}>
                                                    <p className="text-sm font-medium leading-relaxed">{msg.content}</p>
                                                    <p className={`text-[9px] font-bold uppercase tracking-widest mt-2 block text-right ${isMe ? 'text-white/70' : 'text-slate-300'}`}>
                                                        {format(new Date(msg.created_at), 'HH:mm')}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            {/* Input Area */}
                            <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-50 relative z-20 rounded-b-[2.5rem]">
                                <div className="flex items-center gap-4">
                                    <div className="flex-1 relative">
                                        <input
                                            type="text"
                                            value={messageInput}
                                            onChange={(e) => setMessageInput(e.target.value)}
                                            placeholder="Écrivez votre message..."
                                            className="w-full bg-slate-50 border border-slate-200 focus:border-brand-green/50 focus:ring-4 focus:ring-brand-green/10 rounded-2xl px-6 py-4 outline-none transition-all font-medium text-slate-900 placeholder:text-slate-400"
                                        />
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-2">
                                            <button type="button" className="text-slate-400 hover:text-slate-600 transition-colors p-2">
                                                <span className="material-symbols-outlined text-xl">sentiment_satisfied</span>
                                            </button>
                                            <button type="button" className="text-slate-400 hover:text-slate-600 transition-colors p-2">
                                                <span className="material-symbols-outlined text-xl">attach_file</span>
                                            </button>
                                        </div>
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={!messageInput.trim() || sendMessageMutation.isPending}
                                        className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 bg-brand-green text-white`}
                                    >
                                        <span className="material-symbols-outlined">send</span>
                                    </button>
                                </div>
                            </form>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-300 p-10 text-center relative z-10">
                            <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mb-6 border border-slate-100 shadow-sm">
                                <span className="material-symbols-outlined text-5xl opacity-30">forum</span>
                            </div>
                            <h3 className="text-2xl font-extrabold text-slate-900 mb-2 tracking-tight">VOS MESSAGES</h3>
                            <p className="max-w-xs mt-2 text-sm font-medium text-slate-500">Sélectionnez une conversation pour commencer à discuter.</p>
                        </div>
                    )}
                </div>
            </div>
        </ChatLayout>
    );
};

export default Chat;
