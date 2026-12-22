import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { logoutUser } from '../../services/session';
import { avatarSrc } from '../../utils/media';
import ThemeToggle from '../common/ThemeToggle';

const AdminLayout: React.FC = () => {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    // Close mobile menu on route change
    useEffect(() => {
        setIsMobileMenuOpen(false);
    }, [location.pathname]);

    const menuItems = [
        { id: 'dashboard', path: '/admin/dashboard', icon: 'grid_view', label: 'Tableau de bord' },
        { id: 'users', path: '/admin/users', icon: 'group', label: 'Utilisateurs' },
        { id: 'drivers', path: '/admin/drivers', icon: 'badge', label: 'Conducteurs' },
        { id: 'vehicles', path: '/admin/vehicles', icon: 'minor_crash', label: 'Véhicules' },
        { id: 'documents', path: '/admin/documents', icon: 'verified', label: 'Documents' },
        { id: 'trips', path: '/admin/trips', icon: 'map', label: 'Trajets' },
        { id: 'bookings', path: '/admin/bookings', icon: 'confirmation_number', label: 'Réservations' },
        { id: 'payments', path: '/admin/payments', icon: 'payments', label: 'Paiements' },
        { id: 'transport', path: '/admin/transport', icon: 'commute', label: 'Transport' },
        { id: 'kyc', path: '/admin/kyc', icon: 'policy', label: 'Vérification KYC' },
        { id: 'settings', path: '/admin/settings', icon: 'settings', label: 'Configuration' },
    ];

    const activeItem = menuItems.find(item => location.pathname === item.path)?.id || 'dashboard';

    const handleLogout = () => {
        logoutUser();
        navigate('/login');
    };

    // Shared sidebar content (used in both desktop sidebar and mobile drawer)
    const SidebarContent = () => (
        <div className="p-6 h-full flex flex-col">
            {/* Logo */}
            <div className="flex items-center gap-3 mb-8 px-2 cursor-pointer group" onClick={() => navigate('/admin/dashboard')}>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-slate-800 flex items-center justify-center text-white shadow-soft transform group-hover:rotate-6 transition-transform">
                    <span className="material-symbols-outlined text-xl">admin_panel_settings</span>
                </div>
                <div className="flex flex-col">
                    <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white leading-none">Roh<span className="text-brand-green">Win</span>Bghit</span>
                    <span className="font-bold text-[9px] text-blue-600 uppercase tracking-widest mt-1">ADMIN CONTROL</span>
                </div>
            </div>

            <nav className="flex-1 space-y-1">
                <p className="font-bold text-[10px] text-slate-400 uppercase tracking-widest mb-4 ml-4">System Console</p>
                {menuItems.map((item) => {
                    const isActive = activeItem === item.id;
                    return (
                        <Link
                            key={item.id}
                            to={item.path}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all group relative overflow-hidden ${isActive
                                ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                }`}
                        >
                            <span className={`material-symbols-outlined text-[20px] ${isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-blue-600 transition-colors'}`}>{item.icon}</span>
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>

            <div className="mt-8 pt-8 border-t border-slate-50 dark:border-slate-800/50">
                <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl text-sm font-semibold transition-all group"
                >
                    <span className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform">logout</span>
                    <span>Déconnexion</span>
                </button>
            </div>
        </div>
    );

    return (
        <div className="bg-slate-50 dark:bg-slate-950 min-h-screen flex font-sans text-slate-800 dark:text-slate-100 relative">
            <div className="fixed inset-0 z-0 pointer-events-none zellige-pattern opacity-100 dark:opacity-10 h-full w-full"></div>

            {/* Desktop Sidebar — visible on lg+ */}
            <aside className="w-64 bg-white dark:bg-slate-900/95 border-r border-slate-100 dark:border-slate-800 fixed h-full z-30 flex-col hidden lg:flex shadow-sm">
                <SidebarContent />
            </aside>

            {/* Mobile Drawer Overlay — visible on < lg when menu is open */}
            {isMobileMenuOpen && (
                <>
                    <div
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden transition-opacity"
                        onClick={() => setIsMobileMenuOpen(false)}
                    />
                    <aside className="fixed inset-y-0 left-0 w-72 bg-white dark:bg-slate-900 z-50 lg:hidden shadow-2xl animate-slide-in-left overflow-y-auto">
                        <div className="flex justify-end p-4">
                            <button
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                            >
                                <span className="material-symbols-outlined text-lg text-slate-500">close</span>
                            </button>
                        </div>
                        <SidebarContent />
                    </aside>
                </>
            )}

            {/* Main Content Area */}
            <main className="flex-1 lg:ml-64 min-h-screen relative flex flex-col">
                {/* Header Section */}
                <header className="h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 sticky top-0 z-30 px-4 sm:px-6 lg:px-10 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                        {/* Hamburger — visible on < lg */}
                        <button
                            onClick={() => setIsMobileMenuOpen(true)}
                            className="lg:hidden w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        >
                            <span className="material-symbols-outlined text-xl text-slate-600 dark:text-slate-300">menu</span>
                        </button>

                        <h2 className="font-extrabold text-lg text-slate-900 dark:text-white tracking-tight hidden sm:block">Panneau de Contrôle</h2>
                        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 font-medium">
                            <span className="text-slate-300">/</span>
                            <span className="text-blue-600 font-bold capitalize">
                                {menuItems.find(m => m.id === activeItem)?.label || 'Dashboard'}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4">
                        <div className="flex items-center gap-2">
                            <ThemeToggle className="mr-1 sm:mr-2" />
                            <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all relative">
                                <span className="material-symbols-outlined text-[20px]">notifications</span>
                                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full border-2 border-white"></span>
                            </button>
                        </div>

                        <div className="h-8 w-px bg-slate-100 dark:bg-slate-800 hidden sm:block"></div>

                        <div className="relative group">
                            <button
                                onClick={() => setIsProfileOpen(!isProfileOpen)}
                                className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                            >
                                <div className="text-right hidden sm:block">
                                    <p className="text-xs font-bold text-slate-900 dark:text-slate-200 leading-none">{user?.firstName}</p>
                                    <p className="text-[10px] text-blue-600 uppercase tracking-widest mt-1 font-bold">Super Admin</p>
                                </div>
                                <div className="w-9 h-9 rounded-full p-0.5 bg-gradient-to-br from-blue-600 to-slate-800 shadow-md ring-2 ring-white">
                                    <img
                                        src={avatarSrc(user?.avatarUrl, user?.firstName)}
                                        alt="Admin"
                                        className="w-full h-full rounded-full object-cover border-2 border-white bg-slate-100"
                                    />
                                </div>
                            </button>

                            {isProfileOpen && (
                                <div className="absolute top-full right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-50 dark:border-slate-800 rounded-2xl shadow-xl p-2 animate-fade-in origin-top-right z-50">
                                    <div className="px-4 py-3 border-b border-slate-50 dark:border-slate-800/50 mb-1">
                                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Administration</p>
                                    </div>
                                    <button onClick={() => navigate('/admin/settings')} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl transition-colors">
                                        <span className="material-symbols-outlined text-[18px] text-slate-400">settings</span> Configuration
                                    </button>
                                    <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-500 font-semibold hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors mt-1">
                                        <span className="material-symbols-outlined text-[18px]">logout</span> Déconnexion
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <div className="p-4 sm:p-6 lg:p-8 flex-1 relative z-10">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default AdminLayout;
