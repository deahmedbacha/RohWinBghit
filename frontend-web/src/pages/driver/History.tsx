import React, { useState } from 'react';
import DriverLayout from '../../components/layout/DriverLayout';
import {
    Search,
    Download,
    ChevronRight,
    CheckCircle2,
    MapPin,
    Users,
    Info,
    Loader2
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { tripsApi, driverApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

import { cn } from '@/utils/cn';

const TripHistory: React.FC = () => {
    const [selectedTripId, setSelectedTripId] = useState<string | null>(null);

    const { data: historyData, isLoading: isLoadingHistory } = useQuery({
        queryKey: ['trip-history'],
        queryFn: async () => {
            const response = await tripsApi.getMyTrips({ limit: 50 });
            return response.data.data;
        }
    });

    const { data: stats } = useQuery({
        queryKey: ['driver-stats'],
        queryFn: async () => {
            const response = await driverApi.getStats();
            return response.data.data;
        }
    });

    const trips = historyData?.trips || [];
    const selectedTrip = trips.find((t: any) => t.id === selectedTripId) || trips[0];

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Historique des trajets</h1>
                    <p className="text-slate-500 font-medium">Consultez et gérez vos trajets passés avec précision.</p>
                </div>
                <button className="bg-brand-green text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3">
                    <Download size={18} />
                    Exporter relevés
                </button>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft hover:shadow-2xl transition-all duration-500 group">
                    <div className="w-12 h-12 rounded-2xl bg-green-50 text-brand-green flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <CheckCircle2 size={24} />
                    </div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Trajets Terminés</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-2 tabular-nums">
                        {stats?.totalTrips || trips.length}
                    </h3>
                    <div className="text-[10px] text-brand-green font-black uppercase tracking-wider bg-green-50 px-2 py-1 rounded-lg w-fit">
                        +12% vs mois dernier
                    </div>
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft hover:shadow-2xl transition-all duration-500 group">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <Download size={24} />
                    </div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Revenus Totaux</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-2 tabular-nums">
                        {stats?.totalRevenue || '0'} <span className="text-xs font-bold text-slate-300 ml-1 uppercase">DZD</span>
                    </h3>
                    <div className="text-[10px] text-blue-500 font-black uppercase tracking-wider bg-blue-50 px-2 py-1 rounded-lg w-fit">
                        Top 5% Chauffeurs
                    </div>
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft hover:shadow-2xl transition-all duration-500 group">
                    <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <Users size={24} />
                    </div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Note Moyenne</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-4 tabular-nums">
                        {stats?.avgRating || '0.0'}
                    </h3>
                    <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <div key={star} className={cn(
                                "w-2 h-2 rounded-full",
                                star <= Math.floor(stats?.avgRating || 0) ? "bg-orange-400" : "bg-slate-100"
                            )} />
                        ))}
                    </div>
                </div>
            </div>

            {/* Main Content: Table and Detail Panel */}
            <div className="flex flex-col lg:flex-row gap-10">
                {/* Trips List Table */}
                <div className="flex-1 bg-white rounded-[2.5rem] border border-slate-100 shadow-soft overflow-hidden h-fit">
                    <div className="p-8 border-b border-slate-50 flex items-center gap-6 bg-slate-50/30">
                        <div className="flex-1 relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input
                                className="w-full pl-12 pr-6 py-4 bg-white border border-slate-100 rounded-2xl text-xs font-bold placeholder:text-slate-300 focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all"
                                placeholder="Rechercher une ville..."
                                type="text"
                            />
                        </div>
                        <select className="bg-white border border-slate-100 rounded-2xl px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500 focus:ring-2 focus:ring-brand-green/20 outline-none appearance-none">
                            <option>30 derniers jours</option>
                            <option>3 derniers mois</option>
                        </select>
                    </div>

                    <div className="overflow-x-auto">
                        {isLoadingHistory ? (
                            <div className="py-32 flex flex-col items-center gap-6">
                                <Loader2 className="animate-spin text-brand-green" size={48} />
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Récupération des données...</p>
                            </div>
                        ) : trips.length === 0 ? (
                            <div className="py-32 text-center">
                                <p className="text-sm font-bold text-slate-400 italic">Aucun trajet trouvé dans l'historique.</p>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-slate-50/30">
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Départ / Arrivée</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Date & Heure</th>
                                        <th className="px-8 py-5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Places</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Recettes</th>
                                        <th className="px-8 py-5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Statut</th>
                                        <th className="px-8 py-5"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {trips.map((trip: any) => (
                                        <tr
                                            key={trip.id}
                                            onClick={() => setSelectedTripId(trip.id)}
                                            className={cn(
                                                "cursor-pointer transition-all duration-300 group/row",
                                                selectedTripId === trip.id ? "bg-brand-green/5" : "hover:bg-slate-50/50"
                                            )}
                                        >
                                            <td className="px-8 py-6">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-slate-900 leading-tight mb-1">{trip.from_city}</span>
                                                    <span className="text-sm font-black text-brand-green leading-tight">{trip.to_city}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-slate-900 tabular-nums">
                                                        {format(new Date(trip.departure_time), 'dd MMM yyyy', { locale: fr })}
                                                    </span>
                                                    <span className="text-xs font-bold text-slate-400 uppercase tabular-nums">
                                                        {format(new Date(trip.departure_time), 'HH:mm')}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-slate-50 text-slate-900 text-xs font-black tabular-nums border border-slate-100">
                                                    {trip.total_seats - trip.available_seats}/{trip.total_seats}
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <span className="text-sm font-black text-slate-900 tabular-nums">
                                                    {(trip.total_seats - trip.available_seats) * trip.price_per_seat} <span className="text-[10px] text-slate-400">DZD</span>
                                                </span>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <span className={cn(
                                                    "px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border",
                                                    trip.status === 'completed'
                                                        ? "bg-green-50 text-brand-green border-green-100"
                                                        : trip.status === 'cancelled'
                                                            ? "bg-red-50 text-red-500 border-red-100"
                                                            : "bg-blue-50 text-blue-500 border-blue-100"
                                                )}>
                                                    {trip.status === 'completed' ? 'Éffectué' : trip.status === 'cancelled' ? 'Annulé' : 'En cours'}
                                                </span>
                                            </td>
                                            <td className="px-8 py-6 text-right">
                                                <ChevronRight className={cn(
                                                    "text-slate-300 transition-all duration-300 group-hover/row:translate-x-1 group-hover/row:text-brand-green",
                                                    selectedTripId === trip.id && "translate-x-1 text-brand-green"
                                                )} size={24} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Detail Panel */}
                <div className="w-full lg:w-[450px]">
                    {selectedTrip ? (
                        <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200 overflow-hidden sticky top-32 animate-in slide-in-from-right-4 duration-500">
                            <div className="bg-slate-900 p-10 text-white relative">
                                <div className="absolute top-0 right-0 w-48 h-48 bg-brand-green/10 blur-[80px] -translate-y-1/2 translate-x-1/2"></div>
                                <div className="relative z-10">
                                    <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] mb-4">Résumé du trajet</p>
                                    <h3 className="text-2xl font-black tracking-tight leading-tight mb-2">
                                        {selectedTrip.from_city} <span className="text-brand-green mx-2">→</span> {selectedTrip.to_city}
                                    </h3>
                                    <span className="inline-block px-3 py-1 bg-white/10 rounded-lg text-[10px] font-black tracking-widest uppercase text-white/60">
                                        REF: #{selectedTrip.id.split('-')[0]}
                                    </span>
                                </div>
                            </div>

                            <div className="p-10 space-y-10">
                                {/* Route Steps */}
                                <div className="flex gap-6">
                                    <div className="flex flex-col items-center">
                                        <div className="w-6 h-6 rounded-full bg-slate-900 flex items-center justify-center ring-4 ring-slate-50">
                                            <div className="w-2 h-2 rounded-full bg-brand-green"></div>
                                        </div>
                                        <div className="w-[2px] flex-1 bg-slate-50 my-2"></div>
                                        <div className="w-6 h-6 rounded-full border-2 border-slate-900 flex items-center justify-center bg-white">
                                            <div className="w-2 h-2 rounded-full bg-slate-900"></div>
                                        </div>
                                    </div>
                                    <div className="flex-1 space-y-8 py-0.5">
                                        <div>
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Point de départ</p>
                                            <p className="text-sm font-black text-slate-900">{selectedTrip.from_city}</p>
                                            <p className="text-[11px] font-bold text-slate-400 tabular-nums">
                                                Départ à {format(new Date(selectedTrip.departure_time), 'HH:mm')}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Destination</p>
                                            <p className="text-sm font-black text-slate-900">{selectedTrip.to_city}</p>
                                            <p className="text-[11px] font-bold text-slate-400 tabular-nums">Durée estimée ~ 2h 30m</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Financial Breakdown */}
                                <div className="space-y-6 pt-10 border-t border-slate-50">
                                    <div className="flex justify-between items-center">
                                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Détails Financiers</h4>
                                        <span className="text-[9px] font-black uppercase tracking-tighter bg-green-50 text-brand-green px-2 py-1 rounded-lg">Paiement Validé</span>
                                    </div>
                                    <div className="bg-slate-50/50 rounded-3xl p-8 space-y-4 border border-slate-50">
                                        <div className="flex justify-between text-xs font-bold text-slate-500">
                                            <span>Gain Brut</span>
                                            <span className="text-slate-900 tabular-nums">{(selectedTrip.total_seats - selectedTrip.available_seats) * selectedTrip.price_per_seat} DZD</span>
                                        </div>
                                        <div className="flex justify-between text-xs font-bold text-red-400/80">
                                            <span>Frais RohWin (5%)</span>
                                            <span className="tabular-nums">-{((selectedTrip.total_seats - selectedTrip.available_seats) * selectedTrip.price_per_seat * 0.05).toFixed(0)} DZD</span>
                                        </div>
                                        <div className="pt-6 mt-6 border-t border-slate-100 flex justify-between items-baseline">
                                            <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Gain Net</span>
                                            <span className="text-3xl font-black text-slate-900 tabular-nums">
                                                {((selectedTrip.total_seats - selectedTrip.available_seats) * selectedTrip.price_per_seat * 0.95).toFixed(0)} <span className="text-sm text-slate-400 ml-1">DZD</span>
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <button className="w-full py-5 rounded-2xl border-2 border-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center justify-center gap-3">
                                    <Info size={16} />
                                    Signaler une anomalie
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="h-[600px] border-4 border-dashed border-slate-50 rounded-[3rem] flex flex-col items-center justify-center p-20 text-center gap-6">
                            <div className="w-20 h-20 rounded-full bg-slate-50 flex items-center justify-center text-slate-100">
                                <span className="material-symbols-outlined text-5xl">manage_search</span>
                            </div>
                            <p className="text-sm font-bold text-slate-300 italic">Sélectionnez un trajet pour visualiser les performances détaillées.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TripHistory;
