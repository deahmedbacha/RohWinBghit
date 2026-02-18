import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { tripsApi, wilayasApi } from '../../services/api';
import { motion, AnimatePresence } from 'framer-motion';

const Results = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [sortBy, setSortBy] = useState('earliest');

    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const date = searchParams.get('date');
    const seats = searchParams.get('seats');

    const [searchFilters, setSearchFilters] = useState({
        fromWilayaId: from || '',
        toWilayaId: to || '',
        date: date || '',
        seats: seats ? parseInt(seats) : 1
    });

    // Update form when URL params change (e.g. navigation)
    useEffect(() => {
        setSearchFilters({
            fromWilayaId: from || '',
            toWilayaId: to || '',
            date: date || '',
            seats: seats ? parseInt(seats) : 1
        });
    }, [from, to, date, seats]);

    const { data: results, isLoading } = useQuery({
        queryKey: ['trips-results', from, to, date, seats],
        queryFn: async () => {
            const response = await tripsApi.search({
                fromWilayaId: from ? parseInt(from) : undefined,
                toWilayaId: to ? parseInt(to) : undefined,
                date: date || undefined,
                seats: seats ? parseInt(seats) : undefined
            });
            return response.data.data;
        }
    });

    const { data: wilayas } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => {
            const response = await wilayasApi.getAll();
            return response.data.data;
        }
    });

    const getWilayaName = (code: string | number | null) => {
        if (!code) return '---';
        return wilayas?.find((w: any) => w.code === parseInt(code.toString()))?.name || code;
    };

    return (
        <div className="min-h-screen bg-white pb-20 font-sans text-slate-800">
            {/* Quick Search Header */}
            <div className="bg-white border-b border-slate-200 sticky top-20 z-40 transition-all shadow-sm">
                <div className="max-w-7xl mx-auto px-6 py-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            const params = new URLSearchParams();
                            if (searchFilters.fromWilayaId) params.append('from', searchFilters.fromWilayaId);
                            if (searchFilters.toWilayaId) params.append('to', searchFilters.toWilayaId);
                            if (searchFilters.date) params.append('date', searchFilters.date);
                            if (searchFilters.seats) params.append('seats', searchFilters.seats.toString());
                            navigate(`/trips/results?${params.toString()}`);
                        }}
                        className="flex flex-col lg:flex-row items-center gap-4"
                    >
                        <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {/* Departure */}
                            <div className="relative group">
                                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-brand-green transition-colors pointer-events-none text-base">location_on</span>
                                <div className="absolute top-2 left-10 text-[8px] font-bold text-slate-400 uppercase tracking-widest pointer-events-none">Départ</div>
                                <select
                                    value={searchFilters.fromWilayaId}
                                    onChange={(e) => setSearchFilters({ ...searchFilters, fromWilayaId: e.target.value })}
                                    className="w-full h-14 pl-10 pr-8 bg-slate-50 border-none rounded-2xl text-[11px] font-bold text-slate-900 uppercase tracking-wider focus:ring-2 focus:ring-brand-green/20 outline-none pt-4 transition-all appearance-none cursor-pointer hover:bg-slate-100"
                                >
                                    <option value="">Sélectionner</option>
                                    {wilayas?.map((w: any) => (
                                        <option key={w.code} value={w.code}>{w.code} - {w.name}</option>
                                    ))}
                                </select>
                                <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-sm">expand_more</span>
                            </div>

                            {/* Destination */}
                            <div className="relative group">
                                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-brand-green transition-colors pointer-events-none text-base">near_me</span>
                                <div className="absolute top-2 left-10 text-[8px] font-bold text-slate-400 uppercase tracking-widest pointer-events-none">Destination</div>
                                <select
                                    value={searchFilters.toWilayaId}
                                    onChange={(e) => setSearchFilters({ ...searchFilters, toWilayaId: e.target.value })}
                                    className="w-full h-14 pl-10 pr-8 bg-slate-50 border-none rounded-2xl text-[11px] font-bold text-slate-900 uppercase tracking-wider focus:ring-2 focus:ring-brand-green/20 outline-none pt-4 transition-all appearance-none cursor-pointer hover:bg-slate-100"
                                >
                                    <option value="">Sélectionner</option>
                                    {wilayas?.map((w: any) => (
                                        <option key={w.code} value={w.code}>{w.code} - {w.name}</option>
                                    ))}
                                </select>
                                <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-sm">expand_more</span>
                            </div>

                            {/* Date */}
                            <div className="relative group">
                                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-brand-green transition-colors pointer-events-none text-base">calendar_today</span>
                                <div className="absolute top-2 left-10 text-[8px] font-bold text-slate-400 uppercase tracking-widest pointer-events-none">Date</div>
                                <input
                                    type="date"
                                    value={searchFilters.date}
                                    onChange={(e) => setSearchFilters({ ...searchFilters, date: e.target.value })}
                                    className="w-full h-14 pl-10 pr-4 bg-slate-50 border-none rounded-2xl text-[11px] font-bold text-slate-900 uppercase tracking-wider focus:ring-2 focus:ring-brand-green/20 outline-none pt-4 transition-all hover:bg-slate-100"
                                />
                            </div>

                            {/* Seats */}
                            <div className="relative group">
                                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-brand-green transition-colors pointer-events-none text-base">group</span>
                                <div className="absolute top-2 left-10 text-[8px] font-bold text-slate-400 uppercase tracking-widest pointer-events-none">Passagers</div>
                                <select
                                    value={searchFilters.seats}
                                    onChange={(e) => setSearchFilters({ ...searchFilters, seats: parseInt(e.target.value) })}
                                    className="w-full h-14 pl-10 pr-8 bg-slate-50 border-none rounded-2xl text-[11px] font-bold text-slate-900 uppercase tracking-wider focus:ring-2 focus:ring-brand-green/20 outline-none pt-4 transition-all appearance-none cursor-pointer hover:bg-slate-100"
                                >
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map(num => (
                                        <option key={num} value={num}>{num} Place{num > 1 ? 's' : ''}</option>
                                    ))}
                                </select>
                                <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-sm">expand_more</span>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="w-full lg:w-auto bg-brand-green text-white h-14 px-8 rounded-2xl font-bold text-[10px] uppercase tracking-widest flex items-center justify-center gap-3 transition-all hover:bg-brand-dark active:scale-95 shadow-lg shadow-brand-green/20"
                        >
                            <span className="material-symbols-outlined text-base">search</span>
                            <span>Rechercher</span>
                        </button>
                    </form>
                </div>
            </div>

            <main className="max-w-7xl mx-auto px-6 py-12 flex flex-col lg:grid lg:grid-cols-[280px,1fr] gap-12">
                {/* Filters Sidebar */}
                <aside className="hidden lg:block space-y-10">
                    <div>
                        <h3 className="text-xl font-extrabold text-slate-900 tracking-tight uppercase mb-8">Filtres</h3>
                        <div className="space-y-10">
                            {/* Price Range */}
                            <div className="space-y-4">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                    <span className="material-symbols-outlined text-brand-green text-sm">payments</span> Prix Max (DZD)
                                </p>
                                <input type="range" className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-green" />
                                <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase">
                                    <span>200 DZD</span>
                                    <span>5000 DZD</span>
                                </div>
                            </div>

                            {/* Departure Time */}
                            <div className="space-y-4">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                    <span className="material-symbols-outlined text-brand-green text-sm">schedule</span> Heure de départ
                                </p>
                                <div className="flex flex-col gap-2">
                                    {['Matin', 'Après-midi', 'Soir'].map((time) => (
                                        <label key={time} className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-2xl cursor-pointer group transition-all">
                                            <input type="checkbox" className="w-5 h-5 rounded-lg border-slate-200 text-brand-green focus:ring-brand-green/20 bg-white checked:bg-brand-green checked:border-transparent transition-colors" />
                                            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider group-hover:text-brand-green transition-colors">{time}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Options */}
                            <div className="space-y-4">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                    <span className="material-symbols-outlined text-brand-green text-sm">tune</span> Équipements
                                </p>
                                <div className="flex flex-col gap-2">
                                    {['Climatisation', 'Non-fumeur', 'Musique', 'Animaux autorisés'].map((item) => (
                                        <label key={item} className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-2xl cursor-pointer group transition-all">
                                            <input type="checkbox" className="w-5 h-5 rounded-lg border-slate-200 text-brand-green focus:ring-brand-green/20 bg-white checked:bg-brand-green checked:border-transparent transition-colors" />
                                            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider group-hover:text-brand-green transition-colors">{item}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                    <button className="text-[10px] font-bold text-brand-green uppercase tracking-widest pl-3 hover:underline">Réinitialiser les filtres</button>
                </aside>

                {/* Listing Section */}
                <section className="space-y-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-slate-100">
                        <div>
                            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                                {isLoading ? 'Recherche...' : `${results?.length || 0} trajets disponibles`}
                            </h1>
                            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mt-2">
                                {getWilayaName(from || '')} → {getWilayaName(to || '')}
                            </p>
                        </div>
                        <div className="flex items-center gap-4">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Trier par :</span>
                            <div className="relative group">
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    className="appearance-none bg-white border border-slate-200 rounded-2xl px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-900 outline-none focus:ring-4 focus:ring-brand-green/5 cursor-pointer pr-12 hover:border-brand-green transition-colors"
                                >
                                    <option value="earliest">DÉPART PLUS TÔT</option>
                                    <option value="cheapest">MOINS CHER</option>
                                    <option value="rating">MEILLEUR NOTE</option>
                                </select>
                                <span className="material-symbols-outlined absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-sm">expand_more</span>
                            </div>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="py-40 flex flex-col items-center gap-8">
                            <div className="w-16 h-16 border-4 border-brand-green/20 border-t-brand-green rounded-full animate-spin"></div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em] animate-pulse">Recherche des meilleurs trajets...</p>
                        </div>
                    ) : (results === undefined || results.length === 0) ? (
                        <div className="py-40 bg-white rounded-[3rem] border border-slate-100 text-center space-y-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                            <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto border border-slate-100">
                                <span className="material-symbols-outlined text-slate-300 text-5xl">search_off</span>
                            </div>
                            <div className="space-y-4">
                                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight uppercase">Aucun trajet trouvé</h3>
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] max-w-sm mx-auto">Aucun trajet ne correspond à vos critères pour le moment. Essayez d'ajuster vos filtres.</p>
                            </div>
                        </div>
                    ) : (
                        <div className="grid gap-6">
                            <AnimatePresence mode="popLayout">
                                {results?.map((trip: any) => (
                                    <motion.div
                                        key={trip.id}
                                        layout
                                        initial={{ opacity: 0, scale: 0.98, y: 10 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        className="bg-white rounded-[3rem] p-8 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-xl hover:-translate-y-1 transition-all duration-500 cursor-pointer group flex flex-col lg:grid lg:grid-cols-[1.2fr,2fr,1fr] gap-10 lg:gap-14"
                                        onClick={() => navigate(`/trips/${trip.id}`)}
                                    >
                                        {/* Driver Profile */}
                                        <div className="flex lg:flex-col lg:items-center justify-center gap-8 text-center border-b lg:border-b-0 lg:border-r border-slate-100 pb-8 lg:pb-0 lg:pr-10">
                                            <div className="relative">
                                                <div className="w-24 h-24 rounded-[2.5rem] bg-slate-100 bg-cover bg-center border-4 border-white shadow-lg group-hover:scale-105 transition-transform"
                                                    style={{ backgroundImage: `url(https://ui-avatars.com/api/?name=${trip.driver_name || 'Driver'}&background=random&bold=true)` }}
                                                ></div>
                                                <div className="absolute -bottom-1 -right-1 bg-brand-green text-white w-8 h-8 rounded-2xl flex items-center justify-center border-4 border-white shadow-xl">
                                                    <span className="material-symbols-outlined text-sm font-black">verified</span>
                                                </div>
                                            </div>
                                            <div className="text-left lg:text-center flex-1">
                                                <h4 className="text-xl font-extrabold text-slate-900 uppercase tracking-tight leading-none group-hover:text-brand-green transition-colors">{trip.driver_name || 'Conducteur'}</h4>
                                                <div className="flex items-center lg:justify-center gap-2 mt-3 text-brand-orange">
                                                    <span className="material-symbols-outlined text-sm fill-1">star</span>
                                                    <span className="text-[11px] font-bold tracking-widest">{trip.driver_rating || '4.8'}</span>
                                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1 ml-1">
                                                        ({trip.trips_count || 15} avis)
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Journey Overview */}
                                        <div className="py-6 lg:py-4 space-y-12">
                                            <div className="grid grid-cols-2 gap-2 relative">
                                                <div className="flex flex-col items-start gap-4 flex-1">
                                                    <div className="text-2xl font-extrabold text-slate-900 tracking-tight">
                                                        {new Date(trip.departure_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex flex-col gap-1">
                                                        <span className="text-slate-900">{trip.from_city || getWilayaName(trip.from_wilaya_id)}</span>
                                                        <span className="text-[8px] opacity-70">Centre Ville</span>
                                                    </div>
                                                </div>

                                                <div className="flex flex-col items-end gap-4 flex-1 text-right">
                                                    <div className="text-2xl font-extrabold text-slate-900 tracking-tight">
                                                        {new Date(new Date(trip.departure_time).getTime() + 4 * 60 * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex flex-col gap-1">
                                                        <span className="text-slate-900">{trip.to_city || getWilayaName(trip.to_wilaya_id)}</span>
                                                        <span className="text-[8px] opacity-70">Gare Routière</span>
                                                    </div>
                                                </div>

                                                {/* Visual Line */}
                                                <div className="absolute top-[1.1rem] left-1/4 right-1/4 h-0.5 bg-slate-100">
                                                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 py-1 rounded-full border border-slate-100 text-[8px] font-bold text-slate-400 flex items-center gap-1.5 uppercase transition-all group-hover:text-brand-green group-hover:border-brand-green/30">
                                                        <span className="material-symbols-outlined text-sm">directions_car</span> 4h 00m
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Amenities Tags */}
                                            <div className="flex flex-wrap gap-6 pt-4 border-t border-slate-50 opacity-40 group-hover:opacity-100 transition-opacity">
                                                <AmenityIcon icon="ac_unit" label="Clim" />
                                                <AmenityIcon icon="smoke_free" label="Non-fumeur" />
                                                <AmenityIcon icon="music_note" label="Musique" />
                                                <div className="flex-1"></div>
                                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest border-l border-slate-100 pl-6 h-4 flex items-center">
                                                    {trip.vehicle_model || 'VW Golf'} • {trip.vehicle_color || 'Noire'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Price and CTA */}
                                        <div className="flex lg:flex-col items-center justify-between lg:justify-center gap-6 lg:pl-10">
                                            <div className="text-right flex lg:flex-col items-baseline lg:items-center gap-2">
                                                <span className="text-4xl font-extrabold text-slate-900 tracking-tight">{trip.price_per_seat}</span>
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">DZD / Place</span>
                                            </div>

                                            <div className={`flex items-center gap-2 mt-2 px-6 py-2 rounded-2xl ${trip.available_seats === 0 ? 'bg-red-50 border border-red-100' : 'bg-green-50 border border-green-100'}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${trip.available_seats === 0 ? 'bg-red-500' : 'bg-brand-green animate-pulse'}`}></span>
                                                <span className={`text-[10px] font-bold uppercase tracking-widest ${trip.available_seats === 0 ? 'text-red-500' : 'text-brand-green'}`}>
                                                    {trip.available_seats === 0 ? 'COMPLET' : `${trip.available_seats} places libres`}
                                                </span>
                                            </div>

                                            <button
                                                disabled={trip.available_seats === 0}
                                                className={`hidden lg:flex w-full font-bold py-4 px-6 rounded-2xl transition-all items-center justify-center gap-3 shadow-lg uppercase tracking-widest text-[10px] mt-4 ${trip.available_seats === 0 ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none' : 'bg-brand-green hover:bg-brand-dark text-white shadow-brand-green/20'}`}
                                            >
                                                {trip.available_seats === 0 ? 'COMPLET' : 'Réserver'}
                                                <span className="material-symbols-outlined text-sm font-bold">arrow_forward</span>
                                            </button>
                                        </div>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    )}

                    {/* Footer Extra Message */}
                    {!isLoading && results && results.length > 0 && (
                        <div className="mt-16 text-center space-y-6">
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">Vous avez atteint la limite de l'horizon</p>
                            <button className="inline-flex items-center gap-4 bg-white border border-slate-200 px-10 py-5 rounded-[2rem] text-[10px] font-bold text-slate-900 uppercase tracking-widest hover:border-brand-green/50 transition-all shadow-sm">
                                Activer une alerte de recherche
                                <span className="material-symbols-outlined text-brand-green text-sm font-bold">notifications_active</span>
                            </button>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
};

const AmenityIcon = ({ icon, label }: { icon: string, label: string }) => (
    <div className="flex items-center gap-3">
        <span className="material-symbols-outlined text-slate-400 text-lg">{icon}</span>
        <span className="text-[9px] font-bold text-slate-400/0 group-hover:text-slate-400 uppercase tracking-widest transition-all">{label}</span>
    </div>
);

export default Results;
