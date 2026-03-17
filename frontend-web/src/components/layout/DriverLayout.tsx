import React, { useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { cn } from '@/utils/cn';
import { resolveMediaUrl } from '../../utils/media';
import ThemeToggle from '../common/ThemeToggle';

const DriverLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();
    const [isPinned, setIsPinned] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [sidebarHovered, setSidebarHovered] = useState(false);

    // Sidebar is collapsed if not pinned and not hovered
    const isCollapsed = !isPinned && !sidebarHovered;

    const menuItems = [
        { path: '/driver/dashboard', icon: 'dashboard', label: 'Tableau de bord' },
        { path: '/driver/my-trips', icon: 'calendar_month', label: 'Mes Trajets' },
        { path: '/driver/history', icon: 'history', label: 'Historique' },
        { path: '/driver/messages', icon: 'chat', label: 'Messages' },
        { path: '/driver/wallet', icon: 'account_balance_wallet', label: 'Paiements & Portefeuille' },
        { path: '/driver/vehicles', icon: 'directions_car', label: 'Véhicules' },
        { path: '/driver/verification', icon: 'verified', label: 'Vérification Profil' },
    ];

    const currentTabLabel = menuItems.find(m => m.path === location.pathname)?.label || 'Tableau de bord';

    return (
        <div className="bg-[#F8FAFC] dark:bg-slate-950 min-h-screen flex relative font-sans text-slate-900 dark:text-slate-100 overflow-hidden">
            {/* Background Pattern */}
            <div className="fixed inset-0 z-0 zellige-pattern opacity-[0.03] pointer-events-none transform scale-150"></div>

            {/* Sidebar */}
            <aside
                className={cn(
                    "bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-r border-slate-100 dark:border-slate-800 z-[60] flex flex-col h-screen fixed left-0 top-0 transition-all duration-300 ease-in-out shadow-[0_0_40px_rgba(0,0,0,0.03)]",
                    isCollapsed ? 'w-[80px]' : 'w-[280px]',
                    isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                )}
                onMouseEnter={() => setSidebarHovered(true)}
                onMouseLeave={() => setSidebarHovered(false)}
            >
                <div className={cn("h-24 flex items-center px-6 transition-all duration-300", isCollapsed ? "justify-center" : "px-8")}>
                    <div
                        className="flex items-center gap-3 cursor-pointer group"
                        onClick={() => {
                            if (window.innerWidth >= 1024) {
                                setIsPinned(!isPinned);
                            } else {
                                navigate('/');
                            }
                        }}
                    >
                        <div className="w-11 h-11 rounded-[1.25rem] bg-brand-green flex items-center justify-center text-white shadow-lg shadow-brand-green/20 group-hover:scale-110 transition-transform duration-500">
                            <span className="material-symbols-outlined text-2xl font-bold">commute</span>
                        </div>
                        {!isCollapsed && (
                            <span className="text-xl font-black text-slate-900 dark:text-white tracking-tight animate-in fade-in slide-in-from-left-2 duration-500">
                                Roh<span className="text-brand-green">Win</span>Bghit
                            </span>
                        )}
                    </div>
                </div>

                <nav className="flex-1 py-6 px-4 space-y-1.5 overflow-y-auto custom-scrollbar">
                    {!isCollapsed && (
                        <p className="px-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6 opacity-50">Menu Conducteur</p>
                    )}
                    {menuItems.map((item) => {
                        const isActive = location.pathname === item.path;
                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className={cn(
                                    "flex items-center gap-4 rounded-[1.25rem] transition-all duration-300 group relative",
                                    isCollapsed ? "justify-center p-3.5" : "px-4 py-3.5",
                                    isActive
                                        ? "bg-brand-green text-white shadow-xl shadow-brand-green/30 scale-[1.02]"
                                        : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-brand-green"
                                )}
                            >
                                <span className={cn(
                                    "material-symbols-outlined text-[22px] transition-all duration-300",
                                    isActive ? "text-white" : "text-slate-400 group-hover:scale-110 group-hover:text-brand-green"
                                )}>
                                    {item.icon}
                                </span>
                                {!isCollapsed && <span className="font-bold tracking-tight text-sm animate-in fade-in slide-in-from-left-2 duration-500">{item.label}</span>}
                                {isActive && isCollapsed && (
                                    <div className="absolute left-0 w-1 h-6 bg-white rounded-r-full"></div>
                                )}
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-6 space-y-2 mt-auto">
                    <Link
                        to="/driver/settings"
                        className={cn(
                            "flex items-center gap-4 rounded-[1.25rem] transition-all duration-300 group",
                            isCollapsed ? "justify-center p-3.5" : "px-4 py-3.5",
                            location.pathname === '/driver/settings'
                                ? "bg-slate-900 text-white shadow-xl"
                                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                        )}
                    >
                        <span className="material-symbols-outlined text-[20px]">settings</span>
                        {!isCollapsed && <span className="font-bold text-sm">Paramètres</span>}
                    </Link>
                    <button
                        onClick={logout}
                        className={cn(
                            "w-full flex items-center gap-4 rounded-[1.25rem] transition-all duration-300 group text-red-500 hover:bg-red-50",
                            isCollapsed ? "justify-center p-3.5" : "px-4 py-3.5"
                        )}
                    >
                        <span className="material-symbols-outlined text-[20px]">logout</span>
                        {!isCollapsed && <span className="font-bold text-sm">Déconnexion</span>}
                    </button>
                </div>
            </aside>

            {/* Mobile Overlay */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/40 z-[50] lg:hidden backdrop-blur-md transition-opacity duration-300 animate-fade-in"
                    onClick={() => setIsMobileMenuOpen(false)}
                ></div>
            )}

            <main className={cn(
                "flex-1 relative z-10 min-h-screen flex flex-col transition-all duration-300",
                isPinned ? "lg:ml-[280px]" : "lg:ml-[80px]"
            )}>
                <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl sticky top-0 z-30 border-b border-slate-100/50 dark:border-slate-800 px-8 h-24 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-6">
                        <button
                            onClick={() => setIsMobileMenuOpen(true)}
                            className="lg:hidden w-12 h-12 flex items-center justify-center text-slate-600 bg-slate-50 rounded-[1.25rem] hover:bg-slate-100 transition-colors shadow-sm"
                        >
                            <span className="material-symbols-outlined">menu_open</span>
                        </button>

                        <div className="hidden lg:flex items-center gap-5">
                            <div className="flex items-center gap-3 px-5 py-2.5 bg-slate-950 dark:bg-slate-800 rounded-full shadow-2xl shadow-slate-200 dark:shadow-none">
                                <span className="w-2 h-2 rounded-full bg-brand-green animate-pulse"></span>
                                <span className="text-[10px] font-black text-white tracking-[0.3em] uppercase">Pilot Mode</span>
                            </div>
                            <span className="w-1 h-1 rounded-full bg-slate-200 dark:bg-slate-700"></span>
                            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tighter">{currentTabLabel}</h2>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 md:gap-8">
                        {/* Publish Trip Shortcut */}
                        <ThemeToggle className="ml-2" />
                        <button
                            onClick={() => navigate('/driver/publish')}
                            className="hidden sm:flex items-center gap-3 px-8 py-3.5 bg-brand-green text-white rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] hover:shadow-2xl hover:shadow-brand-green/30 hover:-translate-y-1 transition-all duration-500 shadow-xl shadow-brand-green/10 active:scale-95"
                        >
                            <span className="material-symbols-outlined text-xl font-black">rocket_launch</span>
                            Publier un trajet
                        </button>

                        <div className="h-10 w-px bg-slate-100 hidden md:block"></div>

                        {/* Notifications */}
                        <button className="relative w-12 h-12 flex items-center justify-center text-slate-400 bg-slate-50 rounded-2xl hover:bg-white hover:text-slate-900 hover:shadow-xl transition-all duration-500 group">
                            <span className="material-symbols-outlined text-[26px]">notifications</span>
                            <span className="absolute top-3 right-3 w-2 h-2 bg-red-500 rounded-full border-2 border-white animate-bounce"></span>
                        </button>

                        {/* Profile Section */}
                        <div className="flex items-center gap-4 pl-4 border-l border-slate-100 dark:border-slate-800 md:border-none md:pl-0">
                            <div className="hidden md:block text-right">
                                <p className="text-sm font-black text-slate-900 dark:text-white leading-none mb-1">{user?.firstName} {user?.lastName}</p>
                                <p className="text-[10px] font-black text-brand-green uppercase tracking-widest leading-none">Vérifié ✅</p>
                            </div>
                            <div className="w-12 h-12 rounded-[1.25rem] bg-indigo-50 dark:bg-slate-800 border-2 border-white dark:border-slate-700 shadow-xl overflow-hidden cursor-pointer hover:scale-110 active:scale-95 transition-all transition-duration-500 ring-4 ring-slate-50 dark:ring-slate-900">
                                <img
                                    src={resolveMediaUrl(user?.avatarUrl) || `https://ui-avatars.com/api/?name=${user?.firstName}+${user?.lastName}&background=16a34a&color=fff&font-size=0.35&bold=true`}
                                    alt="Avatar"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        </div>
                    </div>
                </header>

                <div className="p-8 lg:p-14 max-w-7xl mx-auto w-full relative z-10 flex-1">
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-700">
                        {children || <Outlet />}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default DriverLayout;
