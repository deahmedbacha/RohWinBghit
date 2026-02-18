import { useState, useEffect } from 'react';
import DriverLayout from '../../components/layout/DriverLayout';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { driverApi, wilayasApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

import { useAuthStore } from '../../store/authStore';
import { cn } from '@/utils/cn';

const DriverDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const { user } = useAuthStore();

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
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 bg-white/50 backdrop-blur-md rounded-[2.5rem] border border-slate-100 shadow-soft">
                <div className="w-16 h-16 border-4 border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Initialisation du tableau de bord...</p>
            </div>
        );
    }

    const { totalRevenue = 0, totalTrips = 0, completedTrips = 0, avgRating = 4.9, upcomingTrips = [] } = data || {};

    const stats = [
        {
            label: 'Revenu Total',
            value: totalRevenue.toLocaleString(),
            unit: 'DZD',
            icon: 'account_balance_wallet',
            color: 'green',
            trend: '+12% ce mois',
        },
        {
            label: 'Trajets Terminés',
            value: totalTrips,
            unit: 'Trajets',
            icon: 'route',
            color: 'blue',
            trend: 'Score de fiabilité 98%',
        },
        {
            label: 'Note Chauffeur',
            value: avgRating,
            unit: '/ 5.0',
            icon: 'verified',
            color: 'orange',
            trend: '86 avis voyageurs',
        },
    ];

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Page Header */}
            <div>
                <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">
                    Bonjour, <span className="text-brand-green">{user?.firstName}</span> 👋
                </h1>
                <p className="text-slate-500 font-medium">Voici l'aperçu de votre activité aujourd'hui.</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {stats.map((stat, i) => (
                    <div key={i} className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 group relative overflow-hidden">
                        <div className={cn(
                            "absolute top-0 right-0 w-32 h-32 blur-[60px] opacity-10 rounded-full -translate-y-1/2 translate-x-1/2 transition-all group-hover:scale-150 duration-700",
                            stat.color === 'green' ? "bg-brand-green" : stat.color === 'blue' ? "bg-blue-500" : "bg-orange-500"
                        )}></div>

                        <div className={cn(
                            "w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform duration-500",
                            stat.color === 'green' ? "bg-green-50 text-brand-green" :
                                stat.color === 'blue' ? "bg-blue-50 text-blue-500" : "bg-orange-50 text-orange-500"
                        )}>
                            <span className="material-symbols-outlined text-3xl font-bold">{stat.icon}</span>
                        </div>

                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">{stat.label}</p>
                        <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-4 tabular-nums">
                            {stat.value} <span className="text-xs font-bold text-slate-300 ml-1 uppercase">{stat.unit}</span>
                        </h3>

                        <div className={cn(
                            "text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl w-fit flex items-center gap-1.5",
                            stat.color === 'green' ? "bg-green-50 text-brand-green" :
                                stat.color === 'blue' ? "bg-blue-50 text-blue-500" : "bg-orange-50 text-orange-500"
                        )}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
                            {stat.trend}
                        </div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
                {/* Main: Upcoming Trips */}
                <div className="xl:col-span-2">
                    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-soft overflow-hidden group">
                        <div className="p-8 border-b border-slate-50 flex justify-between items-center bg-white/50 backdrop-blur-md">
                            <div>
                                <h3 className="text-xl font-black text-slate-900 tracking-tight">Prochains Départs</h3>
                                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Trajets planifiés</p>
                            </div>
                            <button
                                onClick={() => navigate('/driver/publish')}
                                className="bg-brand-green text-white px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:bg-brand-dark transition-all active:scale-95 flex items-center gap-2"
                            >
                                <span className="material-symbols-outlined text-sm font-black">add_circle</span>
                                Publier
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-slate-50/50">
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Itinéraire</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Date & Heure</th>
                                        <th className="px-8 py-5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Réservations</th>
                                        <th className="px-8 py-5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Statut</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {upcomingTrips.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-8 py-20 text-center">
                                                <div className="flex flex-col items-center gap-4">
                                                    <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-200">
                                                        <span className="material-symbols-outlined text-4xl">calendar_month</span>
                                                    </div>
                                                    <p className="text-sm font-bold text-slate-400 italic">Aucun trajet planifié pour le moment.</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        upcomingTrips.map((trip: any) => (
                                            <tr key={trip.id} className="hover:bg-slate-50/70 transition-colors group/row">
                                                <td className="px-8 py-6">
                                                    <div className="flex items-center gap-4">
                                                        <div className="flex flex-col items-center gap-1 py-1">
                                                            <div className="w-3 h-3 rounded-full border-2 border-slate-300"></div>
                                                            <div className="w-px h-6 bg-slate-100 border-l border-dashed border-slate-300"></div>
                                                            <div className="w-3 h-3 rounded-full bg-brand-green ring-4 ring-green-50"></div>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-black text-slate-900 leading-tight mb-1">{getWilayaName(trip.from_wilaya_id)}</span>
                                                            <span className="text-sm font-black text-brand-green leading-tight">{getWilayaName(trip.to_wilaya_id)}</span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6">
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-black text-slate-900 capitalize tracking-tight">
                                                            {format(new Date(trip.departure_time), 'EEE dd MMM', { locale: fr })}
                                                        </span>
                                                        <span className="text-xs font-bold text-slate-400 uppercase tabular-nums">
                                                            {format(new Date(trip.departure_time), 'HH:mm')}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6">
                                                    <div className="flex flex-col items-center gap-2">
                                                        <div className="flex -space-x-2">
                                                            {[...Array(Math.min(3, trip.total_seats - trip.available_seats))].map((_, i) => (
                                                                <img
                                                                    key={i}
                                                                    alt="Passenger"
                                                                    className="w-8 h-8 rounded-full border-2 border-white shadow-sm"
                                                                    src={`https://ui-avatars.com/api/?name=P${i}&background=random`}
                                                                />
                                                            ))}
                                                            {trip.available_seats > 0 && (
                                                                <div className="w-8 h-8 rounded-full border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-300 bg-white">
                                                                    <span className="material-symbols-outlined text-[10px]">add</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest tabular-nums">
                                                            {trip.total_seats - trip.available_seats} / {trip.total_seats} Sièges
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6">
                                                    <div className="flex justify-center">
                                                        <span className={cn(
                                                            "px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border",
                                                            trip.status === 'active' || trip.status === 'scheduled'
                                                                ? "bg-green-50 text-brand-green border-green-100"
                                                                : "bg-slate-50 text-slate-500 border-slate-100"
                                                        )}>
                                                            {trip.status === 'active' || trip.status === 'scheduled' ? 'Confirmé' : trip.status}
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="p-6 bg-slate-50/50 border-t border-slate-50 text-center">
                            <Link to="/driver/my-trips" className="text-xs font-black text-brand-green uppercase tracking-widest flex items-center justify-center gap-2 hover:gap-4 transition-all group/btn">
                                Voir tout l'historique
                                <span className="material-symbols-outlined text-sm transition-transform group-hover/btn:translate-x-1">arrow_forward</span>
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Sidebar Cards */}
                <div className="space-y-10">
                    {/* Wallet Premium Card */}
                    <div className="bg-slate-900 rounded-[2.5rem] p-8 relative overflow-hidden shadow-2xl shadow-slate-200 group">
                        <div className="absolute top-0 right-0 w-48 h-48 bg-brand-green/20 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 group-hover:scale-125 transition-transform duration-1000"></div>

                        <div className="relative z-10">
                            <div className="flex justify-between items-start mb-8">
                                <div>
                                    <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-2">Compte Chauffeur</p>
                                    <h3 className="text-4xl font-black text-white tracking-tight tabular-nums">
                                        {totalRevenue.toLocaleString()} <span className="text-sm font-bold text-white/40 ml-1 uppercase">DZD</span>
                                    </h3>
                                </div>
                                <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center border border-white/10 backdrop-blur-md">
                                    <span className="material-symbols-outlined text-white text-2xl font-black">payments</span>
                                </div>
                            </div>

                            <div className="space-y-4 mb-8">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest py-3 border-b border-white/5">
                                    <span className="text-white/40">Disponible</span>
                                    <span className="text-brand-green">7,250 DZD</span>
                                </div>
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest py-3 border-b border-white/5">
                                    <span className="text-white/40">En cours</span>
                                    <span className="text-white/80">1,200 DZD</span>
                                </div>
                            </div>

                            <button
                                onClick={() => navigate('/driver/wallet')}
                                className="w-full py-4 rounded-2xl bg-brand-green text-white text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:scale-[1.02] active:scale-95 transition-all"
                            >
                                Gérer les paiements
                            </button>
                        </div>
                    </div>

                    {/* Active Vehicle Card */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-soft p-8 group relative overflow-hidden">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-black text-slate-900 tracking-tight">Véhicule Actif</h3>
                            <button
                                onClick={() => navigate('/driver/vehicles')}
                                className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-brand-green transition-colors"
                            >
                                <span className="material-symbols-outlined text-sm">edit</span>
                            </button>
                        </div>

                        <div className="relative rounded-3xl overflow-hidden bg-slate-50 aspect-[4/3] flex items-center justify-center mb-6 ring-1 ring-slate-100">
                            <span className="material-symbols-outlined text-7xl text-slate-200 group-hover:scale-110 transition-transform duration-700">directions_car</span>
                            <div className="absolute bottom-4 left-4 right-4 bg-white/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-white shadow-sm flex items-center justify-between">
                                <span className="text-[10px] font-black text-slate-900 tracking-wider">00214-121-16</span>
                                <span className="w-2 h-2 rounded-full bg-brand-green"></span>
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <h4 className="text-lg font-black text-slate-900 tracking-tight mb-1">VW Golf 8 R-Line</h4>
                                <span className="bg-brand-green/10 text-brand-green px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-tighter border border-brand-green/10">Vérifié</span>
                            </div>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                Gris Indium
                                <span className="w-1 h-1 rounded-full bg-slate-200"></span>
                                2022
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DriverDashboard;
