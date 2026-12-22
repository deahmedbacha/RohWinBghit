import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { safeReturnPath } from '../../utils/safeUrl';

interface AuthProps {
    initialView?: 'login' | 'register';
}

export default function Auth({ initialView = 'login' }: AuthProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const login = useAuthStore((state) => state.login);

    const [view, setView] = useState<'login' | 'register'>(initialView);

    useEffect(() => {
        setView(initialView);
    }, [initialView]);

    const [isLoading, setIsLoading] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

    const [phone, setPhone] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [authStep, setAuthStep] = useState<'details' | 'otp'>('details');

    const [registerData, setRegisterData] = useState({
        firstName: '',
        lastName: '',
        role: 'passenger',
    });
    const [terms, setTerms] = useState(false);

    const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const handleRegisterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setRegisterData({ ...registerData, [e.target.name]: e.target.value });
    };

    const handleRoleChange = (role: string) => {
        setRegisterData({ ...registerData, role });
    };

    const formatPhoneForApi = (p: string) => {
        const cleaned = p.replace(/\s+/g, '');
        return cleaned;
    };

    const handleSendOtp = async (e: React.FormEvent) => {
        e.preventDefault();

        const cleanPhone = formatPhoneForApi(phone);
        if (!cleanPhone || cleanPhone.length < 8) {
            showToast('Veuillez entrer un numéro de téléphone valide.', 'error');
            return;
        }

        if (view === 'register') {
            if (!registerData.firstName || !registerData.lastName) {
                showToast('Veuillez remplir tous les champs.', 'error');
                return;
            }
            if (!terms) {
                showToast('Veuillez accepter les conditions d\'utilisation.', 'error');
                return;
            }
        }

        setIsLoading(true);

        try {
            const payload: any = { phone: cleanPhone };

            if (view === 'register') {
                payload.firstName = registerData.firstName;
                payload.lastName = registerData.lastName;
                payload.role = registerData.role;
            }

            await api.post('/auth/send-otp', payload);

            showToast('Code envoyé par SMS !', 'success');
            setAuthStep('otp');

        } catch (error: any) {
            showToast(error.response?.data?.message || 'Erreur lors de l\'envoi du code', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!otpCode || otpCode.length !== 6) {
            showToast('Le code doit contenir 6 chiffres.', 'error');
            return;
        }

        setIsLoading(true);

        try {
            const cleanPhone = formatPhoneForApi(phone);
            const response = await api.post('/auth/verify-otp', {
                phone: cleanPhone,
                code: otpCode,
            });

            let responseData = response.data.data;

            // Number verified but unknown: create the account now
            if (responseData?.needsRegistration) {
                if (!registerData.firstName || !registerData.lastName || !terms) {
                    showToast('Aucun compte avec ce numéro. Veuillez vous inscrire.', 'error');
                    setView('register');
                    setAuthStep('details');
                    setOtpCode('');
                    return;
                }
                const created = await api.post('/auth/complete-registration', {
                    registrationToken: responseData.registrationToken,
                    firstName: registerData.firstName,
                    lastName: registerData.lastName,
                    role: registerData.role,
                });
                responseData = created.data.data;
            }

            const token = responseData?.accessToken;
            const user = responseData?.user;

            if (!token || !user) {
                throw new Error('Invalid response from server');
            }

            login(user, token, responseData.refreshToken);
            showToast('Connexion réussie !', 'success');

            setTimeout(() => {
                if (user.role === 'admin') {
                    navigate('/admin');
                } else if (user.role === 'driver') {
                    navigate('/driver');
                } else {
                    navigate(safeReturnPath((location.state as any)?.from, '/passenger'));
                }
            }, 1200);

        } catch (error: any) {
            showToast(error.response?.data?.message || 'Code invalide ou expiré', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    // Shared input classes
    const inputClass = "w-full px-4 py-3.5 rounded-xl text-sm font-semibold transition-all outline-none bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-brand-green/30 focus:border-brand-green";
    const labelClass = "block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 ml-1";
    const btnPrimary = "w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-sm font-bold text-white bg-brand-green hover:bg-brand-dark shadow-lg shadow-brand-green/25 hover:shadow-brand-green/40 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-brand-green/25";

    return (
        <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-50 dark:bg-slate-950">
            {/* Background effects */}
            <div className="fixed inset-0 z-0 pointer-events-none opacity-[0.03] dark:opacity-[0.02] bg-[radial-gradient(#16a34a_1px,transparent_1px)] [background-size:32px_32px]"></div>
            <div className="fixed top-0 right-0 w-[600px] h-[600px] bg-brand-green/10 dark:bg-brand-green/5 rounded-full blur-[150px] pointer-events-none -translate-y-1/2 translate-x-1/3"></div>
            <div className="fixed bottom-0 left-0 w-[500px] h-[500px] bg-emerald-400/10 dark:bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none translate-y-1/2 -translate-x-1/3"></div>

            <main className="w-full max-w-[480px] relative z-10">
                {/* Logo */}
                <Link to="/" className="flex items-center justify-center gap-2.5 mb-8 group">
                    <div className="w-10 h-10 rounded-xl bg-brand-green flex items-center justify-center text-white shadow-lg shadow-brand-green/20 group-hover:scale-105 transition-transform">
                        <span className="material-symbols-outlined text-xl">commute</span>
                    </div>
                    <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                        Roh<span className="text-brand-green">Win</span>Bghit
                    </span>
                </Link>

                {/* Main Card */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl shadow-slate-900/5 dark:shadow-black/20 overflow-hidden">
                    {/* Tabs */}
                    <div className="p-2">
                        <div className="flex bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl">
                            <button
                                onClick={() => { setView('login'); setAuthStep('details'); }}
                                className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all duration-300 ${
                                    view === 'login'
                                        ? 'bg-white dark:bg-slate-700 text-brand-green shadow-sm'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                            >
                                Connexion
                            </button>
                            <button
                                onClick={() => { setView('register'); setAuthStep('details'); }}
                                className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all duration-300 ${
                                    view === 'register'
                                        ? 'bg-white dark:bg-slate-700 text-brand-green shadow-sm'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                            >
                                Inscription
                            </button>
                        </div>
                    </div>

                    {/* Form Content */}
                    <div className="px-6 sm:px-8 pb-8 pt-4">
                        {/* Header */}
                        <div className="text-center mb-8">
                            <div className="w-14 h-14 rounded-2xl bg-brand-green/10 dark:bg-brand-green/20 flex items-center justify-center mx-auto mb-4">
                                <span className="material-symbols-outlined text-brand-green text-2xl">
                                    {authStep === 'otp' ? 'pin' : (view === 'login' ? 'waving_hand' : 'person_add')}
                                </span>
                            </div>
                            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                                {authStep === 'otp' ? 'Vérification' : (view === 'login' ? 'Bon retour !' : 'Créer un compte')}
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
                                {authStep === 'otp'
                                    ? `Code envoyé au +213 ${phone}`
                                    : (view === 'login'
                                        ? 'Connectez-vous avec votre numéro de téléphone'
                                        : 'Remplissez vos informations pour commencer'
                                    )
                                }
                            </p>
                        </div>

                        {/* ── OTP Step ── */}
                        {authStep === 'otp' ? (
                            <form onSubmit={handleVerifyOtp} className="space-y-5">
                                <div>
                                    <label className={labelClass}>Code à 6 chiffres</label>
                                    <input
                                        type="text"
                                        maxLength={6}
                                        value={otpCode}
                                        onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                                        placeholder="••••••"
                                        required
                                        autoFocus
                                        className={`${inputClass} text-center text-2xl tracking-[0.5em] font-black`}
                                    />
                                </div>
                                <button type="submit" disabled={isLoading || otpCode.length !== 6} className={btnPrimary}>
                                    {isLoading ? (
                                        <><span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" /> Vérification...</>
                                    ) : (
                                        <><span className="material-symbols-outlined text-base">check</span> Vérifier le code</>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAuthStep('details')}
                                    className="w-full text-sm text-slate-500 dark:text-slate-400 hover:text-brand-green font-semibold transition-colors py-2"
                                >
                                    ← Modifier le numéro
                                </button>
                            </form>
                        ) : (
                            <>
                                {/* ── Login Form ── */}
                                {view === 'login' && (
                                    <form onSubmit={handleSendOtp} className="space-y-5">
                                        <div>
                                            <label className={labelClass}>
                                                <span className="material-symbols-outlined text-xs align-middle mr-1">call</span>
                                                Téléphone
                                            </label>
                                            <div className="flex">
                                                <div className="flex items-center px-4 bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-200 dark:border-slate-700 rounded-l-xl text-sm font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                                    🇩🇿 +213
                                                </div>
                                                <input
                                                    type="tel"
                                                    value={phone}
                                                    onChange={(e) => setPhone(e.target.value)}
                                                    placeholder="5 55 55 55 55"
                                                    required
                                                    autoFocus
                                                    className={`${inputClass} rounded-l-none border-l-0`}
                                                />
                                            </div>
                                        </div>

                                        <button type="submit" disabled={isLoading || !phone} className={btnPrimary}>
                                            {isLoading ? (
                                                <><span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" /> Envoi...</>
                                            ) : (
                                                <><span className="material-symbols-outlined text-base">sms</span> Recevoir le code</>
                                            )}
                                        </button>
                                    </form>
                                )}

                                {/* ── Register Form ── */}
                                {view === 'register' && (
                                    <div className="space-y-5">
                                        {/* Role Selector */}
                                        <div>
                                            <label className={labelClass}>Je suis...</label>
                                            <div className="grid grid-cols-2 gap-3">
                                                {[
                                                    { id: 'passenger', icon: 'hail', label: 'Passager', color: 'brand-green' },
                                                    { id: 'driver', icon: 'directions_car', label: 'Conducteur', color: 'brand-green' },
                                                ].map(role => (
                                                    <button
                                                        key={role.id}
                                                        type="button"
                                                        onClick={() => handleRoleChange(role.id)}
                                                        className={`relative flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                                                            registerData.role === role.id
                                                                ? 'border-brand-green bg-brand-green/5 dark:bg-brand-green/10 shadow-sm'
                                                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600'
                                                        }`}
                                                    >
                                                        <span className={`material-symbols-outlined text-2xl mb-1.5 transition-colors ${
                                                            registerData.role === role.id ? 'text-brand-green' : 'text-slate-400 dark:text-slate-500'
                                                        }`}>{role.icon}</span>
                                                        <span className={`text-xs font-bold transition-colors ${
                                                            registerData.role === role.id ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'
                                                        }`}>{role.label}</span>
                                                        {registerData.role === role.id && (
                                                            <div className="absolute top-2 right-2">
                                                                <span className="material-symbols-outlined text-brand-green text-base">check_circle</span>
                                                            </div>
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <form onSubmit={handleSendOtp} className="space-y-4">
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className={labelClass}>Prénom</label>
                                                    <input
                                                        type="text"
                                                        name="firstName"
                                                        value={registerData.firstName}
                                                        onChange={handleRegisterChange}
                                                        placeholder="Amine"
                                                        required
                                                        className={inputClass}
                                                    />
                                                </div>
                                                <div>
                                                    <label className={labelClass}>Nom</label>
                                                    <input
                                                        type="text"
                                                        name="lastName"
                                                        value={registerData.lastName}
                                                        onChange={handleRegisterChange}
                                                        placeholder="Benali"
                                                        required
                                                        className={inputClass}
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className={labelClass}>
                                                    <span className="material-symbols-outlined text-xs align-middle mr-1">call</span>
                                                    Téléphone
                                                </label>
                                                <div className="flex">
                                                    <div className="flex items-center px-4 bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-200 dark:border-slate-700 rounded-l-xl text-sm font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                                        🇩🇿 +213
                                                    </div>
                                                    <input
                                                        type="tel"
                                                        value={phone}
                                                        onChange={(e) => setPhone(e.target.value)}
                                                        placeholder="5 XX XX XX XX"
                                                        required
                                                        className={`${inputClass} rounded-l-none border-l-0`}
                                                    />
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-2.5">
                                                <input
                                                    id="terms"
                                                    type="checkbox"
                                                    checked={terms}
                                                    onChange={(e) => setTerms(e.target.checked)}
                                                    className="w-4 h-4 mt-0.5 border border-slate-300 dark:border-slate-600 rounded bg-slate-50 dark:bg-slate-800 text-brand-green focus:ring-2 focus:ring-brand-green/30 cursor-pointer transition-all"
                                                />
                                                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed" htmlFor="terms">
                                                    J'accepte les <a className="text-brand-green hover:underline font-semibold">Conditions d'utilisation</a> et la <a className="text-brand-green hover:underline font-semibold">Politique de confidentialité</a>
                                                </label>
                                            </div>

                                            <button type="submit" disabled={isLoading} className={btnPrimary}>
                                                {isLoading ? (
                                                    <><span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" /> Envoi en cours...</>
                                                ) : (
                                                    <><span className="material-symbols-outlined text-base">arrow_forward</span> Recevoir le code</>
                                                )}
                                            </button>
                                        </form>
                                    </div>
                                )}

                                {/* Divider + Google */}
                                <div className="relative my-6">
                                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200 dark:border-slate-800"></div></div>
                                    <div className="relative flex justify-center text-xs">
                                        <span className="px-3 bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500 font-semibold">ou continuer avec</span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800/60 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 transition-all"
                                >
                                    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
                                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                                    </svg>
                                    Continuer avec Google
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Trust badges below card */}
                <div className="mt-6 flex items-center justify-center gap-6 text-xs text-slate-400 dark:text-slate-500 font-medium">
                    <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-sm text-brand-green">verified_user</span>
                        Profils vérifiés
                    </div>
                    <div className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700"></div>
                    <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-sm text-brand-green">shield</span>
                        Paiement sécurisé
                    </div>
                    <div className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700"></div>
                    <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-sm fill-1 text-amber-400">star</span>
                        4.9/5
                    </div>
                </div>

                {/* Footer */}
                <p className="text-center text-xs text-slate-400 dark:text-slate-600 mt-4 font-medium">
                    © 2026 RohWinBghit · Fait avec ❤️ en Algérie
                </p>
            </main>

            {/* Toast */}
            {toast && (
                <div className={`fixed bottom-8 right-8 px-5 py-3.5 rounded-xl text-sm font-bold flex items-center gap-2.5 shadow-2xl transition-all duration-300 z-50 animate-fade-in-up border ${
                    toast.type === 'success'
                        ? 'bg-white dark:bg-slate-800 text-brand-green border-brand-green/20 dark:border-brand-green/30'
                        : 'bg-white dark:bg-slate-800 text-red-500 border-red-200 dark:border-red-900/30'
                }`}>
                    <span className="material-symbols-outlined text-lg">{toast.type === 'success' ? 'check_circle' : 'error'}</span>
                    {toast.msg}
                </div>
            )}
        </div>
    );
}
