import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface AuthProps {
    initialView?: 'login' | 'register';
}

export default function Auth({ initialView = 'login' }: AuthProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const login = useAuthStore((state) => state.login);

    // State for toggling between views
    const [view, setView] = useState<'login' | 'register'>(initialView);

    // Update view when prop changes (e.g. navigation)
    useEffect(() => {
        setView(initialView);
    }, [initialView]);

    const [isLoading, setIsLoading] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

    // Login Form Data
    const [loginData, setLoginData] = useState({
        email: '',
        password: '',
    });

    // Register Form Data
    const [registerData, setRegisterData] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        role: 'passenger',
    });
    const [terms, setTerms] = useState(false);

    const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const handleLoginChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setLoginData({ ...loginData, [e.target.name]: e.target.value });
    };

    const handleRegisterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setRegisterData({ ...registerData, [e.target.name]: e.target.value });
    };

    const handleRoleChange = (role: string) => {
        setRegisterData({ ...registerData, role });
    };

    const handleLoginSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!loginData.email || !loginData.password) {
            showToast('Veuillez remplir tous les champs.', 'error');
            return;
        }

        setIsLoading(true);

        try {
            const response = await api.post('/auth/login', {
                email: loginData.email,
                password: loginData.password,
            });

            const responseData = response.data.data;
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
                    // Check for redirect location
                    const from = (location.state as any)?.from || '/passenger';
                    navigate(from);
                }
            }, 1200);
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Identifiants invalides', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const handleRegisterSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!registerData.firstName || !registerData.lastName || !registerData.email || !registerData.phone || !registerData.password || !registerData.confirmPassword) {
            showToast('Veuillez remplir tous les champs.', 'error');
            return;
        }
        if (registerData.password !== registerData.confirmPassword) {
            showToast('Les mots de passe ne correspondent pas.', 'error');
            return;
        }
        if (!terms) {
            showToast('Veuillez accepter les conditions d\'utilisation.', 'error');
            return;
        }

        setIsLoading(true);

        try {
            const userData = {
                firstName: registerData.firstName,
                lastName: registerData.lastName,
                email: registerData.email,
                phone: registerData.phone,
                password: registerData.password,
                role: registerData.role,
            };

            await api.post('/auth/register', userData);

            showToast('Compte créé avec succès ! Connectez-vous.', 'success');

            // Clear passwords
            setRegisterData(prev => ({ ...prev, password: '', confirmPassword: '' }));
            // Switch to login view
            setTimeout(() => {
                setView('login');
            }, 1500);

        } catch (error: any) {
            showToast(error.response?.data?.message || 'Une erreur est survenue.', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-50">
            <div className="fixed inset-0 z-0 pointer-events-none zellige-pattern opacity-60"></div>
            <div className="fixed -top-40 -right-40 w-96 h-96 bg-brand-green/20 rounded-full blur-3xl pointer-events-none"></div>
            <div className="fixed -bottom-40 -left-40 w-96 h-96 bg-brand-orange/10 rounded-full blur-3xl pointer-events-none"></div>

            <main className="w-full max-w-[1100px] h-[85vh] lg:h-[700px] bg-white rounded-[2rem] shadow-2xl flex flex-col lg:flex-row overflow-hidden relative z-10 border border-white/40">

                {/* Promotional Side (Left) */}
                <div className="lg:w-5/12 bg-gradient-to-br from-brand-green to-brand-dark p-8 lg:p-12 text-white flex flex-col justify-between relative overflow-hidden hidden lg:flex">
                    <div className="absolute inset-0 z-0 zellige-pattern opacity-30"></div>
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-2xl transform translate-x-1/3 -translate-y-1/3"></div>

                    <div className="relative z-10">
                        <Link to="/" className="flex items-center gap-3 mb-8 no-underline text-white">
                            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white border border-white/20 shadow-lg">
                                <span className="material-symbols-outlined text-2xl">commute</span>
                            </div>
                            <span className="text-2xl font-extrabold tracking-tight">Roh<span className="text-brand-orange">Win</span>Bghit</span>
                        </Link>

                        <h1 className="text-3xl lg:text-4xl font-extrabold leading-tight mb-6">
                            {view === 'login' ? "Bon retour parmi nous !" : "Rejoignez la communauté."}
                        </h1>

                        <p className="text-brand-light/90 text-lg mb-8">
                            {view === 'login'
                                ? "Connectez-vous pour accéder à vos trajets et réservations."
                                : "Voyagez moins cher, en toute confiance et convivialité partout en Algérie."}
                        </p>

                        <ul className="space-y-5">
                            <li className="flex items-start gap-4">
                                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <span className="material-symbols-outlined text-lg">verified_user</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-white text-sm">Profils Vérifiés</h4>
                                    <p className="text-brand-light/70 text-xs mt-1">Identité vérifiée pour tous les conducteurs</p>
                                </div>
                            </li>
                            <li className="flex items-start gap-4">
                                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <span className="material-symbols-outlined text-lg">savings</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-white text-sm">Meilleurs Prix</h4>
                                    <p className="text-brand-light/70 text-xs mt-1">Voyagez pour une fraction du coût</p>
                                </div>
                            </li>
                        </ul>
                    </div>

                    <div className="relative z-10 mt-auto pt-8">
                        <div className="flex items-center gap-3 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/10">
                            <div className="flex -space-x-3">
                                <img alt="User" className="w-10 h-10 rounded-full border-2 border-brand-green object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDKmIP-WYS9F5zCIgP1_vDrQiDP1lWxj01ohOUlG0gY2VehhdxrHZIQvNsSY67qqOAoW9lVNdMpfnl1TlfdxBMvw-0TBhvRxcyj1bV5GZRQFQDizempxYJLW6NU32kxHKcVwkvXyTMQBmJ9vepkbJOyPvlo-S6cCcNbLqsvKq2AXO0FaMVh_t-k_APexhaqwr4I9PobN1ZdU5aP1ro5Sl1x-Uw_fPEl_xXwYlKpxlyEI0yWpiESqcwhJFtQUqpim4pkpGFM3j11oJA" />
                                <img alt="User" className="w-10 h-10 rounded-full border-2 border-brand-green object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuCANY50BPYyVCkW1PQzLK5975UNF5tkg1XFGqjWkdWYKJ_7F4gRGDCwvaTEvGCTTbBDSPNIQ0HmKHEE-xjEmNn4Fgh8XXdbWKjle5H3ho8WRHQbFDPltsPDqjkeFBG3VOZi8IvfwdNBZjhYw-5wRHHm75kEoHCreTnjvZ_MtHpnisGb4M8eg9WLfegA8x2rqDcZ4Q7P2y_8dC-K3C3NbE4eLo1BWYOaTuE2BiylAhGUHL1jh5Ki6jSvKF-qSC-rIGBnl4PJ9lxNXV4" />
                                <div className="w-10 h-10 rounded-full border-2 border-brand-green bg-slate-800 text-white flex items-center justify-center text-xs font-bold">+15k</div>
                            </div>
                            <div>
                                <div className="flex items-center gap-1">
                                    <span className="material-symbols-outlined text-yellow-400 text-sm fill-1">star</span>
                                    <span className="font-bold">4.9/5</span>
                                </div>
                                <p className="text-xs text-brand-light/80">de satisfaction</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Form Side (Right) */}
                <div className="lg:w-7/12 bg-white flex flex-col w-full h-full">
                    {/* Header with Mobile Logo & Tabs */}
                    <div className="px-8 pt-8 pb-4 bg-white z-20 sticky top-0 border-b border-slate-50">
                        <div className="lg:hidden flex justify-center mb-6">
                            <Link to="/" className="flex items-center gap-2 text-slate-900">
                                <span className="material-symbols-outlined text-3xl text-brand-green">commute</span>
                                <span className="text-xl font-extrabold tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
                            </Link>
                        </div>

                        <div className="flex w-full bg-slate-100 p-1.5 rounded-xl">
                            <button
                                onClick={() => navigate('/login')}
                                className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all duration-300 ${view === 'login' ? 'bg-white text-brand-green shadow-sm transform scale-[1.01]' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Connexion
                            </button>
                            <button
                                onClick={() => navigate('/register')}
                                className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all duration-300 ${view === 'register' ? 'bg-white text-brand-green shadow-sm transform scale-[1.01]' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Inscription
                            </button>
                        </div>
                    </div>

                    {/* Scrollable Form Area */}
                    <div className="flex-1 overflow-y-auto px-8 pb-8 custom-scrollbar">
                        <div className="max-w-md mx-auto w-full pt-4">

                            {/* Header Text */}
                            <div className="mb-8 text-center">
                                <h2 className="text-2xl font-bold text-slate-900">
                                    {view === 'login' ? 'Heureux de vous revoir' : 'Créer un nouveau compte'}
                                </h2>
                                <p className="text-slate-500 text-sm mt-2">
                                    {view === 'login' ? 'Entrez vos identifiants pour continuer' : 'Remplissez le formulaire pour commencer'}
                                </p>
                            </div>

                            {/* LOGIN FORM */}
                            {view === 'login' && (
                                <form onSubmit={handleLoginSubmit} className="space-y-5 animate-fade-in-up">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Email</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                <span className="material-symbols-outlined text-slate-400 text-lg group-focus-within:text-brand-green transition-colors">mail</span>
                                            </div>
                                            <input
                                                type="email"
                                                name="email"
                                                value={loginData.email}
                                                onChange={handleLoginChange}
                                                placeholder="Entrez votre email"
                                                required
                                                className="block w-full pl-10 pr-3 py-3.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green focus:bg-white transition-all font-medium sm:text-sm"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Mot de passe</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                <span className="material-symbols-outlined text-slate-400 text-lg group-focus-within:text-brand-green transition-colors">lock</span>
                                            </div>
                                            <input
                                                type="password"
                                                name="password"
                                                value={loginData.password}
                                                onChange={handleLoginChange}
                                                placeholder="Entrez votre mot de passe"
                                                required
                                                className="block w-full pl-10 pr-10 py-3.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green focus:bg-white transition-all font-medium sm:text-sm"
                                            />
                                            <div className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer text-slate-400 hover:text-slate-600">
                                                <span className="material-symbols-outlined text-lg">visibility_off</span>
                                            </div>
                                        </div>
                                        <div className="flex justify-end mt-2">
                                            <Link to="/forgot-password" className="text-sm text-brand-green font-bold hover:underline">Mot de passe oublié ?</Link>
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={isLoading}
                                        className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-lg shadow-brand-green/30 text-sm font-bold text-white bg-gradient-to-r from-brand-green to-brand-green-dark hover:shadow-glow hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-green disabled:opacity-70 disabled:cursor-not-allowed"
                                    >
                                        {isLoading ? (
                                            <>
                                                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                                                Connexion...
                                            </>
                                        ) : (
                                            'Se connecter'
                                        )}
                                    </button>
                                </form>
                            )}

                            {/* REGISTER FORM */}
                            {view === 'register' && (
                                <div className="animate-fade-in-up">
                                    {/* Role Selection */}
                                    <div className="mb-6">
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-3 ml-1">Je suis...</label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div role="button" onClick={() => handleRoleChange('passenger')} className="relative group cursor-pointer">
                                                <input readOnly checked={registerData.role === 'passenger'} className="peer sr-only" id="role-passenger" name="role" type="radio" value="passenger" />
                                                <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 cursor-pointer transition-all peer-checked:border-brand-green peer-checked:bg-brand-light peer-checked:ring-1 peer-checked:ring-brand-green/30" htmlFor="role-passenger">
                                                    <span className="material-symbols-outlined text-3xl mb-2 text-slate-400 peer-checked:text-brand-green transition-colors">hail</span>
                                                    <span className="font-bold text-sm text-slate-600 peer-checked:text-slate-900">Passager</span>
                                                </label>
                                                {registerData.role === 'passenger' && <div className="absolute top-2 right-2 text-brand-green"><span className="material-symbols-outlined text-lg">check_circle</span></div>}
                                            </div>
                                            <div role="button" onClick={() => handleRoleChange('driver')} className="relative group cursor-pointer">
                                                <input readOnly checked={registerData.role === 'driver'} className="peer sr-only" id="role-driver" name="role" type="radio" value="driver" />
                                                <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 cursor-pointer transition-all peer-checked:border-brand-green peer-checked:bg-brand-light peer-checked:ring-1 peer-checked:ring-brand-green/30" htmlFor="role-driver">
                                                    <span className="material-symbols-outlined text-3xl mb-2 text-slate-400 peer-checked:text-brand-orange transition-colors">directions_car</span>
                                                    <span className="font-bold text-sm text-slate-600 peer-checked:text-slate-900">Conducteur</span>
                                                </label>
                                                {registerData.role === 'driver' && <div className="absolute top-2 right-2 text-brand-orange"><span className="material-symbols-outlined text-lg">check_circle</span></div>}
                                            </div>
                                        </div>
                                    </div>

                                    <form onSubmit={handleRegisterSubmit} className="space-y-4">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Prénom</label>
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                                                        <span className="material-symbols-outlined text-lg">person</span>
                                                    </div>
                                                    <input type="text" name="firstName" value={registerData.firstName} onChange={handleRegisterChange} placeholder="Amine" required
                                                        className="block w-full pl-9 pr-3 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green placeholder-slate-400 transition-all text-sm font-medium" />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Nom</label>
                                                <input type="text" name="lastName" value={registerData.lastName} onChange={handleRegisterChange} placeholder="Benali" required
                                                    className="block w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green placeholder-slate-400 transition-all text-sm font-medium" />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Email</label>
                                            <div className="relative">
                                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"><span className="material-symbols-outlined text-lg">mail</span></div>
                                                <input type="email" name="email" value={registerData.email} onChange={handleRegisterChange} placeholder="email@exemple.com" required
                                                    className="block w-full pl-9 pr-3 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green placeholder-slate-400 transition-all text-sm font-medium" />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Téléphone</label>
                                            <div className="relative flex">
                                                <div className="flex items-center px-3 border border-r-0 border-slate-200 rounded-l-xl bg-slate-100 text-slate-500 font-bold text-sm">🇩🇿 +213</div>
                                                <input type="tel" name="phone" value={registerData.phone} onChange={handleRegisterChange} placeholder="5 XX XX XX XX" required
                                                    className="block w-full px-4 py-3 border border-slate-200 rounded-r-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green placeholder-slate-400 transition-all text-sm font-medium" />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Mot de passe</label>
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"><span className="material-symbols-outlined text-lg">lock</span></div>
                                                    <input type="password" name="password" value={registerData.password} onChange={handleRegisterChange} placeholder="******" required
                                                        className="block w-full pl-9 pr-3 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green placeholder-slate-400 transition-all text-sm font-medium" />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Confirmer</label>
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"><span className="material-symbols-outlined text-lg">verified_user</span></div>
                                                    <input type="password" name="confirmPassword" value={registerData.confirmPassword} onChange={handleRegisterChange} placeholder="******" required
                                                        className="block w-full pl-9 pr-3 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green placeholder-slate-400 transition-all text-sm font-medium" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-start">
                                            <div className="flex items-center h-5">
                                                <input id="terms" type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)}
                                                    className="w-4 h-4 border border-slate-300 rounded bg-slate-50 focus:ring-3 focus:ring-brand-green/30 text-brand-green transition-all cursor-pointer" />
                                            </div>
                                            <label className="ml-2 text-xs font-medium text-slate-500" htmlFor="terms">J'accepte les <a className="text-brand-green hover:underline">Conditions</a> et la <a className="text-brand-green hover:underline">Politique</a></label>
                                        </div>

                                        <button type="submit" disabled={isLoading} className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-lg shadow-brand-green/30 text-sm font-bold text-white bg-gradient-to-r from-brand-green to-brand-green-dark hover:shadow-glow hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-green disabled:opacity-70 disabled:cursor-not-allowed">
                                            {isLoading ? (
                                                <> <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" /> Création... </>
                                            ) : ('Créer mon compte')}
                                        </button>
                                    </form>
                                </div>
                            )}

                            {/* Footer / Social Login (Shared) */}
                            <div className="relative my-6">
                                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200"></div></div>
                                <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-slate-400 font-medium">Ou continuer avec</span></div>
                            </div>

                            <button className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-slate-200 rounded-xl shadow-sm bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all mb-4" type="button">
                                <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
                                    <path d="M12.0003 20.45c4.6485 0 8.547-3.882 8.547-8.595 0-.726-.066-1.428-.186-2.106h-8.361v3.978h4.791c-.207 1.125-.849 2.079-1.809 2.718v2.259h2.925c1.71-1.575 2.697-3.894 2.697-6.522 0-6.615-5.385-12-12-12-3.321 0-6.315 1.35-8.496 3.522l3.054 3.054c1.398-1.575 3.429-2.574 5.442-2.574v-3.999h-2.955c-2.583 1.944-4.239 5.013-4.239 8.502 0 3.486 1.656 6.555 4.239 8.499l2.955-3.003c-.636-.459-1.125-1.077-1.389-1.785h3.948z" fill="#4285F4"></path>
                                    <path d="M2.5498 8.001c2.583-1.944 5.652-3.297 8.955-3.297 2.013 0 4.044.999 5.442 2.574l3.054-3.054c-2.181-2.172-5.175-3.522-8.496-3.522-6.615 0-12 5.385-12 12h2.955c0-1.632.483-3.159 1.299-4.701h-1.209z" fill="#EA4335"></path>
                                    <path d="M12.0003 20.451c-2.583 0-4.902-.936-6.696-2.499l2.955-3.003c.96.639 2.193 1.026 3.741 1.026 2.373 0 4.416-1.464 5.253-3.501h3.765v.192c0 1.251-.255 2.433-.705 3.522-1.782 2.586-4.764 4.263-8.313 4.263z" fill="#34A853"></path>
                                    <path d="M5.2998 15.75c-.816-1.542-1.299-3.069-1.299-4.701 0-1.632.483-3.159 1.299-4.701h-2.955c-.534 1.458-.834 3.036-.834 4.701 0 1.665.3 3.243.834 4.701l2.955-3e-3z" fill="#FBBC05"></path>
                                </svg>
                                Continuer avec Google
                            </button>
                        </div>
                    </div>
                </div>
            </main>

            {/* Toast */}
            {toast && (
                <div className={`fixed bottom-8 right-8 px-6 py-4 rounded-2xl text-sm font-bold flex items-center gap-3 shadow-2xl transition-all duration-300 z-50 animate-fade-in-up ${toast.type === 'success' ? 'bg-white text-brand-green border border-brand-green/10' : 'bg-white text-red-500 border border-red-100'}`}>
                    <span className="material-symbols-outlined text-xl">{toast.type === 'success' ? 'check_circle' : 'error'}</span>
                    {toast.msg}
                </div>
            )}
        </div>
    );
}
