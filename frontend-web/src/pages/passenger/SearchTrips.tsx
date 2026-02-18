import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { tripsApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { cn } from '@/utils/cn';

const SearchTrips: React.FC = () => {
    const navigate = useNavigate();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [seats, setSeats] = useState(1);
    const [isSearching, setIsSearching] = useState(false);

    const { data: tripsData, isLoading, refetch } = useQuery({
        queryKey: ['trips-search', from, to, date, seats],
        queryFn: async () => {
            const response = await tripsApi.search({
                from_city: from,
                to_city: to,
                date,
                seats
            });
            return response.data.data;
        },
        enabled: isSearching
    });

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSearching(true);
        refetch();
    };

    const popularDestinations = [
        { from: 'Alger', to: 'Oran', price: '1200', image: 'https://images.unsplash.com/photo-1596464716127-f2a82984de30?auto=format&fit=crop&q=80&w=400' },
        { from: 'Alger', to: 'Constantine', price: '1500', image: 'https://images.unsplash.com/photo-1549417229-aa67d3263c09?auto=format&fit=crop&q=80&w=400' },
        { from: 'Oran', to: 'Tlemcen', price: '800', image: 'https://images.unsplash.com/photo-1578496479914-7ef3b0193be3?auto=format&fit=crop&q=80&w=400' },
    ];

    return (
        <div className="min-h-screen bg-white relative overflow-hidden font-sans text-slate-900 pb-20">
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0 pointer-events-none zellige-pattern opacity-[0.03] h-full w-full"></div>

            <div className="relative z-10 max-w-7xl mx-auto px-6 pt-12">
                {/* Hero Header */}
                <div className="mb-12">
                    <h1 className="text-5xl md:text-6xl font-black text-slate-900 tracking-tight mb-4">
                        Trouver un <span className="text-brand-green">trajet</span>
                    </h1>
                    <p className="text-slate-500 text-lg md:text-xl font-medium max-w-2xl leading-relaxed">
                        Recherchez parmi des centaines de trajets quotidiens partagés par notre communauté de conducteurs vérifiés.
                    </p>
                </div>

                {/* Redesigned Search Bar */}
                <div className="bg-white/70 backdrop-blur-xl p-4 md:p-6 mb-16 rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.05)] border border-white/20">
                    <form onSubmit={handleSearch} className="flex flex-col lg:flex-row items-center gap-4 lg:gap-2">
                        {/* DÉPART */}
                        <div className="flex-1 w-full flex flex-col gap-1.5 px-6 py-3 bg-slate-50/50 rounded-2xl border border-slate-100 hover:border-brand-green/30 transition-all focus-within:border-brand-green/50 focus-within:bg-white focus-within:shadow-sm">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Départ</label>
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-brand-green text-xl">location_on</span>
                                <input
                                    type="text"
                                    placeholder="Choisir ville"
                                    value={from}
                                    onChange={(e) => setFrom(e.target.value)}
                                    className="bg-transparent border-none p-0 focus:ring-0 text-sm font-bold w-full text-slate-800 placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        {/* ARRIVÉE */}
                        <div className="flex-1 w-full flex flex-col gap-1.5 px-6 py-3 bg-slate-50/50 rounded-2xl border border-slate-100 hover:border-brand-green/30 transition-all focus-within:border-brand-green/50 focus-within:bg-white focus-within:shadow-sm">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Arrivée</label>
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-brand-green text-xl">location_on</span>
                                <input
                                    type="text"
                                    placeholder="Choisir ville"
                                    value={to}
                                    onChange={(e) => setTo(e.target.value)}
                                    className="bg-transparent border-none p-0 focus:ring-0 text-sm font-bold w-full text-slate-800 placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        {/* DATE */}
                        <div className="flex-1 w-full flex flex-col gap-1.5 px-6 py-3 bg-slate-50/50 rounded-2xl border border-slate-100 hover:border-brand-green/30 transition-all focus-within:border-brand-green/50 focus-within:bg-white focus-within:shadow-sm">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</label>
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-brand-green text-xl">calendar_month</span>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    className="bg-transparent border-none p-0 focus:ring-0 text-sm font-bold w-full text-slate-800"
                                />
                            </div>
                        </div>

                        {/* PLACES */}
                        <div className="flex-1 w-full flex flex-col gap-1.5 px-6 py-3 bg-slate-50/50 rounded-2xl border border-slate-100 hover:border-brand-green/30 transition-all focus-within:border-brand-green/50 focus-within:bg-white focus-within:shadow-sm">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Places</label>
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-brand-green text-xl">person</span>
                                <select
                                    value={seats}
                                    onChange={(e) => setSeats(parseInt(e.target.value))}
                                    className="bg-transparent border-none p-0 focus:ring-0 text-sm font-bold w-full text-slate-800"
                                >
                                    {[1, 2, 3, 4, 5, 6].map(n => (
                                        <option key={n} value={n}>{n} {n > 1 ? 'Places' : 'Place'}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <button type="submit" className="w-full lg:w-auto bg-brand-green text-white px-10 py-5 rounded-2xl font-black uppercase text-xs tracking-[0.2em] hover:bg-brand-dark transition-all shadow-xl shadow-brand-green/20 flex items-center justify-center gap-3 active:scale-95">
                            <span className="material-symbols-outlined text-lg">search</span>
                            Rechercher
                        </button>
                    </form>
                </div>

                {/* Results or Empty State */}
                {isSearching ? (
                    <div className="space-y-8 animate-fade-in">
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                                Trajets <span className="text-brand-green">Trouvés</span>
                            </h2>
                            <div className="flex gap-4">
                                <Badge variant="primary" className="bg-brand-green/10 text-brand-green border-brand-green/20">
                                    {tripsData?.length || 0} résultats
                                </Badge>
                                <button
                                    onClick={() => setIsSearching(false)}
                                    className="text-xs font-black text-slate-400 uppercase tracking-widest hover:text-brand-green transition-colors flex items-center gap-2"
                                >
                                    <span className="material-symbols-outlined text-sm">arrow_back</span>
                                    Retour
                                </button>
                            </div>
                        </div>

                        {isLoading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {[1, 2, 3, 4].map(i => <div key={i} className="h-64 bg-slate-50 animate-pulse rounded-[2.5rem] border border-slate-100"></div>)}
                            </div>
                        ) : tripsData?.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {tripsData.map((trip: any) => (
                                    <Card key={trip.id} hover className="overflow-hidden border-slate-100 shadow-soft group">
                                        <CardContent className="p-8">
                                            <div className="flex justify-between items-start mb-8">
                                                <div className="flex items-center gap-4">
                                                    <div className="relative">
                                                        <img
                                                            src={trip.driver?.avatar_url || `https://ui-avatars.com/api/?name=${trip.driver?.first_name}+${trip.driver?.last_name}&background=random`}
                                                            className="w-14 h-14 rounded-2xl object-cover ring-4 ring-white shadow-md transition-transform group-hover:scale-105"
                                                            alt="Driver"
                                                        />
                                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-brand-green rounded-full border-2 border-white flex items-center justify-center">
                                                            <span className="material-symbols-outlined text-white text-[10px] font-bold">verified</span>
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-slate-900 text-lg">{trip.driver?.first_name} {trip.driver?.last_name?.[0]}.</p>
                                                        <div className="flex items-center gap-1 mt-1">
                                                            <div className="flex">
                                                                {[1, 2, 3, 4, 5].map((s) => (
                                                                    <span key={s} className="material-symbols-outlined text-orange-400 text-[14px] fill-1">star</span>
                                                                ))}
                                                            </div>
                                                            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">4.8 • Top Chauffeur</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-3xl font-black text-brand-green leading-none">{trip.price} <span className="text-xs uppercase tracking-widest font-bold">DZD</span></p>
                                                    <Badge variant="gray" className="mt-2 bg-slate-100/50 text-slate-500 border-none font-black text-[9px] uppercase tracking-widest">
                                                        {trip.available_seats} places libres
                                                    </Badge>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-8 mb-10 relative">
                                                <div className="absolute left-[50%] top-6 bottom-6 w-px bg-slate-100 border-l border-dashed border-slate-200"></div>

                                                <div className="flex-1 space-y-4">
                                                    <div className="flex items-start gap-4">
                                                        <div className="w-2 h-2 rounded-full border-2 border-brand-green mt-1 bg-white relative z-10"></div>
                                                        <div>
                                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Départ</p>
                                                            <h4 className="text-base font-bold text-slate-900 leading-tight">{trip.from_city}</h4>
                                                            <p className="text-xs font-bold text-brand-green/70 mt-1">{format(new Date(trip.departure_time), 'HH:mm')}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-start gap-4">
                                                        <div className="w-2 h-2 rounded-full bg-brand-green mt-1 relative z-10"></div>
                                                        <div>
                                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Arrivée</p>
                                                            <h4 className="text-base font-bold text-slate-900 leading-tight">{trip.to_city}</h4>
                                                            <p className="text-xs font-bold text-slate-400 mt-1">Arrivée estimée</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex flex-col items-center justify-center gap-1 group-hover:bg-brand-green/5 transition-colors">
                                                    <span className="material-symbols-outlined text-brand-green text-2xl font-black">electric_car</span>
                                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Express</span>
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => navigate(`/passenger/trips/${trip.id}`)}
                                                className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] shadow-xl hover:bg-slate-800 hover:-translate-y-1 transition-all flex items-center justify-center gap-3 group/btn"
                                            >
                                                Réserver ma place
                                                <span className="material-symbols-outlined text-sm group-hover/btn:translate-x-1 transition-transform">arrow_forward</span>
                                            </button>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        ) : (
                            <div className="py-24 bg-slate-50 rounded-[3rem] border border-dashed border-slate-200 text-center flex flex-col items-center p-12">
                                <div className="w-24 h-24 rounded-[2rem] bg-white flex items-center justify-center text-slate-200 shadow-sm mb-8">
                                    <span className="material-symbols-outlined text-6xl">commute</span>
                                </div>
                                <h3 className="text-3xl font-black text-slate-900 mb-3 tracking-tight">Pas encore de trajets...</h3>
                                <p className="text-slate-500 max-w-sm font-medium leading-relaxed">
                                    Nous n'avons trouvé aucun trajet pour ces critères. Essayez d'élargir votre recherche ou de changer de date !
                                </p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="animate-fade-in-up">
                        {/* Empty Search Suggestion */}
                        <div className="py-20 text-center flex flex-col items-center">
                            <div className="w-32 h-32 rounded-[2.5rem] bg-slate-50 flex items-center justify-center text-brand-green mb-8 shadow-inner border border-slate-100/50">
                                <span className="material-symbols-outlined text-6xl font-black !leading-none">rocket_launch</span>
                            </div>
                            <h2 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">Prêt pour l'aventure ?</h2>
                            <p className="text-slate-500 text-lg font-medium max-w-md mx-auto leading-relaxed mb-12">
                                Saisissez votre destination pour découvrir les meilleurs trajets disponibles au meilleur prix.
                            </p>
                        </div>

                        {/* Recent / Popular Quick Tags */}
                        <div className="flex flex-wrap items-center justify-center gap-4 max-w-3xl mx-auto">
                            {['Alger', 'Oran', 'Constantine', 'Tlemcen', 'Annaba', 'Béjaïa'].map(city => (
                                <button
                                    key={city}
                                    onClick={() => {
                                        setTo(city);
                                        setFrom('Alger');
                                    }}
                                    className="px-6 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-400 hover:border-brand-green hover:text-brand-green hover:shadow-md transition-all active:scale-95"
                                >
                                    {city}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SearchTrips;
