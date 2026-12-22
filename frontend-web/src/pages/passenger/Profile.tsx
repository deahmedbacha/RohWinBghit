import React, { useState, useRef } from 'react';
import { useAuthStore } from '../../store/authStore';
import { userApi } from '../../services/api';
import { toast } from 'react-hot-toast';
import { cn } from '@/utils/cn';
import { avatarSrc } from '../../utils/media';
import { DocumentPreviewModal } from '../../components/common/ProtectedFile';

const Profile: React.FC = () => {
    const { user, setUser } = useAuthStore();
    const [activeSection, setActiveSection] = useState('personal');
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);
    const [previewPath, setPreviewPath] = useState<string | null>(null);

    const identityDocRef = useRef<HTMLInputElement>(null);
    const medicalCertRef = useRef<HTMLInputElement>(null);
    const portraitPhotoRef = useRef<HTMLInputElement>(null);
    const avatarRef = useRef<HTMLInputElement>(null);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    const identityLocked = Boolean(user?.identityLocked) || user?.identityStatus === 'verified' || user?.identityStatus === 'pending';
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
            const response = await userApi.updateProfile(identityLocked ? { bio: formData.bio } : formData);
            setUser(response.data.data.user);
            setIsEditing(false);
            toast.success('Profil mis à jour avec succès');
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour');
        } finally {
            setLoading(false);
        }
    };

    const handleDocUpload = async (fieldName: string, file: File) => {
        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'application/pdf'];
        if (!allowedTypes.includes(file.type)) {
            toast.error('Format non supporté. Veuillez utiliser PNG, JPG ou PDF.');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            toast.error('Fichier trop volumineux. Maximum 10 Mo.');
            return;
        }

        setUploadingDoc(fieldName);
        try {
            const formData = new FormData();
            formData.append(fieldName, file);
            const response = await userApi.uploadPassengerDocs(formData);
            if (response.data.data?.user) {
                setUser(response.data.data.user);
            }
            toast.success('Document soumis pour vérification !');
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Erreur lors du téléversement.');
        } finally {
            setUploadingDoc(null);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg'];
        if (!allowedTypes.includes(file.type)) {
            toast.error('Format non supporté. Veuillez utiliser PNG ou JPG.');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Fichier trop volumineux. Maximum 5 Mo.');
            return;
        }

        setUploadingAvatar(true);
        try {
            const response = await userApi.uploadAvatar(file);
            if (response.data.data?.user) {
                setUser(response.data.data.user);
            }
            toast.success('Photo de profil mise à jour !');
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour.');
        } finally {
            setUploadingAvatar(false);
            if (avatarRef.current) avatarRef.current.value = '';
        }
    };

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : (user?.fullName || "Utilisateur");

    const menuItems = [
        { id: 'personal', icon: 'person', label: 'Compte' },
        { id: 'security', icon: 'lock', label: 'Sécurité' },
        { id: 'documents', icon: 'description', label: 'Mes Documents' },
        { id: 'preferences', icon: 'tune', label: 'Réglages' },
    ];

    const activeLabel = menuItems.find(i => i.id === activeSection)?.label || 'Détails';

    return (
        <div className="max-w-5xl mx-auto px-4 py-10 pb-24">
            {previewPath && <DocumentPreviewModal path={previewPath} onClose={() => setPreviewPath(null)} />}

            {/* ── Header ── */}
            <div className="mb-8">
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight italic">
                    Mon <span className="text-brand-green">Profil</span>
                </h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-2 font-medium">
                    Gérez vos informations personnelles et personnalisez votre expérience.
                </p>
            </div>

            {/* ── Profile Hero Banner ── */}
            <div className="relative mb-8 rounded-3xl overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 border border-slate-200 dark:border-slate-800">
                {/* Dot grid pattern */}
                <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#4ade80_1px,transparent_1px)] [background-size:20px_20px]" />
                <div className="absolute top-0 right-0 w-64 h-64 bg-brand-green/20 rounded-full blur-3xl pointer-events-none" />

                <div className="relative flex flex-col sm:flex-row items-center gap-6 p-8">
                    {/* Avatar */}
                    <div className="relative group/avatar shrink-0">
                        <img
                            src={avatarSrc(user?.avatarUrl, displayName)}
                            alt="Avatar"
                            className="w-24 h-24 rounded-2xl object-cover ring-4 ring-white/10 shadow-2xl transition-transform group-hover/avatar:scale-105"
                        />
                        <button
                            onClick={() => avatarRef.current?.click()}
                            disabled={uploadingAvatar}
                            className="absolute -bottom-1 -right-1 w-8 h-8 bg-brand-green text-white rounded-lg shadow-lg flex items-center justify-center hover:scale-110 active:scale-95 transition-all opacity-0 group-hover/avatar:opacity-100 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {uploadingAvatar ? (
                                <span className="w-3.5 h-3.5 border-2 border-white/50 border-t-white rounded-full animate-spin"></span>
                            ) : (
                                <span className="material-symbols-outlined text-sm">photo_camera</span>
                            )}
                        </button>
                        <input
                            type="file"
                            ref={avatarRef}
                            accept="image/png,image/jpeg,image/jpg"
                            className="hidden"
                            onChange={handleAvatarUpload}
                        />
                    </div>

                    {/* Info */}
                    <div className="flex-1 text-center sm:text-left">
                        <div className="flex items-center gap-2 justify-center sm:justify-start mb-1">
                            <h2 className="text-xl font-black text-white tracking-tight">{displayName}</h2>
                            {user?.identityStatus === 'pending' && <span className="text-sm">Vérification en attente</span>}
                            {user?.identityStatus === 'verified' && <span className="material-symbols-outlined text-brand-green text-lg fill-1">verified</span>}
                        </div>
                        <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-4">
                            {user?.role === 'driver' ? 'Conducteur Vérifié' : 'Passager Vérifié'}
                        </p>
                        <div className="flex items-center gap-3 justify-center sm:justify-start">
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/10">
                                <span className="material-symbols-outlined text-brand-green text-sm">route</span>
                                <span className="text-xs font-bold text-white">24 <span className="text-slate-400 font-medium">trajets</span></span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/10">
                                <span className="material-symbols-outlined text-amber-400 text-sm fill-1">star</span>
                                <span className="text-xs font-bold text-white">4.9<span className="text-slate-400 font-medium">/5</span></span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-green/20 border border-brand-green/30">
                                <span className="material-symbols-outlined text-brand-green text-sm">shield</span>
                                <span className="text-xs font-bold text-brand-green">Vérifié</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* ── Sidebar Nav ── */}
                <div className="lg:col-span-3">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-2 space-y-1 lg:sticky lg:top-24">
                        {menuItems.map((item) => (
                            <button
                                key={item.id}
                                onClick={() => {
                                    setActiveSection(item.id);
                                    setIsEditing(false);
                                }}
                                className={cn(
                                    "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all",
                                    activeSection === item.id
                                        ? "bg-brand-green text-white shadow-md shadow-brand-green/20"
                                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
                                )}
                            >
                                <span className="material-symbols-outlined text-lg">{item.icon}</span>
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* ── Content Area ── */}
                <div className="lg:col-span-9">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 min-h-[480px]">
                        {/* Section Header */}
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-brand-green/10 dark:bg-brand-green/20 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-brand-green text-lg">
                                        {menuItems.find(i => i.id === activeSection)?.icon}
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">{activeLabel}</h3>
                                    <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                                        {activeSection === 'personal' && 'Informations de base de votre compte'}
                                        {activeSection === 'security' && 'Sécurisez votre compte'}
                                        {activeSection === 'documents' && 'Documents de vérification'}
                                        {activeSection === 'preferences' && 'Paramètres et notifications'}
                                    </p>
                                </div>
                            </div>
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
                                        "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
                                        isEditing
                                            ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                                            : "bg-brand-green/10 text-brand-green hover:bg-brand-green hover:text-white"
                                    )}
                                >
                                    <span className="material-symbols-outlined text-sm">{isEditing ? 'close' : 'edit'}</span>
                                    {isEditing ? 'Annuler' : 'Modifier'}
                                </button>
                            )}
                        </div>

                        {/* ── Personal Section ── */}
                        {activeSection === 'personal' && (
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {[
                                        { label: 'Prénom', name: 'firstName', type: 'text', icon: 'badge' },
                                        { label: 'Nom', name: 'lastName', type: 'text', icon: 'badge' },
                                        { label: 'Email', name: 'email', type: 'email', icon: 'mail' },
                                        { label: 'Téléphone', name: 'phone', type: 'tel', icon: 'call' },
                                    ].map(field => (
                                        <div key={field.name} className="space-y-2">
                                            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 ml-1">
                                                <span className="material-symbols-outlined text-xs text-slate-400 dark:text-slate-500">{field.icon}</span>
                                                {field.label}
                                            </label>
                                            <input
                                                type={field.type}
                                                name={field.name}
                                                value={formData[field.name as keyof typeof formData]}
                                                onChange={handleInputChange}
                                                disabled={!isEditing || field.name === 'phone' || (identityLocked && ['firstName', 'lastName'].includes(field.name))}
                                                className={cn(
                                                    "w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all outline-none",
                                                    "bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white",
                                                    "border border-slate-200 dark:border-slate-700",
                                                    isEditing
                                                        ? "focus:ring-2 focus:ring-brand-green/30 focus:border-brand-green"
                                                        : "opacity-75 cursor-default"
                                                )}
                                            />
                                        </div>
                                    ))}
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 ml-1">
                                        <span className="material-symbols-outlined text-xs text-slate-400 dark:text-slate-500">edit_note</span>
                                        Bio & Présentation
                                    </label>
                                    <textarea
                                        name="bio"
                                        value={formData.bio}
                                        onChange={handleInputChange}
                                        disabled={!isEditing}
                                        rows={3}
                                        placeholder={isEditing ? "Parlez un peu de vous..." : ""}
                                        className={cn(
                                            "w-full px-4 py-3 rounded-xl text-sm font-semibold transition-all outline-none resize-none",
                                            "bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white",
                                            "border border-slate-200 dark:border-slate-700",
                                            isEditing
                                                ? "focus:ring-2 focus:ring-brand-green/30 focus:border-brand-green"
                                                : "opacity-75 cursor-default"
                                        )}
                                    />
                                </div>

                                {isEditing && (
                                    <div className="pt-4">
                                        <button
                                            onClick={handleSave}
                                            disabled={loading}
                                            className="w-full bg-brand-green text-white font-bold py-3.5 rounded-xl shadow-lg shadow-brand-green/20 hover:bg-brand-dark transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm"
                                        >
                                            {loading ? <span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></span> : (
                                                <>
                                                    <span className="material-symbols-outlined text-base">check</span>
                                                    Sauvegarder les modifications
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ── Security Section ── */}
                        {activeSection === 'security' && (
                            <div className="space-y-6 max-w-lg">
                                {[
                                    { label: 'Ancien mot de passe', icon: 'lock' },
                                    { label: 'Nouveau mot de passe', icon: 'lock_reset' },
                                ].map((field, i) => (
                                    <div key={i} className="space-y-2">
                                        <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 ml-1">
                                            <span className="material-symbols-outlined text-xs text-slate-400 dark:text-slate-500">{field.icon}</span>
                                            {field.label}
                                        </label>
                                        <input
                                            type="password"
                                            placeholder="••••••••••••"
                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-green/30 focus:border-brand-green transition-all"
                                        />
                                    </div>
                                ))}
                                <button className="bg-brand-green text-white font-bold py-3.5 px-8 rounded-xl transition-all shadow-lg shadow-brand-green/20 hover:bg-brand-dark active:scale-[0.98] flex items-center gap-2 text-sm">
                                    <span className="material-symbols-outlined text-base">shield</span>
                                    Mettre à jour la sécurité
                                </button>
                            </div>
                        )}

                        {/* ── Documents Section ── */}
                        {activeSection === 'documents' && (
                            <div className="space-y-6">
                                <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30">
                                    <span className="material-symbols-outlined text-blue-500 text-lg mt-0.5 shrink-0">info</span>
                                    <div>
                                        <p className="text-xs font-bold text-blue-700 dark:text-blue-300 mb-0.5">Vérification de Compte</p>
                                        <p className="text-xs text-blue-600/80 dark:text-blue-400/80 font-medium leading-relaxed">
                                            Soumettez vos documents pour vérification. Formats : <strong>PNG, JPG, PDF</strong> — 10 Mo max.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {[
                                        {
                                            fieldName: 'identity_doc',
                                            ref: identityDocRef,
                                            icon: 'badge',
                                            title: "Carte d'Identité",
                                            desc: 'CNI recto-verso lisible',
                                            urlKey: 'identityDocUrl' as keyof typeof user,
                                        },
                                        {
                                            fieldName: 'medical_cert',
                                            ref: medicalCertRef,
                                            icon: 'favorite',
                                            title: 'Certificat Médical',
                                            desc: 'Attestation ou groupe sanguin',
                                            urlKey: 'medicalCertUrl' as keyof typeof user,
                                        },
                                        {
                                            fieldName: 'portrait_photo',
                                            ref: portraitPhotoRef,
                                            icon: 'photo_camera',
                                            title: 'Photo Portrait',
                                            desc: 'Photo récente, fond neutre',
                                            urlKey: 'portraitPhotoUrl' as keyof typeof user,
                                        },
                                    ].map(({ fieldName, ref, icon, title, desc, urlKey }) => {
                                        const isUploading = uploadingDoc === fieldName;
                                        const docUrl = user?.[urlKey] as string | undefined;
                                        const verificationStatus = user?.identityStatus;

                                        let statusColor = 'border-slate-200 dark:border-slate-700';
                                        let statusBadge = null;

                                        if (docUrl) {
                                            if (verificationStatus === 'verified') {
                                                statusColor = 'border-emerald-200 dark:border-emerald-900/50';
                                                statusBadge = (
                                                    <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold py-0.5 px-2 rounded-full">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                        Vérifié
                                                    </span>
                                                );
                                            } else {
                                                statusColor = 'border-amber-200 dark:border-amber-900/50';
                                                statusBadge = (
                                                    <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 text-[10px] font-bold py-0.5 px-2 rounded-full">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                                        En attente
                                                    </span>
                                                );
                                            }
                                        }

                                        return (
                                            <div
                                                key={fieldName}
                                                className={cn(
                                                    "bg-slate-50 dark:bg-slate-800/40 p-5 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center text-center group hover:border-brand-green/40",
                                                    statusColor
                                                )}
                                            >
                                                <input
                                                    ref={ref}
                                                    type="file"
                                                    accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                                                    className="hidden"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) handleDocUpload(fieldName, file);
                                                        e.target.value = '';
                                                    }}
                                                />

                                                <div className={cn(
                                                    "w-12 h-12 rounded-xl flex items-center justify-center mb-3 transition-all shadow-sm",
                                                    "bg-white dark:bg-slate-900",
                                                    docUrl ? 'text-brand-green' : 'text-slate-400 dark:text-slate-500 group-hover:text-brand-green'
                                                )}>
                                                    {isUploading
                                                        ? <span className="w-5 h-5 border-2 border-brand-green border-t-transparent rounded-full animate-spin"></span>
                                                        : <span className="material-symbols-outlined text-xl">{icon}</span>
                                                    }
                                                </div>

                                                <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-0.5 leading-tight">{title}</h4>
                                                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mb-3">{desc}</p>

                                                {statusBadge && <div className="mb-3">{statusBadge}</div>}

                                                {docUrl && (
                                                    <button
                                                        onClick={() => setPreviewPath(docUrl)}
                                                        className="mb-2 text-xs font-bold text-brand-green hover:underline"
                                                    >
                                                        Voir
                                                    </button>
                                                )}

                                                <button
                                                    onClick={() => ref.current?.click()}
                                                    disabled={isUploading}
                                                    className={cn(
                                                        "w-full py-2 rounded-lg text-xs font-bold transition-all",
                                                        docUrl
                                                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                                            : 'bg-brand-green/10 text-brand-green hover:bg-brand-green hover:text-white',
                                                        "disabled:opacity-50"
                                                    )}
                                                >
                                                    {isUploading ? 'Envoi...' : docUrl ? 'Remplacer' : 'Téléverser'}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* ── Preferences Section ── */}
                        {activeSection === 'preferences' && (
                            <div className="space-y-4">
                                {[
                                    { title: 'Notifications Push', desc: 'Alertes en temps réel pour vos messages et réservations.', icon: 'notifications' },
                                    { title: 'Email de Campagne', desc: 'Recevez nos offres et bons plans.', icon: 'mail' },
                                    { title: 'Partage de données', desc: "Aidez-nous à améliorer l'expérience utilisateur.", icon: 'share' },
                                ].map((pref, i) => (
                                    <div key={i} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-brand-green/20 transition-all group">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl flex items-center justify-center text-slate-400 dark:text-slate-500 group-hover:text-brand-green transition-colors shadow-sm">
                                                <span className="material-symbols-outlined text-lg">{pref.icon}</span>
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white leading-none">{pref.title}</p>
                                                <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-1">{pref.desc}</p>
                                            </div>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                            <input type="checkbox" className="sr-only peer" defaultChecked={i < 2} />
                                            <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-checked:bg-brand-green rounded-full peer-focus:outline-none after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:shadow-sm after:transition-all peer-checked:after:translate-x-5"></div>
                                        </label>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Profile;
