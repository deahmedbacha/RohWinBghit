import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import { userApi } from '../../services/api';
import { ProtectedImage } from '../../components/common/ProtectedFile';
import { cn } from '@/utils/cn';

// State key → multipart field expected by POST /users/upload-docs
const UPLOAD_FIELDS: Record<string, string> = {
    identityCardFrontUrl: 'identity_front',
    identityCardBackUrl: 'identity_back',
    licenseFrontUrl: 'license_front',
    licenseBackUrl: 'license_back',
};

const Verification = () => {
    const { user, setUser } = useAuthStore();
    const [currentStep, setCurrentStep] = useState(1);
    const [isUploading, setIsUploading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form state for document URLs
    const [docs, setDocs] = useState({
        identityCardFrontUrl: user?.identityCardFrontUrl || '',
        identityCardBackUrl: user?.identityCardBackUrl || '',
        licenseFrontUrl: user?.licenseFrontUrl || '',
        licenseBackUrl: user?.licenseBackUrl || '',
    });

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploadType, setUploadType] = useState<string | null>(null);
    const [version, setVersion] = useState(0);

    const steps = [
        { id: 1, title: 'Identité', icon: 'badge', description: 'Carte d\'identité' },
        { id: 2, title: 'Conduite', icon: 'directions_car', description: 'Permis de conduire' },
        { id: 3, title: 'Véhicule', icon: 'verified_user', description: 'Assurance & Grise' },
        { id: 4, title: 'Finalisation', icon: 'check_circle', description: 'Revue de sécurité' }
    ];

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, type: string) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            toast.error('Format non supporté. Utilisez JPG, PNG ou WebP.');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error('Fichier trop volumineux (max 5MB)');
            return;
        }

        const formData = new FormData();
        formData.append(UPLOAD_FIELDS[type], file);

        setIsUploading(true);
        try {
            const response = await userApi.uploadVerificationDocs(formData);
            const newDocUrls = response.data.data;
            setDocs(prev => ({ ...prev, ...newDocUrls }));
            setVersion(v => v + 1); // same address, new file
            toast.success('Document téléchargé !');
        } catch (error) {
            toast.error('Échec du téléchargement');
        } finally {
            setIsUploading(false);
        }
    };

    const triggerUpload = (type: string) => {
        setUploadType(type);
        fileInputRef.current?.click();
    };

    const handleSubmit = async () => {
        if (!docs.identityCardFrontUrl || !docs.identityCardBackUrl || !docs.licenseFrontUrl || !docs.licenseBackUrl) {
            toast.error('Veuillez compléter tous les documents');
            setCurrentStep(1);
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await userApi.submitVerification();
            setUser(response.data.data.user);
            toast.success('Dossier soumis avec succès !');
            setCurrentStep(4);
        } catch (error) {
            toast.error('Échec de la soumission');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => uploadType && handleFileUpload(e, uploadType)}
            />

            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Centre de Vérification</h1>
                    <p className="text-slate-500 font-medium">Certification de confiance pour les conducteurs RohWin.</p>
                </div>

                <div className={cn(
                    "flex items-center gap-3 px-6 py-3 rounded-2xl border",
                    user?.verificationStatus === 'verified' ? "bg-green-50 text-brand-green border-green-100" :
                        user?.verificationStatus === 'pending' ? "bg-amber-50 text-amber-600 border-amber-100" :
                            "bg-slate-50 text-slate-400 border-slate-100"
                )}>
                    <span className="material-symbols-outlined font-black">verified</span>
                    <span className="text-[10px] font-black uppercase tracking-[0.2em]">
                        Statut: {user?.verificationStatus === 'verified' ? 'Vérifié' :
                            user?.verificationStatus === 'pending' ? 'En Attente' : 'Non Certifié'}
                    </span>
                </div>
            </div>

            {/* Modern Stepper */}
            <div className="flex items-center justify-between px-4">
                {steps.map((step, index) => {
                    const isActive = currentStep === step.id;
                    const isPast = currentStep > step.id;

                    return (
                        <React.Fragment key={step.id}>
                            <div className="flex flex-col items-center gap-4 relative">
                                <button
                                    onClick={() => setCurrentStep(step.id)}
                                    className={cn(
                                        "w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 relative group",
                                        isActive ? "bg-slate-900 text-white shadow-2xl scale-110" :
                                            isPast ? "bg-brand-green text-white shadow-lg" : "bg-white text-slate-300 border border-slate-100"
                                    )}
                                >
                                    <div className={cn(
                                        "absolute inset-0 rounded-2xl blur-xl opacity-0 group-hover:opacity-30 transition-opacity",
                                        isActive ? "bg-slate-900" : "bg-brand-green"
                                    )}></div>
                                    <span className="material-symbols-outlined font-black relative z-10 transition-transform group-hover:scale-110">
                                        {isPast ? 'check' : step.icon}
                                    </span>
                                </button>
                                <div className="text-center">
                                    <p className={cn(
                                        "text-[10px] font-black uppercase tracking-widest leading-none",
                                        isActive ? "text-slate-900" : "text-slate-400"
                                    )}>{step.title}</p>
                                </div>
                            </div>
                            {index < steps.length - 1 && (
                                <div className="flex-1 h-1 mx-4 bg-slate-100 rounded-full overflow-hidden">
                                    <div className={cn(
                                        "h-full bg-brand-green transition-all duration-700 ease-out",
                                        isPast ? "w-full" : "w-0"
                                    )}></div>
                                </div>
                            )}
                        </React.Fragment>
                    );
                })}
            </div>

            {/* Content Area */}
            <div className="bg-white rounded-[3.5rem] p-10 md:p-14 border border-slate-100 shadow-soft relative overflow-hidden group">
                <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none group-hover:scale-105 transition-transform duration-1000"></div>

                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentStep}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.4 }}
                        className="relative z-10 min-h-[400px] flex flex-col"
                    >
                        {currentStep === 1 && (
                            <div className="space-y-12">
                                <div>
                                    <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-4 uppercase italic">1. Carte d'Identité <span className="text-brand-green">Nationale</span></h3>
                                    <p className="text-slate-500 font-medium">Une photo lisible du recto et du verso de votre CNI est requise pour authentifier votre profil.</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    {['identityCardFrontUrl', 'identityCardBackUrl'].map((field) => {
                                        const url = (docs as any)[field];
                                        const label = field.includes('Front') ? 'Recto (Face)' : 'Verso (Dos)';
                                        return (
                                            <div key={field} className="space-y-4">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4">{label}</label>
                                                <div
                                                    onClick={() => triggerUpload(field)}
                                                    className={cn(
                                                        "relative aspect-[16/10] rounded-[2.5rem] border-4 border-dashed transition-all cursor-pointer group/card overflow-hidden flex flex-col items-center justify-center gap-4",
                                                        url ? "border-brand-green bg-green-50/30" : "border-slate-100 bg-slate-50 hover:border-slate-300 hover:bg-slate-100"
                                                    )}
                                                >
                                                    {url ? (
                                                        <>
                                                            <ProtectedImage
                                                                path={url}
                                                                version={version}
                                                                alt={label}
                                                                className="absolute inset-0 w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-700"
                                                            />
                                                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover/card:opacity-100 transition-opacity flex items-center justify-center">
                                                                <span className="material-symbols-outlined text-white text-3xl font-black">refresh</span>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="w-16 h-16 rounded-2xl bg-white shadow-soft flex items-center justify-center text-slate-200 group-hover/card:text-brand-green transition-colors">
                                                                {isUploading && uploadType === field ? (
                                                                    <div className="w-8 h-8 border-4 border-brand-green border-t-transparent rounded-full animate-spin"></div>
                                                                ) : (
                                                                    <span className="material-symbols-outlined text-4xl font-black">add_a_photo</span>
                                                                )}
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="text-xs font-black text-slate-900 uppercase">Importer</p>
                                                                <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">PNG, JPG (5MB Max)</p>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {currentStep === 2 && (
                            <div className="space-y-12">
                                <div>
                                    <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-4 uppercase italic">2. Permis de <span className="text-brand-orange">Conduire</span></h3>
                                    <p className="text-slate-500 font-medium">Validation technique de votre aptitude à la conduite inter-wilaya.</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    {['licenseFrontUrl', 'licenseBackUrl'].map((field) => {
                                        const url = (docs as any)[field];
                                        const label = field.includes('Front') ? 'Recto (Face)' : 'Verso (Dos)';
                                        return (
                                            <div key={field} className="space-y-4">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4">{label}</label>
                                                <div
                                                    onClick={() => triggerUpload(field)}
                                                    className={cn(
                                                        "relative aspect-[16/10] rounded-[2.5rem] border-4 border-dashed transition-all cursor-pointer group/card overflow-hidden flex flex-col items-center justify-center gap-4",
                                                        url ? "border-brand-orange bg-orange-50/30" : "border-slate-100 bg-slate-50 hover:border-slate-300 hover:bg-slate-100"
                                                    )}
                                                >
                                                    {url ? (
                                                        <>
                                                            <ProtectedImage
                                                                path={url}
                                                                version={version}
                                                                alt={label}
                                                                className="absolute inset-0 w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-700"
                                                            />
                                                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover/card:opacity-100 transition-opacity flex items-center justify-center">
                                                                <span className="material-symbols-outlined text-white text-3xl font-black">refresh</span>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="w-16 h-16 rounded-2xl bg-white shadow-soft flex items-center justify-center text-slate-200 group-hover/card:text-brand-orange transition-colors">
                                                                {isUploading && uploadType === field ? (
                                                                    <div className="w-8 h-8 border-4 border-brand-orange border-t-transparent rounded-full animate-spin"></div>
                                                                ) : (
                                                                    <span className="material-symbols-outlined text-4xl font-black">document_scanner</span>
                                                                )}
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="text-xs font-black text-slate-900 uppercase">Numériser</p>
                                                                <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">Fichiers validés</p>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {currentStep === 3 && (
                            <div className="flex flex-col items-center justify-center py-12 text-center group/ins">
                                <div className="w-32 h-32 bg-slate-50 rounded-[3rem] border border-slate-100 flex items-center justify-center mb-10 shadow-soft group-hover/ins:scale-110 group-hover/ins:rotate-6 transition-all duration-700">
                                    <span className="material-symbols-outlined text-6xl text-slate-200">car_repair</span>
                                </div>
                                <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-4">PIÈCES DU VÉHICULE</h3>
                                <p className="text-slate-500 font-medium max-w-lg mx-auto leading-relaxed">
                                    Pour une sécurité optimale, les documents d'assurance et la carte grise sont gérés directement dans votre
                                    <span className="text-brand-green font-black"> Garage Virtuel</span>.
                                </p>
                            </div>
                        )}

                        {currentStep === 4 && (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="w-40 h-40 bg-green-50 rounded-full flex items-center justify-center mb-10 shadow-2xl shadow-green-100 relative">
                                    <div className="absolute inset-0 border-4 border-brand-green border-dashed rounded-full animate-[spin_10s_linear_infinite] opacity-30"></div>
                                    <span className="material-symbols-outlined text-7xl text-brand-green font-black animate-pulse">check_circle</span>
                                </div>
                                <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-4 uppercase italic">Dossier Complet</h3>
                                <p className="text-slate-500 font-medium max-w-sm mx-auto mb-12">
                                    Merci pour votre patience. Votre demande est en file d'attente prioritaire pour notre équipe de modération.
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md mx-auto">
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-soft">
                                            <span className="material-symbols-outlined text-sm font-black text-brand-green">history</span>
                                        </div>
                                        <p className="text-[10px] font-black text-slate-900 uppercase tracking-widest text-left">Traitement 24-48h</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-soft">
                                            <span className="material-symbols-outlined text-sm font-black text-brand-orange">notification_important</span>
                                        </div>
                                        <p className="text-[10px] font-black text-slate-900 uppercase tracking-widest text-left">Alerte Mobile</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Navigation Footer */}
                        <div className="mt-auto pt-16 flex items-center justify-between">
                            <button
                                disabled={currentStep === 1 || isSubmitting}
                                onClick={() => setCurrentStep(prev => prev - 1)}
                                className="px-8 py-4 bg-white text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-slate-100 hover:text-slate-900 transition-all disabled:opacity-0"
                            >
                                Revenir en arrière
                            </button>

                            <button
                                onClick={() => currentStep === 4 ? handleSubmit() : setCurrentStep(next => next + 1)}
                                disabled={isUploading || isSubmitting || user?.verificationStatus === 'verified'}
                                className="bg-slate-900 text-white px-12 py-5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-slate-200 hover:bg-brand-green hover:shadow-brand-green/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-3 disabled:opacity-30 disabled:grayscale"
                            >
                                {isSubmitting ? <div className="w-5 h-5 border-4 border-white border-t-transparent rounded-full animate-spin"></div> : (currentStep === 4 ? 'Confirmer mon identité' : 'Étape suivante')}
                                <span className="material-symbols-outlined font-black text-sm">arrow_forward</span>
                            </button>
                        </div>
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Security Footer */}
            <div className="flex items-center justify-center gap-4 py-6 border-t border-slate-50">
                <div className="flex items-center gap-2 opacity-30 grayscale saturate-0">
                    <span className="material-symbols-outlined text-sm font-black">security</span>
                    <span className="text-[9px] font-black uppercase tracking-widest">RGPD Algerian Compliant</span>
                </div>
                <div className="w-1.5 h-1.5 bg-slate-100 rounded-full"></div>
                <div className="flex items-center gap-2 opacity-30 grayscale saturate-0">
                    <span className="material-symbols-outlined text-sm font-black">encrypted</span>
                    <span className="text-[9px] font-black uppercase tracking-widest">End-to-End Encryption</span>
                </div>
            </div>
        </div>
    );
};

export default Verification;
