import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import { userApi, authApi } from '../../services/api';
import { logoutUser } from '../../services/session';
import { cn } from '@/utils/cn';
import { avatarSrc } from '../../utils/media';

const Settings = () => {
    const { user, setUser, setTokens } = useAuthStore();
    const [activeSection, setActiveSection] = useState('profile');
    const [isLoading, setIsLoading] = useState(false);
    const avatarInputRef = useRef<HTMLInputElement>(null);

    const identityLocked = Boolean(user?.identityLocked) || user?.identityStatus === 'verified' || user?.identityStatus === 'pending';
    const [profileData, setProfileData] = useState({
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        phone: user?.phone || '',
        bio: (user as any)?.bio || ''
    });

    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    const sections = [
        { id: 'profile', title: 'Profil Public', icon: 'person', description: 'Infos visibles' },
        { id: 'account', title: 'Sécurité', icon: 'lock', description: 'Accès & Pass' },
        { id: 'notifications', title: 'Alertes', icon: 'notifications', description: 'Messages & Recettes' },
        { id: 'display', title: 'Préférences', icon: 'palette', description: 'Interface' }
    ];

    const handleProfileUpdate = async () => {
        setIsLoading(true);
        try {
            const response = await userApi.updateProfile(identityLocked ? { bio: profileData.bio } : profileData);
            setUser(response.data.data.user);
            toast.success('Profil mis à jour !');
        } catch (error) {
            toast.error('Échec de la mise à jour');
        } finally {
            setIsLoading(false);
        }
    };

    const handlePasswordChange = async () => {
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            toast.error('Les mots de passe ne correspondent pas');
            return;
        }

        setIsLoading(true);
        try {
            // Every other session is closed: this one continues with new tokens
            const { data } = await userApi.changePassword({
                currentPassword: passwordData.currentPassword,
                newPassword: passwordData.newPassword
            });
            setTokens(data.data.accessToken, data.data.refreshToken);
            toast.success('Mot de passe changé !');
            setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (error) {
            toast.error('Mot de passe actuel incorrect');
        } finally {
            setIsLoading(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsLoading(true);
        try {
            await userApi.uploadAvatar(file);
            const userResponse = await authApi.me();
            setUser(userResponse.data.data.user);
            toast.success('Photo de profil mise à jour');
        } catch (error) {
            toast.error('Échec du téléchargement');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <input type="file" ref={avatarInputRef} className="hidden" accept="image/*" onChange={handleAvatarUpload} />

            {/* Header */}
            <div>
                <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Paramètres du Compte</h1>
                <p className="text-slate-500 font-medium">Personnalisez votre identité et sécurisez votre espace chauffeur.</p>
            </div>

            <div className="flex flex-col lg:flex-row gap-12">
                {/* Sidebar Navigation */}
                <aside className="w-full lg:w-80 shrink-0 space-y-6">
                    <div className="bg-white rounded-[2.5rem] p-4 border border-slate-100 shadow-soft">
                        <div className="space-y-2">
                            {sections.map((section) => {
                                const isActive = activeSection === section.id;
                                return (
                                    <button
                                        key={section.id}
                                        onClick={() => setActiveSection(section.id)}
                                        className={cn(
                                            "w-full flex items-center gap-4 p-4 rounded-2xl transition-all duration-300 group",
                                            isActive
                                                ? "bg-slate-900 text-white shadow-xl shadow-slate-200"
                                                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                                        )}
                                    >
                                        <div className={cn(
                                            "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                                            isActive ? "bg-white/10 text-brand-green" : "bg-slate-50 text-slate-400 group-hover:text-brand-green"
                                        )}>
                                            <span className="material-symbols-outlined font-black">{section.icon}</span>
                                        </div>
                                        <div className="text-left">
                                            <p className="text-xs font-black tracking-widest uppercase">{section.title}</p>
                                            <p className={cn(
                                                "text-[9px] font-bold uppercase tracking-widest",
                                                isActive ? "text-white/40" : "text-slate-300"
                                            )}>
                                                {section.description}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="bg-red-50/50 rounded-[2rem] p-4 border border-red-50">
                        <button onClick={() => logoutUser()} className="w-full flex items-center gap-4 p-4 rounded-2xl text-red-500 hover:bg-red-100 transition-all group">
                            <span className="material-symbols-outlined font-black group-hover:rotate-12 transition-transform">logout</span>
                            <span className="text-[10px] font-black uppercase tracking-widest">Déconnexion</span>
                        </button>
                    </div>
                </aside>

                {/* Main Content Area */}
                <div className="flex-1 bg-white rounded-[3rem] p-10 md:p-14 border border-slate-100 shadow-soft relative overflow-hidden group">
                    <div className="absolute inset-0 opacity-[0.02] zellige-pattern pointer-events-none group-hover:scale-105 transition-transform duration-1000"></div>

                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeSection}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.4 }}
                            className="relative z-10 h-full flex flex-col"
                        >
                            {activeSection === 'profile' && (
                                <div className="space-y-12">
                                    {/* Avatar Section */}
                                    <div className="flex flex-col sm:flex-row items-center gap-10">
                                        <div className="relative group/avatar">
                                            <div className="absolute inset-0 bg-brand-green rounded-[3rem] blur-2xl opacity-0 group-hover/avatar:opacity-20 transition-opacity"></div>
                                            <div className="relative w-40 h-40 rounded-[3rem] overflow-hidden border-4 border-white shadow-2xl">
                                                <img
                                                    src={avatarSrc(user?.avatarUrl, `${user?.firstName} ${user?.lastName}`)}
                                                    alt="Avatar"
                                                    className="w-full h-full object-cover group-hover/avatar:scale-110 transition-transform duration-700"
                                                />
                                                <button
                                                    onClick={() => avatarInputRef.current?.click()}
                                                    className="absolute inset-0 bg-slate-900/60 flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity"
                                                >
                                                    <span className="material-symbols-outlined text-white text-3xl font-black">photo_camera</span>
                                                </button>
                                            </div>
                                        </div>
                                        <div className="text-center sm:text-left space-y-3">
                                            <h4 className="text-3xl font-black text-slate-900 tracking-tight">{user?.fullName}</h4>
                                            <p className="text-slate-400 font-medium">Conducteur RohWin</p>
                                            <div className="flex flex-wrap justify-center sm:justify-start gap-4 pt-2">
                                                <div className="flex items-center gap-2 px-4 py-2 bg-green-50 rounded-xl text-brand-green border border-green-100">
                                                    <span className="material-symbols-outlined text-sm font-black">verified_user</span>
                                                    <span className="text-[10px] font-black uppercase tracking-widest">{user?.identityStatus === 'verified' ? 'Identité confirmée' : user?.identityStatus === 'pending' ? 'Vérification en attente' : 'Identité à vérifier'}</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl text-slate-500 border border-slate-100">
                                                    <span className="material-symbols-outlined text-sm font-black">grade</span>
                                                    <span className="text-[10px] font-black uppercase tracking-widest">4.9/5 Rating</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Profile Form */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Prénom</label>
                                            <input
                                                type="text"
                                                disabled={identityLocked}
                                                value={profileData.firstName}
                                                onChange={e => setProfileData(p => ({ ...p, firstName: e.target.value }))}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none text-slate-900 font-black transition-all"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Nom de famille</label>
                                            <input
                                                type="text"
                                                disabled={identityLocked}
                                                value={profileData.lastName}
                                                onChange={e => setProfileData(p => ({ ...p, lastName: e.target.value }))}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none text-slate-900 font-black transition-all"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Téléphone Mobile</label>
                                            <div className="relative">
                                                <span className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 font-black text-sm">DZ</span>
                                                <input
                                                    type="tel"
                                                    disabled
                                                    value={profileData.phone}
                                                    onChange={e => setProfileData(p => ({ ...p, phone: e.target.value }))}
                                                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-14 py-4 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none text-slate-900 font-black transition-all"
                                                />
                                            </div>
                                        </div>
                                        <div className="md:col-span-2 space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Bio & Présentation</label>
                                            <textarea
                                                value={profileData.bio}
                                                onChange={e => setProfileData(p => ({ ...p, bio: e.target.value }))}
                                                placeholder="Partagez vos règles de conduite, vos préférences musicales..."
                                                className="w-full h-40 bg-slate-50 border border-slate-100 rounded-[1.5rem] px-6 py-5 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none text-slate-900 font-medium resize-none transition-all placeholder:text-slate-300"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeSection === 'account' && (
                                <div className="space-y-12 max-w-xl">
                                    <div>
                                        <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-4">Sécurité du Compte</h3>
                                        <p className="text-slate-500 font-medium">Modifiez votre mot de passe régulièrement pour plus de sécurité.</p>
                                    </div>

                                    <div className="space-y-8">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Mot de passe actuel</label>
                                            <input
                                                type="password"
                                                value={passwordData.currentPassword}
                                                onChange={e => setPasswordData(p => ({ ...p, currentPassword: e.target.value }))}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-5 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none text-slate-900 font-black transition-all"
                                                placeholder="••••••••"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Nouveau mot de passe</label>
                                            <input
                                                type="password"
                                                value={passwordData.newPassword}
                                                onChange={e => setPasswordData(p => ({ ...p, newPassword: e.target.value }))}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-5 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none text-slate-900 font-black transition-all"
                                                placeholder="••••••••"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Confirmer nouveau mot de passe</label>
                                            <input
                                                type="password"
                                                value={passwordData.confirmPassword}
                                                onChange={e => setPasswordData(p => ({ ...p, confirmPassword: e.target.value }))}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-5 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none text-slate-900 font-black transition-all"
                                                placeholder="••••••••"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeSection === 'notifications' && (
                                <div className="space-y-10">
                                    <div>
                                        <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-4">Centrale de Notifications</h3>
                                        <p className="text-slate-500 font-medium">Gérez comment et quand vous recevez des alertes.</p>
                                    </div>

                                    <div className="grid grid-cols-1 gap-6">
                                        {[
                                            { title: 'Nouvelles Réservations', desc: 'Alertes par email et push quand un voyageur réserve.' },
                                            { title: 'Rapports Financiers', desc: 'Recevez un récapitulatif de vos gains chaque fin de semaine.' },
                                            { title: 'Messages Chat', desc: 'Notifications immédiates pour les messages des passagers.' }
                                        ].map((item, i) => (
                                            <div key={i} className="flex items-center justify-between p-8 bg-slate-50 rounded-[2rem] border border-slate-50">
                                                <div className="space-y-1">
                                                    <p className="text-sm font-black text-slate-900 uppercase tracking-tight">{item.title}</p>
                                                    <p className="text-xs text-slate-500 font-medium">{item.desc}</p>
                                                </div>
                                                <button className="w-16 h-10 bg-brand-green rounded-full relative p-1 transition-colors">
                                                    <div className="w-8 h-8 bg-white rounded-full absolute right-1"></div>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {activeSection === 'display' && (
                                <div className="space-y-10">
                                    <div>
                                        <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-4">Configuration Visuelle</h3>
                                        <p className="text-slate-500 font-medium">Personnalisez votre interface RohWin.</p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white border-4 border-brand-green/30">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-brand-green mb-4">Actif</p>
                                            <h4 className="text-xl font-black mb-2 tracking-tight">Thème Light Luxe</h4>
                                            <p className="text-sm text-white/50 leading-relaxed font-medium">L'interface premium par défaut, optimisée pour la clarté.</p>
                                        </div>
                                        <div className="p-8 bg-white rounded-[2.5rem] border-2 border-slate-50 opacity-40 grayscale pointer-events-none">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-300 mb-4">Bientôt</p>
                                            <h4 className="text-xl font-black mb-2 tracking-tight text-slate-900">Mode Sombre</h4>
                                            <p className="text-sm text-slate-400 leading-relaxed font-medium">Une version contrastée pour la conduite de nuit.</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Sticky Footer for current section actions */}
                            <div className="mt-auto pt-14 flex justify-end">
                                <button
                                    disabled={isLoading}
                                    onClick={activeSection === 'profile' ? handleProfileUpdate : handlePasswordChange}
                                    className="bg-brand-green text-white px-12 py-5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-2xl shadow-brand-green/20 hover:scale-[1.02] active:scale-[0.95] transition-all flex items-center gap-3 disabled:opacity-50"
                                >
                                    {isLoading ? (
                                        <div className="w-5 h-5 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <span className="material-symbols-outlined font-black text-sm">save</span>
                                            Enregistrer les modifications
                                        </>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
};

export default Settings;
