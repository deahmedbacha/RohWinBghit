import React, { useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { cn } from '@/utils/cn';

const DriverLayout: React.FC = () => {
    const { user, logout } = useAuthStore();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    const menuItems = [
        { path: '/driver/dashboard', icon: 'dashboard', label: 'Tableau de bord' },
        { path: '/driver/publish', icon: 'add_circle', label: 'Publier un trajet' },
        { path: '/driver/my-trips', icon: 'calendar_month', label: 'Mes Trajets' },
        { path: '/driver/messages', icon: 'chat', label: 'Messages' },
        { path: '/driver/wallet', icon: 'account_balance_wallet', label: 'Paiements & Portefeuille' },
        { path: '/driver/vehicles', icon: 'directions_car', label: 'Véhicules' },
        { path: '/driver/verification', icon: 'verified', label: 'Vérification Profil' },
    ];

    return (
        <div className="bg-white min-h-screen flex relative font-sans text-slate-900 overflow-hidden">
            {/* Background Pattern */}
            <div className="fixed inset-0 z-0 zellige-pattern opacity-[0.03] pointer-events-none"></div>

            {/* Sidebar */}
            <aside className={`w-72 bg-white/70 backdrop-blur-xl border-r border-slate-100 z-40 flex flex-col h-screen fixed left-0 top-0 transition-all duration-500 shadow-2xl shadow-slate-200/50 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
                <div className="h-24 flex items-center px-8">
                    <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
                        <div className="w-10 h-10 rounded-2xl bg-brand-green flex items-center justify-center text-white shadow-lg shadow-brand-green/20 group-hover:scale-110 transition-transform">
                            <span className="material-symbols-outlined text-xl font-bold">commute</span>
                        </div>
                        <span className="text-xl font-bold text-slate-900 tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
                    </div>
                </div>

                <nav className="flex-1 py-4 px-6 space-y-2 overflow-y-auto custom-scrollbar">
                    <p className="px-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6">Menu Conducteur</p>
                    {menuItems.map((item) => {
                        const isActive = location.pathname === item.path;
                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={cn(
                                    "flex items-center gap-4 px-4 py-3.5 text-sm font-bold rounded-2xl transition-all duration-300 group",
                                    isActive
                                        ? "bg-brand-green text-white shadow-xl shadow-brand-green/20 scale-[1.02]"
                                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                                )}
                            >
                                <span className={cn(
                                    "material-symbols-outlined text-xl transition-colors",
                                    isActive ? "text-white" : "text-slate-400 group-hover:text-brand-green"
                                )}>
                                    {item.icon}
                                </span>
                                <span className="tracking-tight">{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-6 space-y-2 mt-auto">
                    <Link
                        to="/driver/settings"
                        className={cn(
                            "flex items-center gap-4 px-4 py-3.5 text-sm font-bold rounded-2xl transition-all group",
                            location.pathname === '/driver/settings'
                                ? "bg-slate-900 text-white shadow-xl shadow-slate-900/10"
                                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                        )}
                    >
                        <span className="material-symbols-outlined text-xl">settings</span>
                        <span>Paramètres</span>
                    </Link>
                    <button
                        onClick={logout}
                        className="w-full flex items-center gap-4 px-4 py-3.5 text-sm font-bold text-red-500 hover:bg-red-50 rounded-2xl transition-all group mt-2"
                    >
                        <span className="material-symbols-outlined text-xl">logout</span>
                        <span>Déconnexion</span>
                    </button>
                </div>
            </aside>

            {/* Overlay for mobile */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden backdrop-blur-md transition-opacity duration-300"
                    onClick={() => setIsMobileMenuOpen(false)}
                ></div>
            )}

            <main className="flex-1 lg:ml-72 relative z-10 min-h-screen flex flex-col">
                <header className="bg-white/60 backdrop-blur-xl sticky top-0 z-30 border-b border-slate-100/50 px-8 h-24 flex items-center justify-between transition-all">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            className="lg:hidden w-10 h-10 flex items-center justify-center text-slate-600 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"
                        >
                            <span className="material-symbols-outlined">menu</span>
                        </button>

                        <div className="hidden lg:flex items-center gap-3 text-xs font-black uppercase tracking-widest">
                            <span className="text-slate-400">Conducteur</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-200"></span>
                            <span className="text-brand-green">
                                {menuItems.find(m => m.path === location.pathname)?.label || 'Tableau de bord'}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <button className="relative w-11 h-11 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-brand-green transition-all shadow-sm group">
                            <span className="material-symbols-outlined text-xl group-hover:scale-110 transition-transform">notifications</span>
                            <span className="absolute top-2 right-2 w-2 h-2 bg-brand-green rounded-full border-2 border-white"></span>
                        </button>

                        <div className="flex items-center gap-4 pl-6 border-l border-slate-100">
                            <div className="text-right hidden sm:block">
                                <div className="text-sm font-black text-slate-900 tracking-tight leading-none mb-1">{user?.firstName} {user?.lastName}</div>
                                <div className={cn(
                                    "text-[10px] font-black uppercase tracking-[0.2em]",
                                    user?.verificationStatus === 'verified' ? "text-brand-green" :
                                        user?.verificationStatus === 'pending' ? "text-amber-500" : "text-slate-400"
                                )}>
                                    {user?.verificationStatus === 'verified' ? 'Chauffeur Vérifié' :
                                        user?.verificationStatus === 'pending' ? 'Vérification en cours' : 'Profil non vérifié'}
                                </div>
                            </div>
                            <div className="relative group cursor-pointer" onClick={() => navigate('/driver/settings')}>
                                <img
                                    alt="Profile"
                                    className="w-12 h-12 rounded-2xl border-2 border-white shadow-xl shadow-slate-200 object-cover bg-slate-100 group-hover:scale-105 transition-transform"
                                    src={user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.firstName}+${user?.lastName}&background=random`}
                                />
                                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-brand-green border-2 border-white rounded-full"></div>
                            </div>
                        </div>
                    </div>
                </header>

                <div className="p-8 lg:p-12 max-w-7xl mx-auto w-full relative z-10">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default DriverLayout;

