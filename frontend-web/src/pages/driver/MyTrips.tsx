import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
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
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 bg-white/50 backdrop-blur-md rounded-[2.5rem] border border-slate-100 shadow-soft">
                <div className="w-16 h-16 border-4 border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Chargement de vos trajets...</p>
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

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Page Header & Tabs */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Mes Trajets</h1>
                    <p className="text-slate-500 font-medium">Gérez vos publications et vos passagers en temps réel.</p>
                </div>

                <div className="flex items-center bg-white p-1.5 rounded-2xl shadow-soft border border-slate-100 w-fit">
                    {['À venir', 'Terminés', 'Annulés'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={cn(
                                "px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300",
                                activeTab === tab
                                    ? "bg-slate-900 text-white shadow-lg"
                                    : "text-slate-400 hover:text-slate-900"
                            )}
                        >
                            {tab}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
                {filteredTrips.length > 0 ? (
                    filteredTrips.map((trip: any) => (
                        <div
                            key={trip.id}
                            className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-soft hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 group relative overflow-hidden flex flex-col lg:flex-row lg:items-center gap-10"
                        >
                            {/* Decorative line */}
                            <div className={cn(
                                "absolute left-0 top-0 bottom-0 w-2",
                                trip.status === 'completed' ? "bg-blue-500" :
                                    trip.status === 'cancelled' ? "bg-red-500" : "bg-brand-green"
                            )}></div>

                            {/* Date Section */}
                            <div className="lg:w-48 flex flex-col items-center lg:items-start lg:border-r lg:border-slate-50 lg:pr-10">
                                <span className="text-3xl font-black text-slate-900 tracking-tighter mb-2 capitalize">
                                    {DateUtil.format(trip.departure_time, 'EEE dd MMM')}
                                </span>
                                <div className={cn(
                                    "flex items-center gap-2 px-3 py-1.5 rounded-xl font-black text-[10px] uppercase tracking-widest",
                                    trip.status === 'completed' ? "bg-blue-50 text-blue-500" : "bg-green-50 text-brand-green"
                                )}>
                                    <span className="material-symbols-outlined text-sm font-black">schedule</span>
                                    {DateUtil.formatTime(trip.departure_time)}
                                </div>
                            </div>

                            {/* Route Section */}
                            <div className="flex-1">
                                <div className="flex flex-col gap-6 relative">
                                    <div className="absolute left-[11px] top-3 bottom-3 w-[2px] bg-slate-50 border-l border-dashed border-slate-200"></div>

                                    <div className="flex items-center gap-4 relative z-10">
                                        <div className="w-6 h-6 rounded-full bg-white border-2 border-slate-300 flex items-center justify-center">
                                            <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-black text-slate-900 leading-none">{getWilayaName(trip.from_wilaya_id)}</h4>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{trip.from_city}</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 relative z-10">
                                        <div className="w-6 h-6 rounded-full bg-white border-2 border-brand-green flex items-center justify-center">
                                            <div className="w-1.5 h-1.5 rounded-full bg-brand-green animate-pulse"></div>
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-black text-slate-900 leading-none">{getWilayaName(trip.to_wilaya_id)}</h4>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{trip.to_city}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Info Section */}
                            <div className="lg:w-40 flex flex-col gap-4">
                                <div className="flex flex-col gap-1">
                                    <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Remplissage</span>
                                    <div className="flex -space-x-1.5">
                                        {[...Array(Math.max(0, Math.min(3, (trip.total_seats || 0) - (trip.available_seats || 0))))].map((_, i) => (
                                            <img
                                                key={i}
                                                alt="P"
                                                className="w-8 h-8 rounded-full border-2 border-white shadow-sm"
                                                src={`https://ui-avatars.com/api/?name=P${i}&background=random`}
                                            />
                                        ))}
                                        {trip.available_seats > 0 && (
                                            <div className="w-8 h-8 rounded-full bg-slate-50 border-2 border-dashed border-slate-100 flex items-center justify-center text-[10px] font-black text-slate-300">
                                                +{trip.available_seats}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="text-lg font-black text-slate-900 tabular-nums">
                                    {trip.price_per_seat.toLocaleString()} <span className="text-[10px] text-slate-400 font-bold ml-0.5">DZD</span>
                                </div>
                            </div>

                            {/* Actions Section */}
                            <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-center gap-6 lg:pl-10 lg:border-l lg:border-slate-50">
                                <span className={cn(
                                    "px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] border",
                                    trip.status === 'completed' ? "bg-blue-50 text-blue-500 border-blue-100" :
                                        trip.status === 'cancelled' ? "bg-red-50 text-red-500 border-red-100" :
                                            "bg-green-50 text-brand-green border-green-100"
                                )}>
                                    {trip.status === 'active' || trip.status === 'scheduled' ? 'Confirmé' :
                                        trip.status === 'completed' ? 'Éffectué' : 'Annulé'}
                                </span>

                                <button
                                    onClick={() => navigate(`/driver/trips/${trip.id}/manage`)}
                                    className="bg-slate-900 group-hover:bg-brand-green text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-slate-200 hover:shadow-brand-green/20 transition-all flex items-center gap-3 active:scale-95"
                                >
                                    Gérer
                                    <span className="material-symbols-outlined text-sm font-black transition-transform group-hover:translate-x-1">arrow_forward</span>
                                </button>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="flex flex-col items-center text-center py-24 bg-white/50 backdrop-blur-md rounded-[3rem] border border-slate-100 shadow-soft relative overflow-hidden group">
                        <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none group-hover:scale-105 transition-transform duration-1000"></div>
                        <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center mb-8 border border-slate-100 shadow-xl shadow-slate-200/50 group-hover:rotate-6 transition-transform">
                            <span className="material-symbols-outlined text-5xl text-slate-200">trip_origin</span>
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-3">AUCUN TRAJET DISPONIBLE</h3>
                        <p className="text-slate-500 font-medium max-w-sm mx-auto mb-10 leading-relaxed">
                            Il semble que vous n'ayez aucun trajet dans cette catégorie pour le moment.
                        </p>
                        <button
                            onClick={() => navigate('/driver/publish')}
                            className="bg-brand-green text-white px-10 py-5 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-brand-green/20 hover:scale-105 active:scale-95 transition-all"
                        >
                            Publier un nouveau trajet
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MyTrips;
