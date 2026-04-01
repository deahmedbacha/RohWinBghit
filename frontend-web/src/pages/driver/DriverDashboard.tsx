import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { driverApi, wilayasApi, vehiclesApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useAuthStore } from '../../store/authStore';
import { cn } from '@/utils/cn';
import { resolveMediaUrl } from '../../utils/media';

const DriverDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const { user } = useAuthStore();

    const { data: vehiclesData } = useQuery({
        queryKey: ['my-vehicles'],
        queryFn: async () => { const r = await vehiclesApi.getMyVehicles(); return r.data.data }
    });
    
    // Automatically pick the flagged primary vehicle, or fallback to the very first one
    const primaryVehicle = vehiclesData?.find((v: any) => v.isPrimary) || vehiclesData?.[0];

    const { data: wilayas } = useQuery({
        queryKey: ['wilayas'],
        queryFn: () => wilayasApi.getAll().then(res => res.data.data),
        staleTime: Infinity,
    });

    const getWilayaName = (id: any) => {
        if (!wilayas) return id;
        const wilaya = wilayas.find((w: any) => w.code == id);
        return wilaya ? wilaya.name : id;
    };

    useEffect(() => {
        const loadStats = async () => {
            try {
                const response = await driverApi.getStats();
                setData(response.data.data);
            } catch (error) {
                console.error('Error loading dashboard stats:', error);
            } finally {
                setLoading(false);
            }
        };
        loadStats();
    }, []);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 bg-white/40 dark:bg-slate-900/40 backdrop-blur-2xl rounded-[3rem] border border-white dark:border-slate-800 shadow-2xl dark:shadow-none relative overflow-hidden">
                <div className="absolute inset-0 zellige-pattern opacity-[0.02]"></div>
                <div className="relative">
                    <div className="w-20 h-20 border-[6px] border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className="material-symbols-outlined text-brand-green animate-pulse">commute</span>
                    </div>
                </div>
                <div className="text-center space-y-2 relative">
                    <p className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-[0.4em]">Chargement</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 font-bold italic">Préparation de votre poste de pilotage...</p>
                </div>
            </div>
        );
    }

    const { totalRevenue = 0, totalTrips = 0, avgRating = 4.9, upcomingTrips = [] } = data || {};

    const stats = [
        {
            label: 'Revenu Total',
            value: totalRevenue.toLocaleString(),
            unit: 'DZD',
            icon: 'account_balance_wallet',
            color: 'emerald',
            trend: '+12% ce mois',
            bg: 'from-emerald-500/10 to-emerald-500/5',
            text: 'text-emerald-600',
            iconBg: 'bg-emerald-100'
        },
        {
            label: 'Trajets Effectués',
            value: totalTrips,
            unit: 'Courses',
            icon: 'route',
            color: 'blue',
            trend: 'Fiabilité 98%',
            bg: 'from-blue-500/10 to-blue-500/5',
            text: 'text-blue-600',
            iconBg: 'bg-blue-100'
        },
        {
            label: 'Note Pilote',
            value: avgRating,
            unit: '/ 5.0',
            icon: 'verified',
            color: 'amber',
            trend: 'Elite Driver Status',
            bg: 'from-amber-500/10 to-amber-500/5',
            text: 'text-amber-600',
            iconBg: 'bg-amber-100'
        },
    ];

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    };

    const itemVariants = {
        hidden: { y: 20, opacity: 0 },
        visible: { y: 0, opacity: 1 }
    };

    return (
        <motion.div
            initial="hidden"
            animate="visible"
            variants={containerVariants}
            className="space-y-12 pb-12"
        >
            {/* Hero Header */}
            <motion.div variants={itemVariants} className="relative">
                <div className="absolute -left-12 -top-12 w-64 h-64 bg-brand-green/5 blur-[100px] rounded-full pointer-events-none"></div>
                <div className="relative">
                    <div className="flex items-center gap-3 text-xs font-black text-brand-green uppercase tracking-[0.3em] mb-4">
                        <span className="w-8 h-px bg-brand-green/20"></span>
                        Overview Dashboard
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 dark:text-white tracking-tighter mb-4 leading-tight">
                        Ravi de vous revoir, <br />
                        <span className="bg-gradient-to-r from-brand-green to-brand-dark bg-clip-text text-transparent">{user?.firstName}</span> ! 👑
                    </h1>
                    <p className="text-lg text-slate-500 dark:text-slate-400 font-medium max-w-2xl leading-relaxed">
                        Votre activité progresse bien. Vous avez généré <span className="text-slate-900 dark:text-white font-black">12% de plus</span> que la semaine dernière.
                    </p>
                </div>
            </motion.div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {stats.map((stat, i) => (
                    <motion.div
                        key={i}
                        variants={itemVariants}
                        whileHover={{ y: -8, scale: 1.02 }}
                        className={cn(
                            "relative group rounded-[3rem] p-8 border border-white dark:border-white/5 shadow-2xl shadow-slate-200/50 dark:shadow-none overflow-hidden bg-gradient-to-br transition-all duration-500",
                            stat.bg
                        )}
                    >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 transition-transform group-hover:scale-150"></div>

                        <div className={cn(
                            "w-16 h-16 rounded-[1.5rem] flex items-center justify-center mb-8 shadow-inner transition-transform group-hover:rotate-6",
                            stat.iconBg, stat.text
                        )}>
                            <span className="material-symbols-outlined text-3xl font-bold">{stat.icon}</span>
                        </div>

                        <div className="space-y-1">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 dark:text-slate-400">{stat.label}</p>
                            <h3 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter tabular-nums flex items-baseline gap-2">
                                {stat.value}
                                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{stat.unit}</span>
                            </h3>
                        </div>

                        <div className="mt-8 flex items-center justify-between">
                            <div className={cn(
                                "text-[10px] font-black uppercase tracking-wider px-4 py-2 rounded-2xl bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm shadow-sm flex items-center gap-2",
                                stat.text
                            )}>
                                <span className="w-2 h-2 rounded-full bg-current animate-pulse"></span>
                                {stat.trend}
                            </div>
                            <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">trending_up</span>
                        </div>
                    </motion.div>
                ))}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
                {/* Main Content: Upcoming Trips */}
                <motion.div variants={itemVariants} className="xl:col-span-2 space-y-8">
                    <div className="bg-white/70 dark:bg-slate-900/50 backdrop-blur-3xl rounded-[3rem] border border-white dark:border-white/5 shadow-2xl dark:shadow-none overflow-hidden group">
                        <div className="p-10 flex justify-between items-center">
                            <div>
                                <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Prochains Départs</h3>
                                <div className="flex items-center gap-2 mt-2">
                                    <span className="w-2 h-2 rounded-full bg-brand-green animate-pulse"></span>
                                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-[0.2em]">Live Schedule</p>
                                </div>
                            </div>
                            <button
                                onClick={() => navigate('/driver/publish')}
                                className="group/btn h-14 px-8 bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-[1.25rem] text-xs font-black uppercase tracking-widest flex items-center gap-3 hover:bg-brand-green dark:hover:bg-brand-green dark:hover:text-white transition-all shadow-xl shadow-slate-200 dark:shadow-none active:scale-95"
                            >
                                <span className="material-symbols-outlined text-xl group-hover/btn:rotate-90 transition-transform">add</span>
                                Nouveau Trajet
                            </button>
                        </div>

                        <div className="px-2 pb-2">
                            <div className="overflow-hidden rounded-[2rem] border border-slate-50 dark:border-white/5">
                                <table className="w-full">
                                    <thead className="bg-slate-50/50 dark:bg-slate-800/50">
                                        <tr>
                                            <th className="px-8 py-6 text-left text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">Itinéraire</th>
                                            <th className="px-8 py-6 text-left text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">Logbook</th>
                                            <th className="px-8 py-6 text-center text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">Booking</th>
                                            <th className="px-8 py-6 text-right text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                                        {upcomingTrips.length === 0 ? (
                                            <tr>
                                                <td colSpan={4} className="px-8 py-24 text-center">
                                                    <div className="flex flex-col items-center gap-6 opacity-30 dark:opacity-50">
                                                        <div className="w-24 h-24 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                                            <span className="material-symbols-outlined text-5xl dark:text-slate-300">event_busy</span>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest">Calendrier Vide</p>
                                                            <p className="text-xs font-bold italic dark:text-slate-400">Aucun trajet planifié prochainement.</p>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            upcomingTrips.map((trip: any) => (
                                                <tr key={trip.id} className="hover:bg-slate-50/70 dark:hover:bg-white/5 transition-all group/row cursor-pointer" onClick={() => navigate(`/driver/my-trips`)}>
                                                    <td className="px-8 py-8">
                                                        <div className="flex items-center gap-6">
                                                            <div className="flex flex-col items-center gap-1.5 py-1">
                                                                <div className="w-4 h-4 rounded-full border-[3px] border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
                                                                <div className="w-0.5 h-8 bg-gradient-to-b from-slate-200 dark:from-slate-700 to-brand-green/30"></div>
                                                                <div className="w-4 h-4 rounded-full bg-brand-green ring-[6px] ring-brand-green/10"></div>
                                                            </div>
                                                            <div className="space-y-1">
                                                                <p className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-none mb-2">{getWilayaName(trip.from_wilaya_id)}</p>
                                                                <p className="text-base font-black text-brand-green tracking-tight leading-none">{getWilayaName(trip.to_wilaya_id)}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-8">
                                                        <div className="space-y-1">
                                                            <p className="text-sm font-black text-slate-900 dark:text-white capitalize tracking-tight">
                                                                {format(new Date(trip.departure_time), 'EEEE dd MMMM', { locale: fr })}
                                                            </p>
                                                            <div className="flex items-center gap-2">
                                                                <span className="material-symbols-outlined text-xs text-slate-400 dark:text-slate-500">schedule</span>
                                                                <span className="text-xs font-black text-slate-400 dark:text-slate-500 tracking-[0.1em] tabular-nums">
                                                                    {format(new Date(trip.departure_time), 'HH:mm')}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-8">
                                                        <div className="flex flex-col items-center gap-3">
                                                            <div className="flex -space-x-2.5">
                                                                {[...Array(Math.max(0, Math.min(3, (trip.total_seats || trip.available_seats || 0) - (trip.available_seats || 0))))].map((_, i) => (
                                                                    <div key={i} className="w-10 h-10 rounded-full border-2 border-white dark:border-slate-800 shadow-xl dark:shadow-none overflow-hidden bg-slate-100 dark:bg-slate-700">
                                                                        <img src={`https://ui-avatars.com/api/?name=P${i}&background=random`} alt="P" className="w-full h-full object-cover" />
                                                                    </div>
                                                                ))}
                                                                {trip.available_seats > 0 && (
                                                                    <div className="w-10 h-10 rounded-full border-2 border-dashed border-slate-200 dark:border-slate-700 text-slate-300 dark:text-slate-500 flex items-center justify-center bg-white dark:bg-slate-800 text-[10px] font-black">
                                                                        +{trip.available_seats}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="px-3 py-1 bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-300 rounded-full text-[9px] font-black uppercase tracking-widest tabular-nums">
                                                                {Math.max(0, (trip.total_seats || trip.available_seats || 0) - (trip.available_seats || 0))} / {trip.total_seats || trip.available_seats || 0} Sièges
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-8 text-right">
                                                        <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-slate-400 dark:text-slate-500 group-hover/row:text-brand-green group-hover/row:border-brand-green/20 group-hover/row:shadow-lg transition-all inline-flex items-center justify-center">
                                                            <span className="material-symbols-outlined text-xl">chevron_right</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* Sidebar Column */}
                <motion.div variants={itemVariants} className="space-y-10">
                    {/* Wallet Premium Card */}
                    <div className="bg-slate-900 rounded-[3rem] p-10 relative overflow-hidden shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] group">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-green/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 group-hover:scale-110 transition-transform duration-1000"></div>
                        <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-white/5 rounded-full blur-2xl"></div>

                        <div className="relative z-10 space-y-10">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="text-[10px] font-black text-brand-green uppercase tracking-[0.4em] mb-4">Portefeuille</p>
                                    <h3 className="text-5xl font-black text-white tracking-tighter tabular-nums mb-1">
                                        {totalRevenue.toLocaleString()}
                                    </h3>
                                    <p className="text-sm font-bold text-white/30 uppercase tracking-[0.2em]">Dinar Algérien (DZD)</p>
                                </div>
                                <div className="w-16 h-16 rounded-[1.5rem] bg-white/5 border border-white/10 backdrop-blur-3xl flex items-center justify-center text-brand-green shadow-2xl">
                                    <span className="material-symbols-outlined text-3xl font-black">token</span>
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div className="flex justify-between items-center group/row">
                                    <span className="text-xs font-bold text-white/40 uppercase tracking-widest">Disponible</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-black text-emerald-400">7,250.00</span>
                                        <span className="text-[10px] text-white/20 font-bold">DZD</span>
                                    </div>
                                </div>
                                <div className="w-full h-px bg-white/5"></div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-bold text-white/40 uppercase tracking-widest">En attente</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-black text-white/80">1,200.50</span>
                                        <span className="text-[10px] text-white/20 font-bold">DZD</span>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={() => navigate('/driver/wallet')}
                                className="w-full h-16 bg-brand-green text-white rounded-[1.25rem] text-xs font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-2xl shadow-brand-green/30 flex items-center justify-center gap-3"
                            >
                                <span className="material-symbols-outlined text-lg">account_balance_wallet</span>
                                Retirer les fonds
                            </button>
                        </div>
                    </div>

                    {/* Active Vehicle Card */}
                    <div className="bg-white/70 dark:bg-slate-900/50 backdrop-blur-3xl rounded-[3rem] border border-white dark:border-white/5 shadow-2xl dark:shadow-none p-10 group relative overflow-hidden">
                        <div className="flex justify-between items-center mb-8 relative z-10 w-full">
                            <div>
                                <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">Véhicule Actif</h3>
                                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Primary Drive</p>
                            </div>
                            <button
                                onClick={() => navigate('/driver/vehicles')}
                                className="w-12 h-12 rounded-[1.25rem] bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-brand-green transition-all hover:bg-white dark:hover:bg-slate-700 hover:shadow-xl"
                            >
                                <span className="material-symbols-outlined text-xl">settings_input_composite</span>
                            </button>
                        </div>

                        {primaryVehicle ? (
                            <>
                                <div className="relative rounded-[2.5rem] overflow-hidden bg-slate-950 aspect-[4/3] flex items-center justify-center mb-8 ring-1 ring-slate-100 dark:ring-white/10 shadow-2xl dark:shadow-none group/img">
                                    <img
                                        src={primaryVehicle.imageUrl ? resolveMediaUrl(primaryVehicle.imageUrl) : 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&q=80&w=800'}
                                        alt="Vehicle"
                                        className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover/img:scale-110 transition-transform duration-[2s]"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/20 to-transparent"></div>
                                    <div className="relative z-10 flex flex-col items-center gap-4 text-center mt-auto mb-6">
                                        <div className="px-6 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 shadow-xl">
                                            <span className="text-[11px] font-black text-white tracking-[0.3em] uppercase">{primaryVehicle.licensePlate || 'INCONNU'}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-end justify-between">
                                    <div className="space-y-1">
                                        <h4 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">{primaryVehicle.make} <span className="text-brand-green">{primaryVehicle.model}</span></h4>
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                                {primaryVehicle.color || 'Couleur'}
                                                <span className="w-1 h-1 rounded-full bg-slate-200 dark:bg-slate-600"></span>
                                                {primaryVehicle.year || new Date().getFullYear()}
                                            </span>
                                        </div>
                                    </div>
                                    <div className={cn("flex flex-col items-end gap-2", primaryVehicle.isVerified ? "text-brand-green" : "text-amber-500")}>
                                        <div className={cn("px-4 py-2 rounded-2xl border flex items-center gap-2", 
                                            primaryVehicle.isVerified ? "bg-brand-green/10 border-brand-green/20" : "bg-amber-500/10 border-amber-500/20"
                                        )}>
                                            <span className="material-symbols-outlined text-sm font-black">{primaryVehicle.isVerified ? 'verified' : 'pending'}</span>
                                            <span className="text-[9px] font-black uppercase tracking-widest">{primaryVehicle.isVerified ? 'OK' : 'En attente'}</span>
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="flex flex-col gap-6 items-center justify-center text-center py-10 px-6 rounded-[2.5rem] bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-white/5 border-dashed">
                                <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-500">directions_car</span>
                                </div>
                                <div>
                                    <h4 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">Aucun véhicule principal</h4>
                                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2 max-w-xs mx-auto">Configurez un véhicule principal depuis vos paramètres pour le voir apparaître ici.</p>
                                </div>
                                <button 
                                    onClick={() => navigate('/driver/vehicles')}
                                    className="px-6 py-3 bg-brand-green text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-brand-dark transition-colors"
                                >
                                    Configurer maintenant
                                </button>
                            </div>
                        )}
                    </div>
                </motion.div>
            </div>
        </motion.div>
    );
};

export default DriverDashboard;
