import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { chatApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useAuthStore } from '../../store/authStore';
import { cn } from '@/utils/cn';

const Inbox: React.FC = () => {
    const { user: authUser } = useAuthStore();
    const [selectedChat, setSelectedChat] = useState<any>(null);
    const [message, setMessage] = useState('');

    const { data: chats, isLoading } = useQuery({
        queryKey: ['chats'],
        queryFn: async () => {
            const response = await chatApi.getChats();
            return response.data.data;
        }
    });

    const { data: messages, refetch: refetchMessages } = useQuery({
        queryKey: ['messages', selectedChat?.id],
        queryFn: async () => {
            if (!selectedChat) return [];
            const response = await chatApi.getMessages(selectedChat.id);
            return response.data.data;
        },
        enabled: !!selectedChat,
        refetchInterval: 3000
    });

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!message.trim() || !selectedChat) return;

        try {
            await chatApi.sendMessage(selectedChat.id, message);
            setMessage('');
            refetchMessages();
        } catch (error) {
            console.error('Failed to send message:', error);
        }
    };

    if (isLoading) return (
        <div className="flex flex-col items-center justify-center p-20 gap-6 h-[calc(100vh-12rem)] animate-fade-in">
            <div className="w-16 h-16 border-4 border-brand-green/20 border-t-brand-green rounded-full animate-spin"></div>
            <p className="text-brand-green font-black uppercase tracking-[0.2em] text-[10px] animate-pulse">Chargement des conversations...</p>
        </div>
    );

    return (
        <div className="flex h-[calc(100vh-12rem)] bg-white rounded-[2.5rem] border border-slate-100 shadow-soft overflow-hidden font-sans relative">
            {/* Sidebar: Conversations List */}
            <div className="w-full md:w-96 border-r border-slate-50 flex flex-col bg-white overflow-hidden relative z-10">
                <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">Messages</h2>
                    <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                        <span className="material-symbols-outlined text-xl">edit_square</span>
                    </div>
                </div>

                {/* Search in Sidebar */}
                <div className="p-4 border-b border-slate-50">
                    <div className="relative">
                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg">search</span>
                        <input
                            type="text"
                            placeholder="Rechercher..."
                            className="w-full pl-11 pr-4 py-3 bg-slate-50 border-none rounded-2xl text-xs font-medium focus:ring-2 focus:ring-brand-green/10 transition-all"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                    {chats?.length > 0 ? (
                        chats?.map((chat: any) => (
                            <button
                                key={chat.id}
                                onClick={() => setSelectedChat(chat)}
                                className={cn(
                                    "w-full p-4 rounded-[2rem] flex items-center gap-4 transition-all group",
                                    selectedChat?.id === chat.id
                                        ? "bg-slate-900 text-white shadow-xl shadow-slate-200"
                                        : "hover:bg-slate-50 text-slate-600"
                                )}
                            >
                                <div className="relative">
                                    <img
                                        src={chat.participant?.avatar_url || `https://ui-avatars.com/api/?name=${chat.participant?.first_name}+${chat.participant?.last_name}&background=random&bold=true`}
                                        className="w-14 h-14 rounded-2xl object-cover"
                                        alt="User"
                                    />
                                    <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-brand-green border-2 border-white rounded-full"></span>
                                </div>
                                <div className="flex-1 text-left overflow-hidden">
                                    <div className="flex justify-between items-center mb-1">
                                        <p className={cn(
                                            "font-black text-sm truncate tracking-tight",
                                            selectedChat?.id === chat.id ? "text-white" : "text-slate-900"
                                        )}>
                                            {chat.participant?.first_name} {chat.participant?.last_name}
                                        </p>
                                        <span className={cn(
                                            "text-[9px] font-black uppercase tracking-tighter",
                                            selectedChat?.id === chat.id ? "text-white/50" : "text-slate-400"
                                        )}>12:45</span>
                                    </div>
                                    <p className={cn(
                                        "text-[10px] truncate font-bold uppercase tracking-widest",
                                        selectedChat?.id === chat.id ? "text-white/40" : "text-slate-400"
                                    )}>
                                        Tap pour discuter...
                                    </p>
                                </div>
                            </button>
                        ))
                    ) : (
                        <div className="flex flex-col items-center justify-center h-40 opacity-40 gap-4 text-center p-8">
                            <div className="w-16 h-16 rounded-[2rem] bg-slate-50 flex items-center justify-center mb-2 border border-slate-100">
                                <span className="material-symbols-outlined text-3xl">chat_bubble</span>
                            </div>
                            <p className="text-[10px] font-black uppercase tracking-widest leading-relaxed">Aucune discussion<br />Active pour le moment</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Main: Chat View */}
            <div className="flex-1 hidden md:flex flex-col bg-white relative overflow-hidden">
                <div className="absolute inset-0 z-0 zellige-pattern opacity-[0.02] pointer-events-none"></div>

                {selectedChat ? (
                    <div className="relative z-10 flex flex-col h-full">
                        {/* Chat Header */}
                        <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-white/80 backdrop-blur-md">
                            <div className="flex items-center gap-4">
                                <div className="relative">
                                    <img
                                        src={selectedChat.participant?.avatar_url || `https://ui-avatars.com/api/?name=${selectedChat.participant?.first_name}&background=random&bold=true`}
                                        className="w-12 h-12 rounded-2xl object-cover shadow-sm"
                                        alt="User"
                                    />
                                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-brand-green border-2 border-white rounded-full animate-pulse"></span>
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-slate-900 tracking-tight">
                                        {selectedChat.participant?.first_name} {selectedChat.participant?.last_name}
                                    </h3>
                                    <p className="text-[10px] text-brand-green font-black uppercase tracking-widest mt-0.5">En ligne</p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button className="w-10 h-10 flex items-center justify-center hover:bg-slate-50 rounded-xl transition-all text-slate-400 hover:text-brand-green border border-transparent hover:border-slate-100">
                                    <span className="material-symbols-outlined text-xl">call</span>
                                </button>
                                <button className="w-10 h-10 flex items-center justify-center hover:bg-slate-50 rounded-xl transition-all text-slate-400 hover:text-slate-900 border border-transparent hover:border-slate-100">
                                    <span className="material-symbols-outlined text-xl">info</span>
                                </button>
                                <button className="w-10 h-10 flex items-center justify-center hover:bg-slate-50 rounded-xl transition-all text-slate-400 hover:text-red-500 border border-transparent hover:border-slate-100">
                                    <span className="material-symbols-outlined text-xl">delete</span>
                                </button>
                            </div>
                        </div>

                        {/* Messages Area */}
                        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar bg-slate-50/20">
                            {messages?.map((msg: any) => {
                                const isMe = msg.sender_id === authUser?.id;
                                return (
                                    <div key={msg.id} className={cn(
                                        "flex",
                                        isMe ? "justify-end" : "justify-start"
                                    )}>
                                        <div className={cn(
                                            "max-w-[75%] px-6 py-4 rounded-[1.75rem] shadow-soft relative",
                                            isMe
                                                ? "bg-slate-900 text-white rounded-tr-none"
                                                : "bg-white text-slate-800 border border-slate-50 rounded-tl-none"
                                        )}>
                                            <p className="text-sm font-medium leading-relaxed">{msg.content}</p>
                                            <div className={cn(
                                                "flex items-center gap-1.5 mt-2",
                                                isMe ? "justify-end" : "justify-start"
                                            )}>
                                                <p className={cn(
                                                    "text-[8px] font-black uppercase tracking-widest",
                                                    isMe ? "text-white/40" : "text-slate-400"
                                                )}>
                                                    {format(new Date(msg.created_at || Date.now()), 'HH:mm')}
                                                </p>
                                                {isMe && <span className="material-symbols-outlined text-[10px] text-brand-green">done_all</span>}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {!messages?.length && (
                                <div className="flex flex-col items-center justify-center h-full opacity-30 gap-4">
                                    <div className="w-20 h-20 rounded-[2.5rem] bg-white flex items-center justify-center border border-slate-100 shadow-sm">
                                        <span className="material-symbols-outlined text-4xl text-slate-300">chat_bubble</span>
                                    </div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Dites Bonjour ! 👋</p>
                                </div>
                            )}
                        </div>

                        {/* Input Area */}
                        <div className="p-6 bg-white border-t border-slate-50">
                            <form onSubmit={handleSendMessage} className="flex gap-4 items-center max-w-4xl mx-auto">
                                <div className="relative flex-1 group">
                                    <button type="button" className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-green transition-colors">
                                        <span className="material-symbols-outlined text-xl">add_circle</span>
                                    </button>
                                    <input
                                        type="text"
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        placeholder="Écrire un message..."
                                        className="w-full pl-14 pr-14 py-4 bg-slate-50/50 border-none rounded-[1.75rem] outline-none transition-all font-medium text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-4 focus:ring-brand-green/5"
                                    />
                                    <button type="button" className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-green transition-all">
                                        <span className="material-symbols-outlined text-xl">sentiment_satisfied</span>
                                    </button>
                                </div>
                                <button
                                    type="submit"
                                    disabled={!message.trim()}
                                    className="w-14 h-14 bg-brand-green text-white rounded-2xl flex items-center justify-center shadow-lg shadow-brand-green/20 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
                                >
                                    <span className="material-symbols-outlined font-black">send</span>
                                </button>
                            </form>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-20 text-center relative h-full">
                        <div className="w-40 h-40 bg-slate-50 rounded-[4rem] flex items-center justify-center mb-12 border border-slate-100 shadow-sm relative z-10">
                            <span className="material-symbols-outlined text-7xl text-slate-200">forum</span>
                        </div>
                        <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-4 z-10">Sélectionnez une discussion</h3>
                        <p className="max-w-xs mx-auto text-slate-500 font-medium z-10 leading-relaxed text-sm">Échangez avec vos covoitureurs en toute sécurité sur notre plateforme.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Inbox;
