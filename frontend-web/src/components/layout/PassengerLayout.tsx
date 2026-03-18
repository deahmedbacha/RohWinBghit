import React, { useState } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { resolveMediaUrl } from '../../utils/media';
import ThemeToggle from '../common/ThemeToggle';

const PassengerLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isPinned, setIsPinned] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [sidebarHovered, setSidebarHovered] = useState(false);

    const displayName = user?.firstName ? `${user.firstName} ${user.lastName}` : "Passager";

    // Sidebar is collapsed if not pinned and not hovered
    const isCollapsed = !isPinned && !sidebarHovered;

    const getActiveTab = (): string => {
        const path = location.pathname;
        if (path.includes('/search') || path.includes('/trips')) return 'search';
        if (path.includes('/booking')) return 'bookings';
        if (path.includes('/bookings')) return 'bookings';
        if (path.includes('/payments')) return 'payments';
        if (path.includes('/messages')) return 'messages';
        if (path.includes('/profile')) return 'profile';
        return 'bookings';
    };

    const activeTab = getActiveTab();

    const menuItems = [
        { id: 'search', path: '/passenger/search', icon: 'search', label: 'Trouver un trajet' },
        { id: 'bookings', path: '/passenger/bookings', icon: 'confirmation_number', label: 'Mes Réservations' },
        { id: 'payments', path: '/passenger/payments', icon: 'account_balance_wallet', label: 'Paiements' },
        { id: 'messages', path: '/passenger/messages', icon: 'forum', label: 'Messages' },
        { id: 'profile', path: '/passenger/profile', icon: 'person', label: 'Mon Profil' },
    ];

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="min-h-screen flex font-sans text-slate-800 dark:text-slate-100 relative bg-slate-50/50 dark:bg-slate-950">
            {/* Sidebar — collapses to icon rail on all pages */}
            <aside
                className={`bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-r border-slate-100 dark:border-slate-800 h-full z-[60] flex flex-col shadow-2xl transition-all duration-300 ease-in-out fixed left-0 top-0
                    ${isCollapsed ? 'w-[72px]' : 'w-[240px]'}
                    ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
                onMouseEnter={() => setSidebarHovered(true)}
                onMouseLeave={() => setSidebarHovered(false)}
            >
                <div className={`h-full flex flex-col ${isCollapsed ? 'p-3' : 'p-5'} transition-all duration-300`}>
                    {/* Logo */}
                    <div
                        className={`flex items-center gap-3 cursor-pointer group ${isCollapsed ? 'justify-center mb-10' : 'mb-8'}`}
                        onClick={() => {
                            if (window.innerWidth >= 1024) {
                                setIsPinned(!isPinned);
                            } else {
                                navigate('/');
                            }
                        }}
                    >
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-green to-brand-dark flex items-center justify-center text-white shadow-sm flex-shrink-0 transform group-hover:rotate-6 transition-transform">
                            <span className="material-symbols-outlined text-xl">commute</span>
                        </div>
                        {!isCollapsed && (
                            <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                                Roh<span className="text-brand-green">Win</span>Bghit
                            </span>
                        )}
                    </div>

                    {/* Nav */}
                    <nav className="flex-1 space-y-1">
                        {!isCollapsed && (
                            <p className="font-bold text-[9px] text-slate-400 uppercase tracking-widest mb-3 ml-3">Menu</p>
                        )}
                        {menuItems.map((item) => {
                            const isActive = activeTab === item.id;
                            return (
                                <button
                                    key={item.id}
                                    onClick={() => {
                                        navigate(item.path);
                                        setIsMobileMenuOpen(false);
                                    }}
                                    title={isCollapsed ? item.label : undefined}
                                    className={`w-full flex items-center gap-3 rounded-xl text-[13px] font-bold transition-all group relative
                                        ${isCollapsed ? 'justify-center p-3.5' : 'px-4 py-3'}
                                        ${isActive
                                            ? 'bg-brand-green/10 text-brand-green dark:bg-brand-green/20'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                        }`}
                                >
                                    <span className={`material-symbols-outlined text-[20px] flex-shrink-0 ${isActive ? 'text-brand-green' : 'text-slate-400 group-hover:text-brand-green/60 transition-colors'}`}>
                                        {item.icon}
                                    </span>
                                    {!isCollapsed && <span className="whitespace-nowrap">{item.label}</span>}
                                </button>
                            );
                        })}
                    </nav>

                    {/* Bottom — only show on expanded */}
                    {!isCollapsed && (
                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-auto space-y-2">
                            {/* User mini card */}
                            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                                <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-brand-green/30 shrink-0">
                                    <img
                                        alt="avatar"
                                        className="w-full h-full object-cover"
                                        src={resolveMediaUrl(user?.avatarUrl) || `https://ui-avatars.com/api/?name=${user?.firstName || 'U'}&background=16a34a&color=fff&bold=true`}
                                    />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[12px] font-bold text-slate-800 dark:text-white truncate leading-tight">{displayName}</p>
                                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium uppercase tracking-wider">Passager</p>
                                </div>
                            </div>
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] text-slate-400 font-bold hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-all"
                            >
                                <span className="material-symbols-outlined text-[20px]">logout</span>
                                <span>Déconnexion</span>
                            </button>
                        </div>
                    )}
                </div>
            </aside>

            {/* Mobile Overlay */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/40 z-[50] lg:hidden backdrop-blur-sm animate-fade-in"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}

            {/* Main Content */}
            <main className={`flex-1 transition-all duration-300 relative z-10
                ${isPinned ? 'lg:ml-[240px]' : 'lg:ml-[72px]'}`}
            >
                {/* Compact Header */}
                <header className="h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 sticky top-0 z-50 px-5 lg:px-8 flex items-center justify-between">
                    {/* Mobile Menu Trigger & Logo */}
                    <div className="lg:hidden flex items-center gap-4">
                        <button
                            onClick={() => setIsMobileMenuOpen(true)}
                            className="w-10 h-10 flex items-center justify-center text-slate-500 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"
                        >
                            <span className="material-symbols-outlined">menu</span>
                        </button>
                        <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-green to-brand-dark flex items-center justify-center text-white shadow-sm">
                                <span className="material-symbols-outlined text-lg">commute</span>
                            </div>
                            <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">Roh<span className="text-brand-green">Win</span>Bghit</span>
                        </div>
                    </div>

                    {/* Desktop — breadcrumb-style location */}
                    <div className="hidden lg:flex items-center gap-2 text-sm">
                        <span className="text-slate-400 font-medium">Passager</span>
                        <span className="text-slate-300 dark:text-slate-600">/</span>
                        <span className="text-slate-700 dark:text-slate-200 font-semibold capitalize">
                            {menuItems.find(m => m.id === activeTab)?.label || 'Rechercher'}
                        </span>
                    </div>

                    {/* Right Actions */}
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <button className="p-2 text-slate-400 hover:text-brand-green hover:bg-green-50 dark:hover:bg-brand-green/10 rounded-xl transition-all relative">
                            <span className="material-symbols-outlined text-[22px]">notifications</span>
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
                        </button>
                        <button onClick={() => navigate('/passenger/messages')} className="p-2 text-slate-400 hover:text-brand-green hover:bg-green-50 rounded-xl transition-all">
                            <span className="material-symbols-outlined text-[22px]">mail</span>
                        </button>

                        <div className="h-6 w-px bg-slate-100 dark:bg-slate-800"></div>

                        <div className="relative">
                            <button
                                onClick={() => setIsProfileOpen(!isProfileOpen)}
                                className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
                            >
                                <div className="text-right hidden sm:block">
                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-none">{displayName}</p>
                                </div>
                                <div className="w-9 h-9 rounded-full p-0.5 bg-gradient-to-br from-brand-green to-brand-dark shadow-sm ring-2 ring-white">
                                    <img
                                        alt="Profile"
                                        className="w-full h-full rounded-full object-cover border-2 border-white"
                                        src={resolveMediaUrl(user?.avatarUrl) || `https://ui-avatars.com/api/?name=${user?.firstName || 'U'}&background=16a34a&color=fff&bold=true`}
                                    />
                                </div>
                            </button>

                            {isProfileOpen && (
                                <div className="absolute top-full right-0 mt-2 w-56 bg-white border border-slate-100 rounded-2xl shadow-xl p-2 animate-fade-in origin-top-right z-50">
                                    <div className="px-3 py-3 border-b border-slate-50 mb-1">
                                        <p className="text-slate-900 font-semibold text-sm">{displayName}</p>
                                        <p className="text-xs text-slate-500 truncate mt-0.5">{user?.email || 'email'}</p>
                                    </div>
                                    <button onClick={() => navigate('/passenger/profile')} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-600 font-medium hover:bg-slate-50 rounded-xl transition-colors">
                                        <span className="material-symbols-outlined text-[18px] text-slate-400">person</span> Mon Profil
                                    </button>
                                    <button onClick={() => navigate('/passenger/payments')} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-600 font-medium hover:bg-slate-50 rounded-xl transition-colors">
                                        <span className="material-symbols-outlined text-[18px] text-slate-400">account_balance_wallet</span> Paiements
                                    </button>
                                    <div className="my-1 border-t border-slate-50"></div>
                                    <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-500 font-medium hover:bg-red-50 rounded-xl transition-colors">
                                        <span className="material-symbols-outlined text-[18px]">logout</span> Déconnexion
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <div className="p-5 lg:p-8 min-h-[calc(100vh-4rem)]">
                    {children || <Outlet />}
                </div>
            </main>
        </div>
    );
};

export default PassengerLayout;
