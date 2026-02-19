import React, { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { userApi } from '../../services/api';
import { toast } from 'react-hot-toast';
import { cn } from '@/utils/cn';

const Profile: React.FC = () => {
    const { user, setUser } = useAuthStore();
    const [activeSection, setActiveSection] = useState('personal');
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        email: user?.email || '',
        phone: user?.phone || '',
        bio: user?.bio || ''
    });

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            const response = await userApi.updateProfile(formData);
            setUser(response.data.data);
            setIsEditing(false);
            toast.success('Profil mis à jour avec succès');
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour');
        } finally {
            setLoading(false);
        }
    };

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : (user?.fullName || "Utilisateur");

    const menuItems = [
        { id: 'personal', icon: 'person', label: 'Compte' },
        { id: 'security', icon: 'lock', label: 'Sécurité' },
        { id: 'documents', icon: 'description', label: 'Assurance & Docs' },
        { id: 'preferences', icon: 'tune', label: 'Réglages' },
    ];

    const activeLabel = menuItems.find(i => i.id === activeSection)?.label || 'Détails';

    return (
        <div className="min-h-screen bg-slate-50/50 relative overflow-hidden font-sans text-slate-900 pb-20">
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0 pointer-events-none zellige-pattern opacity-[0.03] h-full w-full"></div>

            <div className="relative z-10 max-w-7xl mx-auto px-6 pt-12">
                {/* Header */}
                <div className="mb-12">
                    <h1 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight mb-4">
                        Mon <span className="text-brand-green">Profil</span>
                    </h1>
                    <p className="text-slate-500 text-lg font-medium max-w-xl leading-relaxed">
                        Gérez vos informations personnelles et personnalisez votre expérience de voyage.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                    {/* Sidebar / Profile Summary */}
                    <div className="lg:col-span-4 space-y-8">
                        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-soft p-10 text-center relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-24 bg-brand-green/5 blur-[80px] rounded-full -translate-y-1/2 translate-x-1/2"></div>

                            <div className="relative z-10 flex flex-col items-center">
                                <div className="relative group/avatar mb-8">
                                    <img
                                        src={user?.avatarUrl || `https://ui-avatars.com/api/?name=${displayName}&background=16a34a&color=fff&bold=true`}
                                        alt="Avatar"
                                        className="w-40 h-40 rounded-[2.5rem] object-cover border-4 border-slate-50 shadow-xl transition-all group-hover/avatar:scale-105"
                                    />
                                    <button className="absolute bottom-2 right-2 w-10 h-10 bg-brand-green text-white rounded-xl shadow-lg flex items-center justify-center hover:scale-110 active:scale-95 transition-all opacity-0 group-hover/avatar:opacity-100">
                                        <span className="material-symbols-outlined text-base font-black">photo_camera</span>
                                    </button>
                                </div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-1 flex items-center gap-2">
                                    {displayName}
                                    {user?.isVerified && <span className="material-symbols-outlined text-brand-green text-xl fill-1">verified</span>}
                                </h2>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-8">
                                    {user?.role === 'driver' ? 'Conducteur Vérifié' : 'Passager Vérifié'}
                                </p>

                                <div className="grid grid-cols-2 gap-4 w-full">
                                    <div className="bg-slate-50 p-4 rounded-2xl">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Trajets</p>
                                        <p className="text-lg font-black text-slate-900">24</p>
                                    </div>
                                    <div className="bg-slate-50 p-4 rounded-2xl">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Note</p>
                                        <p className="text-lg font-black text-slate-900">4.9/5</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Navigation Menu */}
                        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-soft p-4 space-y-2">
                            {menuItems.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => {
                                        setActiveSection(item.id);
                                        setIsEditing(false);
                                    }}
                                    className={cn(
                                        "w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all",
                                        activeSection === item.id
                                            ? "bg-slate-900 text-white shadow-lg"
                                            : "text-slate-500 hover:bg-slate-50"
                                    )}
                                >
                                    <span className="material-symbols-outlined text-lg">{item.icon}</span>
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Content Area */}
                    <div className="lg:col-span-8">
                        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-soft p-10 min-h-[600px]">
                            <div className="flex items-center justify-between mb-12">
                                <h3 className="text-2xl font-black text-slate-900 tracking-tight capitalize">
                                    {activeLabel}
                                </h3>
                                {activeSection === 'personal' && (
                                    <button
                                        onClick={() => {
                                            if (isEditing) {
                                                setFormData({
                                                    firstName: user?.firstName || '',
                                                    lastName: user?.lastName || '',
                                                    email: user?.email || '',
                                                    phone: user?.phone || '',
                                                    bio: user?.bio || ''
                                                });
                                            }
                                            setIsEditing(!isEditing);
                                        }}
                                        className={cn(
                                            "px-6 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
                                            isEditing
                                                ? "bg-slate-100 text-slate-500 hover:bg-slate-200"
                                                : "bg-brand-green/10 text-brand-green hover:bg-brand-green hover:text-white"
                                        )}
                                    >
                                        <span className="material-symbols-outlined text-sm font-black">{isEditing ? 'close' : 'edit'}</span>
                                        {isEditing ? 'Annuler' : 'Modifier'}
                                    </button>
                                )}
                            </div>

                            {activeSection === 'personal' && (
                                <div className="space-y-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Prénom</label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    name="firstName"
                                                    value={formData.firstName}
                                                    onChange={handleInputChange}
                                                    disabled={!isEditing}
                                                    className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl text-sm font-bold focus:ring-4 focus:ring-brand-green/5 transition-all outline-none disabled:opacity-50"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Nom</label>
                                            <input
                                                type="text"
                                                name="lastName"
                                                value={formData.lastName}
                                                onChange={handleInputChange}
                                                disabled={!isEditing}
                                                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl text-sm font-bold focus:ring-4 focus:ring-brand-green/5 transition-all outline-none disabled:opacity-50"
                                            />
                                        </div>
                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Email</label>
                                            <input
                                                type="email"
                                                name="email"
                                                value={formData.email}
                                                onChange={handleInputChange}
                                                disabled={!isEditing}
                                                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl text-sm font-bold focus:ring-4 focus:ring-brand-green/5 transition-all outline-none disabled:opacity-50"
                                            />
                                        </div>
                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Téléphone</label>
                                            <input
                                                type="tel"
                                                name="phone"
                                                value={formData.phone}
                                                onChange={handleInputChange}
                                                disabled={!isEditing}
                                                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl text-sm font-bold focus:ring-4 focus:ring-brand-green/5 transition-all outline-none disabled:opacity-50"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Bio & Présentation</label>
                                        <textarea
                                            name="bio"
                                            value={formData.bio}
                                            onChange={handleInputChange}
                                            disabled={!isEditing}
                                            rows={4}
                                            className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl text-sm font-bold focus:ring-4 focus:ring-brand-green/5 transition-all outline-none disabled:opacity-50 resize-none"
                                        />
                                    </div>

                                    {isEditing && (
                                        <div className="pt-8 w-full">
                                            <button
                                                onClick={handleSave}
                                                disabled={loading}
                                                className="w-full bg-brand-green text-white font-black py-4 rounded-2xl shadow-lg shadow-brand-green/20 hover:bg-brand-dark transition-all active:scale-95 flex items-center justify-center gap-2 uppercase tracking-[0.2em] text-[10px]"
                                            >
                                                {loading ? <span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></span> : 'Sauvegarder les modifications'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {activeSection === 'security' && (
                                <div className="space-y-8 max-w-md">
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Ancien mot de passe</label>
                                        <input
                                            type="password"
                                            placeholder="••••••••••••"
                                            className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl text-sm font-bold outline-none"
                                        />
                                    </div>
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Nouveau mot de passe</label>
                                        <input
                                            type="password"
                                            placeholder="••••••••••••"
                                            className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl text-sm font-bold outline-none"
                                        />
                                    </div>
                                    <button className="bg-slate-900 text-white font-black py-4 px-10 rounded-2xl transition-all shadow-xl uppercase tracking-widest text-[9px] hover:bg-slate-800">
                                        Mettre à jour la sécurité
                                    </button>
                                </div>
                            )}

                            {activeSection === 'documents' && (
                                <div className="space-y-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="bg-slate-50 p-8 rounded-[2rem] border-2 border-dashed border-slate-200 hover:border-brand-green/30 transition-all flex flex-col items-center justify-center text-center group">
                                            <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-slate-400 group-hover:text-brand-green transition-all shadow-sm mb-4">
                                                <span className="material-symbols-outlined text-3xl">shield</span>
                                            </div>
                                            <h4 className="text-sm font-black text-slate-900 mb-2 uppercase tracking-tight">Assurance</h4>
                                            <p className="text-[10px] text-slate-400 font-bold mb-6">Attestation d'assurance en cours de validité.</p>
                                            <button className="text-[9px] font-black uppercase tracking-widest text-brand-green border-b-2 border-brand-green/20 hover:border-brand-green transition-all pb-1">Téléverser</button>
                                        </div>

                                        <div className="bg-slate-50 p-8 rounded-[2rem] border-2 border-dashed border-slate-200 hover:border-brand-green/30 transition-all flex flex-col items-center justify-center text-center group">
                                            <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-slate-400 group-hover:text-brand-green transition-all shadow-sm mb-4">
                                                <span className="material-symbols-outlined text-3xl">badge</span>
                                            </div>
                                            <h4 className="text-sm font-black text-slate-900 mb-2 uppercase tracking-tight">Carte Grise</h4>
                                            <p className="text-[10px] text-slate-400 font-bold mb-6">Document d'immatriculation du véhicule.</p>
                                            <button className="text-[9px] font-black uppercase tracking-widest text-brand-green border-b-2 border-brand-green/20 hover:border-brand-green transition-all pb-1">Téléverser</button>
                                        </div>

                                        <div className="bg-slate-50 p-8 rounded-[2rem] border-2 border-dashed border-slate-200 hover:border-brand-green/30 transition-all flex flex-col items-center justify-center text-center group">
                                            <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-slate-400 group-hover:text-brand-green transition-all shadow-sm mb-4">
                                                <span className="material-symbols-outlined text-3xl">credit_card</span>
                                            </div>
                                            <h4 className="text-sm font-black text-slate-900 mb-2 uppercase tracking-tight">Permis de Conduire</h4>
                                            <p className="text-[10px] text-slate-400 font-bold mb-6">Recto et verso lisibles.</p>
                                            <button className="text-[9px] font-black uppercase tracking-widest text-brand-green border-b-2 border-brand-green/20 hover:border-brand-green transition-all pb-1">Téléverser</button>
                                        </div>

                                        <div className="bg-slate-50 p-8 rounded-[2rem] border-2 border-dashed border-slate-200 hover:border-brand-green/30 transition-all flex flex-col items-center justify-center text-center group">
                                            <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-slate-400 group-hover:text-brand-green transition-all shadow-sm mb-4">
                                                <span className="material-symbols-outlined text-3xl">check_circle</span>
                                            </div>
                                            <h4 className="text-sm font-black text-slate-900 mb-2 uppercase tracking-tight">Contrôle Technique</h4>
                                            <p className="text-[10px] text-slate-400 font-bold mb-6">Pour les véhicules de plus de 2 ans.</p>
                                            <button className="text-[9px] font-black uppercase tracking-widest text-brand-green border-b-2 border-brand-green/20 hover:border-brand-green transition-all pb-1">Téléverser</button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeSection === 'preferences' && (
                                <div className="space-y-6">
                                    {[
                                        { title: 'Notifications Push', desc: 'Alertes en temps réel pour vos messages.', icon: 'notifications' },
                                        { title: 'Email de Campagne', desc: 'Nos offres et bons plans.', icon: 'mail' },
                                        { title: 'Partage de données', desc: "Améliorer l'expérience utilisateur.", icon: 'share' },
                                    ].map((pref, i) => (
                                        <div key={i} className="flex items-center justify-between p-6 bg-slate-50 rounded-[1.75rem] border border-transparent hover:border-brand-green/10 transition-all group">
                                            <div className="flex items-center gap-6">
                                                <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-slate-400 group-hover:text-brand-green transition-all shadow-sm">
                                                    <span className="material-symbols-outlined text-xl">{pref.icon}</span>
                                                </div>
                                                <div>
                                                    <p className="text-sm font-black text-slate-900 leading-none">{pref.title}</p>
                                                    <p className="text-[10px] text-slate-400 font-bold mt-2 uppercase tracking-tight">{pref.desc}</p>
                                                </div>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input type="checkbox" className="sr-only peer" defaultChecked={i < 2} />
                                                <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none peer-checked:after:translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-brand-green rounded-full"></div>
                                            </label>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Profile;
