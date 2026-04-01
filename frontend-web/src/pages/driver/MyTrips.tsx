import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { tripsApi, wilayasApi } from '../../services/api';
import DateUtil from '../../utils/dateUtil';
import { cn } from '@/utils/cn';

const MyTrips = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('À venir');

    const { data: trips, isLoading: tripsLoading } = useQuery({
        queryKey: ['my-trips'],
        queryFn: async () => {
            const response = await tripsApi.getMyTrips();
            return response.data.data;
        },
    });

    const { data: wilayas } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => {
            const response = await wilayasApi.getAll();
            return response.data.data;
        },
    });

    if (tripsLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 bg-white/40 dark:bg-slate-900/40 backdrop-blur-2xl rounded-[2rem] border border-white/50 dark:border-white/5 shadow-2xl dark:shadow-none relative overflow-hidden">
                <div className="absolute inset-0 zellige-pattern opacity-[0.02]"></div>
                <div className="relative">
                    <div className="w-20 h-20 border-[6px] border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className="material-symbols-outlined text-brand-green animate-pulse">route</span>
                    </div>
                </div>
                <p className="text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em]">Synchronisation de vos trajets...</p>
            </div>
        );
    }

    const getWilayaName = (code: number) => {
        if (!wilayas || !code) return '';
        const wilaya = wilayas.find((w: any) => w.code == code);
        return wilaya ? wilaya.name : code;
    };

    // Helper to safely extract fields from either nested (API formatted) or flat (raw) trip objects
    const getTripField = (trip: any, field: string) => {
        switch (field) {
            case 'fromWilayaId': return trip.from?.wilayaId ?? trip.from_wilaya_id;
            case 'fromCity': return trip.from?.city ?? trip.from_city;
            case 'toWilayaId': return trip.to?.wilayaId ?? trip.to_wilaya_id;
            case 'toCity': return trip.to?.city ?? trip.to_city;
            case 'departureTime': return trip.departure?.time ?? trip.departure_time;
            case 'availableSeats': return trip.seats?.available ?? trip.available_seats ?? 0;
            case 'totalSeats': return trip.seats?.total ?? trip.total_seats ?? 4;
            case 'pricePerSeat': return trip.pricing?.perSeat ?? trip.price_per_seat ?? 0;
            default: return trip[field];
        }
    };

    const filteredTrips = trips?.filter((trip: any) => {
        if (activeTab === 'À venir') return trip.status === 'active' || trip.status === 'scheduled';
        if (activeTab === 'Terminés') return trip.status === 'completed';
        if (activeTab === 'Annulés') return trip.status === 'cancelled';
        return true;
    }) || [];

    const stats = {
        total: trips?.length || 0,
        upcoming: trips?.filter((t: any) => t.status === 'active' || t.status === 'scheduled').length || 0,
        completed: trips?.filter((t: any) => t.status === 'completed').length || 0,
    };

    const tabs = [
        { label: 'À venir', icon: 'rocket_launch', count: stats.upcoming },
        { label: 'Terminés', icon: 'check_circle', count: stats.completed },
        { label: 'Annulés', icon: 'cancel', count: trips?.filter((t: any) => t.status === 'cancelled').length || 0 },
    ];

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.08 }
        }
    };

    const itemVariants = {
        hidden: { y: 30, opacity: 0 },
        visible: { y: 0, opacity: 1, transition: { type: 'spring', stiffness: 100, damping: 15 } }
    };

    return (
        <motion.div
            initial="hidden"
            animate="visible"
            variants={containerVariants}
            className="space-y-10 pb-20"
        >
            {/* Hero Header */}
            <motion.div variants={itemVariants} className="relative">
                <div className="absolute -left-12 -top-12 w-64 h-64 bg-brand-green/5 dark:bg-brand-green/10 blur-[100px] rounded-full pointer-events-none"></div>
                <div className="relative flex flex-col xl:flex-row xl:items-end justify-between gap-8">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3 text-xs font-black text-brand-green uppercase tracking-[0.3em]">
                            <span className="w-8 h-px bg-brand-green/40"></span>
                            Carnet de route
                        </div>
                        <h1 className="text-5xl font-black text-slate-900 dark:text-white tracking-tighter leading-tight">
                            Mes Trajets
                        </h1>
                        <p className="text-lg text-slate-500 dark:text-slate-400 font-medium max-w-xl leading-relaxed">
                            Suivez vos trajets, gérez vos passagers et optimisez vos revenus.
                        </p>
                    </div>

                    {/* Tab Switcher */}
                    <div className="flex items-center bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl p-1.5 rounded-2xl shadow-lg dark:shadow-none border border-white/50 dark:border-white/5 w-fit">
                        {tabs.map((tab) => (
                            <button
                                key={tab.label}
                                onClick={() => setActiveTab(tab.label)}
                                className={cn(
                                    "relative px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 flex items-center gap-2",
                                    activeTab === tab.label
                                        ? "text-white z-10"
                                        : "text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                                )}
                            >
                                <span className="relative z-10 flex items-center gap-2">
                                    <span className="material-symbols-outlined text-sm">{tab.icon}</span>
                                    {tab.label}
                                    {tab.count > 0 && (
                                        <span className={cn(
                                            "px-1.5 py-0.5 rounded-md text-[8px] font-black tabular-nums",
                                            activeTab === tab.label
                                                ? "bg-white/20"
                                                : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                                        )}>
                                            {tab.count}
                                        </span>
                                    )}
                                </span>
                                {activeTab === tab.label && (
                                    <motion.div
                                        layoutId="tab-pill-trips"
                                        className="absolute inset-0 bg-gradient-to-r from-brand-green to-emerald-600 rounded-xl shadow-lg shadow-brand-green/20"
                                        transition={{ type: 'spring', duration: 0.5 }}
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            </motion.div>

            {/* Stats Strip */}
            <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Total', value: stats.total, icon: 'military_tech', color: 'from-violet-500/10 to-violet-500/5 dark:from-violet-500/20 dark:to-violet-500/5', iconColor: 'bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400' },
                    { label: 'À venir', value: stats.upcoming, icon: 'rocket_launch', color: 'from-brand-green/10 to-brand-green/5 dark:from-brand-green/20 dark:to-brand-green/5', iconColor: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' },
                    { label: 'Terminés', value: stats.completed, icon: 'verified', color: 'from-blue-500/10 to-blue-500/5 dark:from-blue-500/20 dark:to-blue-500/5', iconColor: 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400' },
                    { label: 'Niveau', value: 'Elite', icon: 'workspace_premium', color: 'from-amber-500/10 to-amber-500/5 dark:from-amber-500/20 dark:to-amber-500/5', iconColor: 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400' }
                ].map((s, i) => (
                    <div key={i} className={cn(
                        "bg-gradient-to-br backdrop-blur-xl border border-white/50 dark:border-white/5 p-5 rounded-2xl shadow-sm dark:shadow-none flex items-center gap-4 group hover:scale-[1.02] transition-transform duration-300",
                        s.color
                    )}>
                        <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform", s.iconColor)}>
                            <span className="material-symbols-outlined text-lg">{s.icon}</span>
                        </div>
                        <div className="min-w-0">
                            <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{s.label}</p>
                            <p className="text-xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">{s.value}</p>
                        </div>
                    </div>
                ))}
            </motion.div>

            {/* Trip Cards */}
            <div className="space-y-5">
                <AnimatePresence mode="wait">
                    {filteredTrips.length > 0 ? (
                        <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="space-y-5"
                        >
                            {filteredTrips.map((trip: any, index: number) => {
                                const fromWilayaId = getTripField(trip, 'fromWilayaId');
                                const fromCity = getTripField(trip, 'fromCity');
                                const toWilayaId = getTripField(trip, 'toWilayaId');
                                const toCity = getTripField(trip, 'toCity');
                                const departureTime = getTripField(trip, 'departureTime');
                                const availableSeats = getTripField(trip, 'availableSeats');
                                const totalSeats = getTripField(trip, 'totalSeats');
                                const pricePerSeat = getTripField(trip, 'pricePerSeat');

                                return (
                                <motion.div
                                    key={trip.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.06 }}
                                    onClick={() => navigate(`/driver/trips/${trip.id}/manage`)}
                                    className="group cursor-pointer relative"
                                >
                                    <div className={cn(
                                        "relative bg-white/70 dark:bg-slate-800/50 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-white/5 shadow-lg dark:shadow-none overflow-hidden",
                                        "hover:shadow-xl dark:hover:shadow-brand-green/5 hover:border-brand-green/20 dark:hover:border-brand-green/20 transition-all duration-500",
                                        "hover:-translate-y-1"
                                    )}>
                                        {/* Glow effect on hover */}
                                        <div className="absolute inset-0 bg-gradient-to-r from-brand-green/0 via-brand-green/5 to-brand-green/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>

                                        {/* Status Accent */}
                                        <div className={cn(
                                            "absolute top-0 left-0 bottom-0 w-1 rounded-l-2xl",
                                            trip.status === 'completed' ? "bg-gradient-to-b from-emerald-400 to-emerald-600" :
                                                trip.status === 'cancelled' ? "bg-gradient-to-b from-red-400 to-red-600" :
                                                    "bg-gradient-to-b from-brand-green to-emerald-600"
                                        )}></div>

                                        <div className="p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-10">
                                            {/* Date Block */}
                                            <div className="lg:w-44 shrink-0">
                                                <div className="flex lg:flex-col items-center lg:items-start gap-4 lg:gap-2">
                                                    <div className={cn(
                                                        "w-14 h-14 lg:w-16 lg:h-16 rounded-2xl flex flex-col items-center justify-center shrink-0 shadow-sm",
                                                        trip.status === 'completed'
                                                            ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                                            : trip.status === 'cancelled'
                                                                ? "bg-red-50 dark:bg-red-500/10 text-red-500 dark:text-red-400"
                                                                : "bg-brand-green/10 dark:bg-brand-green/15 text-brand-green"
                                                    )}>
                                                        <span className="text-lg lg:text-xl font-black leading-none tabular-nums">
                                                            {departureTime ? DateUtil.format(departureTime, 'dd') : '--'}
                                                        </span>
                                                        <span className="text-[8px] font-black uppercase tracking-wider leading-none mt-0.5">
                                                            {departureTime ? DateUtil.format(departureTime, 'MMM') : '---'}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-black text-slate-900 dark:text-white capitalize tracking-tight">
                                                            {departureTime ? DateUtil.format(departureTime, 'EEEE') : '--'}
                                                        </p>
                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                            <span className="material-symbols-outlined text-xs text-slate-400 dark:text-slate-500">schedule</span>
                                                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 tabular-nums">
                                                                {departureTime ? DateUtil.formatTime(departureTime) : '--:--'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Separator */}
                                            <div className="hidden lg:block w-px h-16 bg-slate-100 dark:bg-white/5"></div>

                                            {/* Route */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-start gap-4">
                                                    {/* Route Line */}
                                                    <div className="flex flex-col items-center gap-0.5 pt-1 shrink-0">
                                                        <div className="w-3 h-3 rounded-full border-[2.5px] border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></div>
                                                        <div className="w-0.5 h-8 bg-gradient-to-b from-slate-200 dark:from-slate-600 via-brand-green/30 to-brand-green/50"></div>
                                                        <div className="w-3 h-3 rounded-full bg-brand-green shadow-md shadow-brand-green/20"></div>
                                                    </div>
                                                    {/* Route Names */}
                                                    <div className="flex flex-col gap-5 min-w-0">
                                                        <div>
                                                            <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">Départ</p>
                                                            <h4 className="text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                                                                {getWilayaName(fromWilayaId) || fromCity || 'Non défini'}
                                                            </h4>
                                                            {fromCity && <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 truncate">{fromCity}</p>}
                                                        </div>
                                                        <div>
                                                            <p className="text-[9px] font-bold text-brand-green uppercase tracking-widest mb-0.5">Destination</p>
                                                            <h4 className="text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                                                                {getWilayaName(toWilayaId) || toCity || 'Non défini'}
                                                            </h4>
                                                            {toCity && <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 truncate">{toCity}</p>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Separator */}
                                            <div className="hidden lg:block w-px h-16 bg-slate-100 dark:bg-white/5"></div>

                                            {/* Seats + Price */}
                                            <div className="flex lg:flex-col items-center lg:items-start gap-6 lg:gap-4 lg:w-40 shrink-0">
                                                <div>
                                                    <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Sièges</p>
                                                    <div className="flex items-center gap-1.5">
                                                        {[...Array(totalSeats || 4)].map((_, i) => {
                                                            const booked = Math.max(0, (totalSeats || 0) - (availableSeats || 0));
                                                            const isBooked = i < booked;
                                                            return (
                                                                <div
                                                                    key={i}
                                                                    className={cn(
                                                                        "w-7 h-7 rounded-lg flex items-center justify-center transition-all",
                                                                        isBooked
                                                                            ? "bg-brand-green/15 dark:bg-brand-green/20 text-brand-green ring-1 ring-brand-green/20"
                                                                            : "bg-slate-100 dark:bg-slate-700/50 text-slate-300 dark:text-slate-500 ring-1 ring-slate-200/50 dark:ring-slate-600/30"
                                                                    )}
                                                                >
                                                                    <span className="material-symbols-outlined text-xs">{isBooked ? 'person' : 'person_outline'}</span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                                <div>
                                                    <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">Prix</p>
                                                    <div className="flex items-baseline gap-1">
                                                        <span className="text-xl font-black text-slate-900 dark:text-white tabular-nums tracking-tighter">
                                                            {(pricePerSeat || 0).toLocaleString()}
                                                        </span>
                                                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">DZD</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Separator */}
                                            <div className="hidden lg:block w-px h-16 bg-slate-100 dark:bg-white/5"></div>

                                            {/* Status + Action */}
                                            <div className="flex lg:flex-col items-center gap-3 lg:w-32 shrink-0">
                                                <div className={cn(
                                                    "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5",
                                                    trip.status === 'completed'
                                                        ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-200/50 dark:ring-emerald-500/20"
                                                        : trip.status === 'cancelled'
                                                            ? "bg-red-50 dark:bg-red-500/10 text-red-500 dark:text-red-400 ring-1 ring-red-200/50 dark:ring-red-500/20"
                                                            : "bg-brand-green/10 dark:bg-brand-green/15 text-brand-green ring-1 ring-brand-green/20"
                                                )}>
                                                    <span className="material-symbols-outlined text-xs">
                                                        {trip.status === 'completed' ? 'check_circle' : trip.status === 'cancelled' ? 'cancel' : 'verified'}
                                                    </span>
                                                    {trip.status === 'active' || trip.status === 'scheduled' ? 'Actif' :
                                                        trip.status === 'completed' ? 'Terminé' : 'Annulé'}
                                                </div>

                                                <button
                                                    onClick={(e) => { e.stopPropagation(); navigate(`/driver/trips/${trip.id}/manage`); }}
                                                    className={cn(
                                                        "h-10 px-5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all duration-300 active:scale-95",
                                                        "bg-slate-900 dark:bg-white text-white dark:text-slate-900",
                                                        "hover:bg-brand-green dark:hover:bg-brand-green dark:hover:text-white",
                                                        "shadow-md hover:shadow-lg"
                                                    )}
                                                >
                                                    Gérer
                                                    <span className="material-symbols-outlined text-sm group-hover:translate-x-1 transition-transform">arrow_forward</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                                );
                            })}
                        </motion.div>
                    ) : (
                        <motion.div
                            key="empty"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="flex flex-col items-center text-center py-24 bg-white/50 dark:bg-slate-800/30 backdrop-blur-2xl rounded-3xl border border-white/50 dark:border-white/5 shadow-lg dark:shadow-none relative overflow-hidden group"
                        >
                            <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none group-hover:scale-105 transition-transform duration-1000"></div>
                            <div className="relative mb-8">
                                <div className="w-24 h-24 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center shadow-inner group-hover:rotate-6 transition-transform">
                                    <span className="material-symbols-outlined text-5xl text-slate-300 dark:text-slate-600">travel_explore</span>
                                </div>
                                <div className="absolute -top-2 -right-2 w-8 h-8 bg-brand-green text-white rounded-full flex items-center justify-center text-xs font-black animate-bounce shadow-lg shadow-brand-green/30">0</div>
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter mb-2">Aucun trajet</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium max-w-sm mx-auto mb-8 leading-relaxed">
                                Aucun trajet ne correspond à cette catégorie. Votre route est libre pour de nouvelles aventures.
                            </p>
                            <button
                                onClick={() => navigate('/driver/publish')}
                                className="h-12 px-8 bg-brand-green text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-brand-green/30 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
                            >
                                <span className="material-symbols-outlined text-sm">add</span>
                                Publier un trajet
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
};

export default MyTrips;
