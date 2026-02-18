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
            <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 bg-white/40 backdrop-blur-2xl rounded-[3rem] border border-white shadow-2xl relative overflow-hidden">
                <div className="absolute inset-0 zellige-pattern opacity-[0.02]"></div>
                <div className="w-20 h-20 border-[6px] border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">Synchronisation de vos trajets...</p>
            </div>
        );
    }

    const getWilayaName = (code: number) => {
        if (!wilayas) return code;
        const wilaya = wilayas.find((w: any) => w.code == code);
        return wilaya ? wilaya.name : code;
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

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-16 pb-20"
        >
            {/* Page Header */}
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-12">
                <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-green animate-pulse"></span>
                        <span className="text-[10px] font-black uppercase tracking-widest px-2">Log de bord</span>
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tighter">Mes Expéditions</h1>
                    <p className="text-xl text-slate-500 font-medium">Suivez vos trajets, gérez vos passagers et optimisez vos revenus.</p>
                </div>

                <div className="flex flex-wrap items-center bg-white/70 backdrop-blur-xl p-2 rounded-[2rem] shadow-2xl border border-white w-fit">
                    {['À venir', 'Terminés', 'Annulés'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={cn(
                                "relative px-8 py-4 rounded-[1.25rem] text-xs font-black uppercase tracking-widest transition-all duration-500 overflow-hidden group",
                                activeTab === tab
                                    ? "bg-slate-900 text-white shadow-xl scale-[1.05] z-10"
                                    : "text-slate-400 hover:text-slate-900"
                            )}
                        >
                            <span className="relative z-10">{tab}</span>
                            {activeTab === tab && (
                                <motion.div layoutId="tab-pill" className="absolute inset-0 bg-slate-900" transition={{ type: 'spring', duration: 0.5 }} />
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {/* Content Area */}
            <div className="grid grid-cols-1 gap-10">
                <AnimatePresence mode="wait">
                    {filteredTrips.length > 0 ? (
                        <div className="grid grid-cols-1 gap-8">
                            {filteredTrips.map((trip: any, index: number) => (
                                <motion.div
                                    key={trip.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="bg-white/70 backdrop-blur-3xl rounded-[3rem] p-10 border border-white shadow-2xl hover:shadow-brand-green/5 transition-all duration-500 group relative flex flex-col xl:flex-row xl:items-center gap-12 overflow-hidden"
                                >
                                    {/* Status Indicator Gradient */}
                                    <div className={cn(
                                        "absolute top-0 left-0 bottom-0 w-2.5",
                                        trip.status === 'completed' ? "bg-emerald-500" :
                                            trip.status === 'cancelled' ? "bg-red-500" : "bg-brand-green"
                                    )}></div>

                                    {/* Time and Date */}
                                    <div className="xl:w-60 space-y-4 xl:border-r xl:border-slate-100 xl:pr-12">
                                        <div className="space-y-1 text-center xl:text-left">
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">Date de départ</p>
                                            <h3 className="text-3xl font-black text-slate-900 tracking-tighter capitalize leading-tight">
                                                {DateUtil.format(trip.departure_time, 'EEEE')}<br />
                                                <span className="text-brand-green">{DateUtil.format(trip.departure_time, 'dd MMMM')}</span>
                                            </h3>
                                        </div>
                                        <div className={cn(
                                            "inline-flex items-center gap-3 px-5 py-2.5 rounded-2xl font-black text-xs tracking-[0.2em] w-full justify-center xl:justify-start",
                                            trip.status === 'completed' ? "bg-emerald-50 text-emerald-600" : "bg-slate-900 text-white shadow-xl"
                                        )}>
                                            <span className="material-symbols-outlined text-lg">schedule</span>
                                            {DateUtil.formatTime(trip.departure_time)}
                                        </div>
                                    </div>

                                    {/* Route Visualizer */}
                                    <div className="flex-1 space-y-8">
                                        <div className="flex flex-col gap-10 relative">
                                            {/* Advanced Route Line */}
                                            <div className="absolute left-[23px] top-6 bottom-6 w-1 border-l-2 border-dashed border-slate-100"></div>

                                            <div className="flex items-center gap-8 relative z-10">
                                                <div className="w-12 h-12 rounded-[1.25rem] bg-slate-50 border-2 border-slate-100 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                                                    <span className="material-symbols-outlined text-slate-400">trip_origin</span>
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Départ</p>
                                                    <h4 className="text-xl font-black text-slate-900 tracking-tight leading-none">{getWilayaName(trip.from_wilaya_id)}</h4>
                                                    <p className="text-xs font-bold text-slate-400 italic">{trip.from_city}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-8 relative z-10">
                                                <div className="w-12 h-12 rounded-[1.25rem] bg-brand-green/10 border-2 border-brand-green/20 flex items-center justify-center shadow-lg shadow-brand-green/10 group-hover:scale-110 transition-transform">
                                                    <span className="material-symbols-outlined text-brand-green font-black">location_on</span>
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-[10px] font-black text-brand-green uppercase tracking-widest leading-none">Destination</p>
                                                    <h4 className="text-xl font-black text-slate-900 tracking-tight leading-none">{getWilayaName(trip.to_wilaya_id)}</h4>
                                                    <p className="text-xs font-bold text-slate-400 italic">{trip.to_city}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Analytics Section */}
                                    <div className="xl:w-56 space-y-8 xl:px-12 xl:border-x xl:border-slate-100">
                                        <div className="space-y-3">
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest text-center xl:text-left">Occupation</p>
                                            <div className="flex items-center justify-center xl:justify-start -space-x-3">
                                                {[...Array(Math.max(0, Math.min(4, (trip.total_seats || 0) - (trip.available_seats || 0))))].map((_, i) => (
                                                    <div key={i} className="w-12 h-12 rounded-full border-[3px] border-white shadow-xl overflow-hidden bg-slate-50 ring-1 ring-slate-100">
                                                        <img
                                                            alt="P"
                                                            className="w-full h-full object-cover"
                                                            src={`https://ui-avatars.com/api/?name=P${i}&background=random`}
                                                        />
                                                    </div>
                                                ))}
                                                {trip.available_seats > 0 && (
                                                    <div className="w-12 h-12 rounded-full bg-slate-50 border-[3px] border-dashed border-slate-200 flex items-center justify-center text-[10px] font-black text-slate-400 shadow-inner">
                                                        +{trip.available_seats}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-center xl:text-left">
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Prix Unitaire</p>
                                            <div className="text-3xl font-black text-slate-900 tabular-nums tracking-tighter">
                                                {trip.price_per_seat.toLocaleString()} <span className="text-xs text-slate-400 font-bold ml-1">DZD</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="xl:w-48 flex flex-row xl:flex-col items-center justify-between xl:justify-center gap-6">
                                        <div className={cn(
                                            "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm",
                                            trip.status === 'completed' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                                trip.status === 'cancelled' ? "bg-red-50 text-red-500 border-red-100" :
                                                    "bg-brand-green text-white border-brand-green shadow-brand-green/20"
                                        )}>
                                            {trip.status === 'active' || trip.status === 'scheduled' ? 'Confirmé' :
                                                trip.status === 'completed' ? 'Éffectué' : 'Annulé'}
                                        </div>

                                        <button
                                            onClick={() => navigate(`/driver/trips/${trip.id}/manage`)}
                                            className="h-16 px-10 bg-slate-950 text-white rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-brand-green transition-all duration-500 group/btn flex items-center gap-4 active:scale-95"
                                        >
                                            Gérer
                                            <span className="material-symbols-outlined text-lg group-hover/btn:translate-x-2 transition-transform">east</span>
                                        </button>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    ) : (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex flex-col items-center text-center py-32 bg-white/50 backdrop-blur-2xl rounded-[4rem] border border-white shadow-2xl relative overflow-hidden group"
                        >
                            <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none group-hover:scale-105 transition-transform duration-1000"></div>
                            <div className="w-32 h-32 bg-white rounded-[3rem] flex items-center justify-center mb-10 shadow-2xl shadow-slate-200 group-hover:rotate-6 transition-transform relative">
                                <span className="material-symbols-outlined text-6xl text-slate-100">travel_explore</span>
                                <div className="absolute -top-4 -right-4 w-12 h-12 bg-brand-green text-white rounded-full flex items-center justify-center font-black animate-bounce">0</div>
                            </div>
                            <h3 className="text-4xl font-black text-slate-900 tracking-tighter mb-4 uppercase">Archive Vidéo</h3>
                            <p className="text-xl text-slate-500 font-medium max-w-sm mx-auto mb-12 leading-relaxed">
                                Aucun trajet ne correspond à cette catégorie. Votre route est libre pour de nouvelles aventures.
                            </p>
                            <button
                                onClick={() => navigate('/driver/publish')}
                                className="h-18 px-12 bg-brand-green text-white rounded-[1.5rem] text-[11px] font-black uppercase tracking-[0.3em] shadow-[0_25px_50px_-12px_rgba(0,166,81,0.5)] hover:scale-105 active:scale-95 transition-all"
                            >
                                Commencer un voyage
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Global Stats Footer */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
                {[
                    { label: 'Total Expéditions', value: stats.total, icon: 'military_tech' },
                    { label: 'À venir', value: stats.upcoming, icon: 'rocket_launch' },
                    { label: 'Courses Validées', value: stats.completed, icon: 'verified' },
                    { label: 'Niveau Pilote', value: 'Elite', icon: 'workspace_premium' }
                ].map((s, i) => (
                    <div key={i} className="bg-white/50 backdrop-blur-xl border border-white p-8 rounded-[2.5rem] shadow-soft flex items-center gap-6">
                        <div className="w-14 h-14 bg-slate-900 text-white rounded-[1.25rem] flex items-center justify-center shadow-lg">
                            <span className="material-symbols-outlined">{s.icon}</span>
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
                            <p className="text-2xl font-black text-slate-900 tracking-tight">{s.value}</p>
                        </div>
                    </div>
                ))}
            </div>
        </motion.div>
    );
};

export default MyTrips;
