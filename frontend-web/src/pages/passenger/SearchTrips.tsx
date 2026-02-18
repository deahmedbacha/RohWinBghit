import React, { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { tripsApi, wilayasApi } from '../../services/api';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isToday, isBefore, startOfDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigate, Link } from 'react-router-dom';
import { cn } from '@/utils/cn';
import { WILAYAS } from '../../constants/wilayas';

// ─── Wilaya Select ───────────────────────────────────────────
const WilayaSelect: React.FC<{
    label: string; icon: string; placeholder: string;
    value: number | null; onChange: (code: number | null, name: string) => void; wilayas: any[];
}> = ({ label, icon, placeholder, value, onChange, wilayas }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const ref = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const selectedWilaya = wilayas.find((w: any) => w.code === value);
    const filtered = wilayas.filter((w: any) =>
        w.name.toLowerCase().includes(search.toLowerCase()) || w.code.toString().includes(search)
    );
    useEffect(() => {
        const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) { setIsOpen(false); setSearch(''); } };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    return (
        <div ref={ref} className="relative w-full">
            <div className={cn("flex items-center gap-2 px-4 py-2.5 cursor-pointer hover:bg-gray-50 transition-colors rounded-l-2xl", isOpen && "bg-blue-50")}
                onClick={() => { setIsOpen(true); setTimeout(() => inputRef.current?.focus(), 50); }}>
                <span className="material-symbols-outlined text-gray-400 text-xl shrink-0">{icon}</span>
                <div className="flex flex-col min-w-0 flex-1">
                    {isOpen ? (
                        <input ref={inputRef} type="text" value={search} onChange={e => setSearch(e.target.value)}
                            placeholder={`Rechercher ${label.toLowerCase()}...`}
                            className="bg-transparent border-none p-0 focus:ring-0 text-sm font-medium w-full outline-none text-gray-800 placeholder:text-gray-400"
                            onKeyDown={e => { if (e.key === 'Escape') { setIsOpen(false); setSearch(''); } }} />
                    ) : (
                        <span className={cn("text-sm font-medium truncate", value ? "text-gray-900" : "text-gray-400")}>
                            {selectedWilaya ? selectedWilaya.name : placeholder}
                        </span>
                    )}
                </div>
                {value && !isOpen && (
                    <button onClick={e => { e.stopPropagation(); onChange(null, ''); }} className="text-gray-300 hover:text-gray-500 shrink-0">
                        <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                )}
            </div>
            {isOpen && (
                <div className="absolute top-full left-0 mt-1 bg-white rounded-xl shadow-xl border border-gray-100 z-[100] max-h-64 overflow-y-auto w-72">
                    {filtered.length > 0 ? filtered.map((w: any) => (
                        <button key={w.code} onClick={() => { onChange(w.code, w.name); setIsOpen(false); setSearch(''); }}
                            className={cn("w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 transition-colors", value === w.code && "bg-blue-50")}>
                            <span className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500 shrink-0">{w.code}</span>
                            <span className="text-sm font-medium text-gray-800">{w.name}</span>
                            {value === w.code && <span className="material-symbols-outlined text-blue-500 text-sm ml-auto">check</span>}
                        </button>
                    )) : <div className="px-4 py-6 text-center text-sm text-gray-400">Aucune wilaya trouvée</div>}
                </div>
            )}
        </div>
    );
};

// ─── Date Select ─────────────────────────────────────────────
const DateSelect: React.FC<{ date: string; onChange: (d: string) => void }> = ({ date, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [viewMonth, setViewMonth] = useState(date ? new Date(date) : new Date());
    const ref = useRef<HTMLDivElement>(null);
    const selectedDate = date ? new Date(date) : null;
    const displayValue = selectedDate ? format(selectedDate, 'dd MMM', { locale: fr }) : '';
    const monthStart = startOfMonth(viewMonth);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start: calStart, end: calEnd });
    useEffect(() => {
        const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false); };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    return (
        <div ref={ref} className="relative">
            <div className={cn("flex items-center gap-2 px-4 py-2.5 border-r border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors", isOpen && "bg-blue-50")}
                onClick={() => setIsOpen(!isOpen)}>
                <span className="material-symbols-outlined text-gray-400 text-xl">calendar_month</span>
                <span className={cn("text-sm font-medium whitespace-nowrap", displayValue ? "text-gray-900" : "text-gray-400")}>
                    {displayValue || "Aujourd'hui"}
                </span>
                {date && <button onClick={e => { e.stopPropagation(); onChange(''); }} className="text-gray-300 hover:text-gray-500 ml-1"><span className="material-symbols-outlined text-sm">close</span></button>}
            </div>
            {isOpen && (
                <div className="absolute top-full left-0 mt-1 bg-white rounded-xl shadow-xl border border-gray-100 z-[100] p-4 w-72">
                    <div className="flex items-center justify-between mb-3">
                        <button type="button" onClick={() => setViewMonth(subMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors">
                            <span className="material-symbols-outlined text-base">chevron_left</span>
                        </button>
                        <span className="text-sm font-bold text-gray-800 capitalize">{format(viewMonth, 'MMMM yyyy', { locale: fr })}</span>
                        <button type="button" onClick={() => setViewMonth(addMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors">
                            <span className="material-symbols-outlined text-base">chevron_right</span>
                        </button>
                    </div>
                    <div className="grid grid-cols-7 gap-0.5 mb-1">
                        {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map(d => (
                            <div key={d} className="text-center text-[10px] font-bold text-gray-400 py-1">{d}</div>
                        ))}
                    </div>
                    <div className="grid grid-cols-7 gap-0.5">
                        {days.map((day, i) => {
                            const inMonth = isSameMonth(day, viewMonth);
                            const selected = selectedDate && isSameDay(day, selectedDate);
                            const todayFlag = isToday(day);
                            const past = isBefore(day, startOfDay(new Date()));
                            return (
                                <button key={i} type="button" disabled={past}
                                    onClick={() => { onChange(format(day, 'yyyy-MM-dd')); setIsOpen(false); }}
                                    className={cn(
                                        "w-9 h-9 rounded-lg text-xs font-medium transition-all flex items-center justify-center",
                                        !inMonth && "text-gray-200",
                                        inMonth && !selected && !past && "text-gray-700 hover:bg-blue-50 hover:text-blue-600",
                                        past && "text-gray-200 cursor-not-allowed",
                                        todayFlag && !selected && "ring-1 ring-blue-300 text-blue-600 font-bold",
                                        selected && "bg-blue-600 text-white font-bold shadow-sm"
                                    )}>
                                    {format(day, 'd')}
                                </button>
                            );
                        })}
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-100 flex justify-center">
                        <button type="button" onClick={() => { onChange(format(new Date(), 'yyyy-MM-dd')); setViewMonth(new Date()); setIsOpen(false); }}
                            className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors">Aujourd'hui</button>
                    </div>
                </div>
            )}
        </div>
    );
};

// ─── Seats Select ────────────────────────────────────────────
const SeatsSelect: React.FC<{ seats: number; onChange: (n: number) => void }> = ({ seats, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false); };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    return (
        <div ref={ref} className="relative">
            <div className={cn("flex items-center gap-2 px-4 py-2.5 cursor-pointer hover:bg-gray-50 transition-colors", isOpen && "bg-blue-50")}
                onClick={() => setIsOpen(!isOpen)}>
                <span className="material-symbols-outlined text-gray-400 text-xl">person</span>
                <span className="text-sm font-medium text-gray-900 whitespace-nowrap">{seats} passager{seats > 1 ? 's' : ''}</span>
                <span className="material-symbols-outlined text-gray-300 text-sm">{isOpen ? 'expand_less' : 'expand_more'}</span>
            </div>
            {isOpen && (
                <div className="absolute top-full right-0 mt-1 bg-white rounded-xl shadow-xl border border-gray-100 z-[100] overflow-hidden w-48">
                    {[1, 2, 3, 4, 5, 6].map(n => (
                        <button key={n} type="button" onClick={() => { onChange(n); setIsOpen(false); }}
                            className={cn("w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 transition-colors text-sm font-medium", seats === n && "bg-blue-50 text-blue-600")}>
                            <span className="material-symbols-outlined text-base text-gray-400">person</span>
                            {n} passager{n > 1 ? 's' : ''}
                            {seats === n && <span className="material-symbols-outlined text-blue-500 text-sm ml-auto">check</span>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

// ─── Main Component ──────────────────────────────────────────
const SearchTrips: React.FC = () => {
    const navigate = useNavigate();
    const [fromWilayaId, setFromWilayaId] = useState<number | null>(null);
    const [toWilayaId, setToWilayaId] = useState<number | null>(null);
    const [fromCity, setFromCity] = useState('');
    const [toCity, setToCity] = useState('');
    const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [seats, setSeats] = useState(1);
    const [isSearching, setIsSearching] = useState(false);
    const [sortBy, setSortBy] = useState('earliest');
    const [filterTime, setFilterTime] = useState<string[]>([]);

    const { data: wilayasFromApi = [] } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => { const r = await wilayasApi.getAll(); return r.data.data; },
    });
    // Use API data if available, otherwise fall back to local constants (all 69 wilayas)
    const wilayas = wilayasFromApi.length > 0 ? wilayasFromApi : WILAYAS;

    const { data: tripsData, isLoading, refetch } = useQuery({
        queryKey: ['trips-search', fromWilayaId, toWilayaId, date, seats],
        queryFn: async () => {
            const r = await tripsApi.search({ fromWilayaId: fromWilayaId || undefined, toWilayaId: toWilayaId || undefined, from_city: fromCity || undefined, to_city: toCity || undefined, date, seats });
            return r.data.data;
        },
        enabled: isSearching
    });

    const handleSearch = (e: React.FormEvent) => { e.preventDefault(); setIsSearching(true); refetch(); };

    const sortedTrips = React.useMemo(() => {
        if (!tripsData) return [];
        let trips = [...tripsData];
        if (sortBy === 'earliest') trips.sort((a, b) => new Date(a.departure_time).getTime() - new Date(b.departure_time).getTime());
        if (sortBy === 'price') trips.sort((a, b) => a.price_per_seat - b.price_per_seat);
        if (filterTime.length > 0) {
            trips = trips.filter(t => {
                const h = new Date(t.departure_time).getHours();
                return filterTime.some(f => {
                    if (f === 'before6') return h < 6;
                    if (f === '6to12') return h >= 6 && h < 12;
                    if (f === '12to18') return h >= 12 && h < 18;
                    if (f === 'after18') return h >= 18;
                    return false;
                });
            });
        }
        return trips;
    }, [tripsData, sortBy, filterTime]);

    const toggleTimeFilter = (f: string) => setFilterTime(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);

    const displayDate = date ? format(new Date(date), 'EEEE d MMMM', { locale: fr }) : "Aujourd'hui";

    return (
        <div className="min-h-screen bg-gray-50 font-sans">
            {/* TOP SEARCH BAR */}
            <div className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm overflow-visible">
                <div className="max-w-7xl mx-auto px-4 overflow-visible">
                    <div className="flex items-center gap-2 py-2 overflow-visible">
                        {/* Logo */}
                        <Link to="/" className="flex items-center gap-2 mr-4 shrink-0">
                            <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                                <span className="material-symbols-outlined text-lg">commute</span>
                            </div>
                            <span className="font-extrabold text-gray-900 text-lg hidden sm:block">Roh<span className="text-brand-green">Win</span>Bghit</span>
                        </Link>

                        {/* Search Form — overflow-visible so dropdowns are not clipped */}
                        <form onSubmit={handleSearch} className="flex-1 flex items-center bg-white border border-gray-200 rounded-2xl shadow-sm overflow-visible">
                            {/* Départ */}
                            <div className="flex-1 min-w-0">
                                <WilayaSelect label="Départ" icon="trip_origin" placeholder="Rechercher départ..." value={fromWilayaId}
                                    onChange={(code, name) => { setFromWilayaId(code); setFromCity(name); }} wilayas={wilayas} />
                            </div>

                            {/* Swap button */}
                            <button type="button"
                                onClick={() => { const ti = fromWilayaId, tc = fromCity; setFromWilayaId(toWilayaId); setFromCity(toCity); setToWilayaId(ti); setToCity(tc); }}
                                className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-brand-green hover:border-brand-green transition-all shrink-0">
                                <span className="material-symbols-outlined text-sm">swap_horiz</span>
                            </button>

                            {/* Destination */}
                            <div className="flex-1 min-w-0">
                                <WilayaSelect label="Destination" icon="location_on" placeholder="Rechercher destination..." value={toWilayaId}
                                    onChange={(code, name) => { setToWilayaId(code); setToCity(name); }} wilayas={wilayas} />
                            </div>

                            {/* Séparateur */}
                            <div className="w-px h-8 bg-gray-200 shrink-0" />

                            {/* Date */}
                            <DateSelect date={date} onChange={setDate} />

                            {/* Séparateur */}
                            <div className="w-px h-8 bg-gray-200 shrink-0" />

                            {/* Places */}
                            <SeatsSelect seats={seats} onChange={setSeats} />

                            {/* Bouton */}
                            <div className="px-2 py-2 shrink-0">
                                <button type="submit"
                                    className="bg-brand-green hover:bg-brand-dark text-white font-bold text-sm px-6 py-2.5 rounded-xl transition-colors whitespace-nowrap flex items-center gap-2">
                                    <span className="material-symbols-outlined text-base">search</span>
                                    Rechercher
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 py-6">
                {!isSearching ? (
                    /* Empty State */
                    <div className="flex flex-col items-center justify-center py-32 text-center">
                        <div className="w-24 h-24 rounded-full bg-blue-50 flex items-center justify-center mb-6">
                            <span className="material-symbols-outlined text-5xl text-blue-300">commute</span>
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Trouvez votre trajet</h2>
                        <p className="text-gray-500 max-w-sm">Sélectionnez votre départ et destination pour voir les trajets disponibles.</p>
                        <div className="flex flex-wrap gap-3 mt-8 justify-center">
                            {[{ from: 16, fromName: 'Alger', to: 31, toName: 'Oran' }, { from: 16, fromName: 'Alger', to: 25, toName: 'Constantine' }, { from: 31, fromName: 'Oran', to: 25, toName: 'Constantine' }].map(r => (
                                <button key={r.to} onClick={() => { setFromWilayaId(r.from); setFromCity(r.fromName); setToWilayaId(r.to); setToCity(r.toName); setIsSearching(true); refetch(); }}
                                    className="px-5 py-2.5 bg-white border border-gray-200 rounded-full text-sm font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 transition-all shadow-sm">
                                    {r.fromName} → {r.toName}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="flex gap-6">
                        {/* LEFT SIDEBAR - Filters */}
                        <aside className="w-56 shrink-0 hidden lg:block">
                            {/* Sort */}
                            <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-bold text-gray-900">Trier par</h3>
                                    <button onClick={() => { setSortBy('earliest'); setFilterTime([]); }} className="text-xs text-blue-600 hover:underline">Tout effacer</button>
                                </div>
                                <div className="space-y-2">
                                    {[
                                        { id: 'earliest', label: 'Départ le plus tôt', icon: 'schedule' },
                                        { id: 'price', label: 'Prix le plus bas', icon: 'payments' },
                                    ].map(opt => (
                                        <label key={opt.id} className="flex items-center gap-3 cursor-pointer group">
                                            <div className={cn("w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                                                sortBy === opt.id ? "border-blue-600 bg-blue-600" : "border-gray-300 group-hover:border-blue-400")}>
                                                {sortBy === opt.id && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                            </div>
                                            <span className="text-sm text-gray-700 flex items-center gap-1.5">
                                                <span className="material-symbols-outlined text-base text-gray-400">{opt.icon}</span>
                                                {opt.label}
                                            </span>
                                            <input type="radio" className="sr-only" checked={sortBy === opt.id} onChange={() => setSortBy(opt.id)} />
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Departure Time */}
                            <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
                                <h3 className="text-sm font-bold text-gray-900 mb-3">Heure de départ</h3>
                                <div className="space-y-2">
                                    {[
                                        { id: 'before6', label: 'Avant 06:00' },
                                        { id: '6to12', label: '06:00 - 12:00' },
                                        { id: '12to18', label: '12:01 - 18:00' },
                                        { id: 'after18', label: 'Après 18:00' },
                                    ].map(opt => (
                                        <label key={opt.id} className="flex items-center gap-3 cursor-pointer group">
                                            <div className={cn("w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors",
                                                filterTime.includes(opt.id) ? "border-blue-600 bg-blue-600" : "border-gray-300 group-hover:border-blue-400")}>
                                                {filterTime.includes(opt.id) && <span className="material-symbols-outlined text-white text-[10px]">check</span>}
                                            </div>
                                            <span className="text-sm text-gray-700">{opt.label}</span>
                                            <input type="checkbox" className="sr-only" checked={filterTime.includes(opt.id)} onChange={() => toggleTimeFilter(opt.id)} />
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Trust */}
                            <div className="bg-white rounded-xl border border-gray-200 p-4">
                                <h3 className="text-sm font-bold text-gray-900 mb-3">Confiance et sécurité</h3>
                                <div className="space-y-2">
                                    {[
                                        { id: 'verified', label: 'Profil Vérifié', icon: 'verified_user' },
                                    ].map(opt => (
                                        <label key={opt.id} className="flex items-center gap-3 cursor-pointer group">
                                            <div className="w-4 h-4 rounded border-2 border-gray-300 group-hover:border-blue-400 flex items-center justify-center shrink-0 transition-colors" />
                                            <span className="text-sm text-gray-700 flex items-center gap-1.5">
                                                <span className="material-symbols-outlined text-base text-blue-500">{opt.icon}</span>
                                                {opt.label}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </aside>

                        {/* RIGHT - Results */}
                        <div className="flex-1 min-w-0">
                            {/* Results Header */}
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <p className="text-sm text-gray-500 capitalize">{displayDate} {fromCity && toCity ? `${fromCity} → ${toCity}` : ''}</p>
                                    <h2 className="text-lg font-bold text-gray-900">
                                        {isLoading ? 'Recherche...' : `${sortedTrips.length} trajet${sortedTrips.length !== 1 ? 's' : ''} disponible${sortedTrips.length !== 1 ? 's' : ''}`}
                                    </h2>
                                </div>
                                <button onClick={() => setIsSearching(false)} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-base">arrow_back</span>
                                    Modifier
                                </button>
                            </div>

                            {/* Trip Cards */}
                            {isLoading ? (
                                <div className="space-y-3">
                                    {[1, 2, 3, 4].map(i => (
                                        <div key={i} className="bg-white rounded-xl border border-gray-200 p-5 animate-pulse">
                                            <div className="flex gap-4">
                                                <div className="flex-1 space-y-3">
                                                    <div className="h-4 bg-gray-100 rounded w-3/4" />
                                                    <div className="h-3 bg-gray-100 rounded w-1/2" />
                                                </div>
                                                <div className="h-8 bg-gray-100 rounded w-20" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : sortedTrips.length > 0 ? (
                                <div className="space-y-3">
                                    {sortedTrips.map((trip: any) => {
                                        const depTime = new Date(trip.departure_time);
                                        const isFull = trip.available_seats === 0;
                                        return (
                                            <div key={trip.id}
                                                onClick={() => !isFull && navigate(`/passenger/trips/${trip.id}`)}
                                                className={cn("bg-white rounded-xl border border-gray-200 p-5 transition-all group",
                                                    isFull ? "opacity-60 cursor-not-allowed" : "hover:border-gray-300 hover:shadow-md cursor-pointer")}>
                                                <div className="flex items-center gap-6">
                                                    {/* Time + Route */}
                                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                                        <div className="text-right shrink-0">
                                                            <p className="text-xl font-bold text-gray-900">{format(depTime, 'HH:mm')}</p>
                                                            <p className="text-xs text-gray-500 font-medium">{trip.from_city}</p>
                                                        </div>
                                                        <div className="flex-1 flex flex-col items-center gap-1 min-w-[60px]">
                                                            <div className="flex items-center w-full gap-1">
                                                                <div className="w-2 h-2 rounded-full border-2 border-gray-400 shrink-0" />
                                                                <div className="flex-1 h-px bg-gray-300 relative">
                                                                    <div className="absolute inset-0 flex items-center justify-center">
                                                                        <span className="text-[10px] text-gray-400 font-medium bg-white px-1">
                                                                            {trip.est_duration ? `${Math.floor(trip.est_duration / 60)}h${trip.est_duration % 60 > 0 ? trip.est_duration % 60 + 'm' : ''}` : '~'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                                <div className="w-2 h-2 rounded-full bg-gray-400 shrink-0" />
                                                            </div>
                                                        </div>
                                                        <div className="shrink-0">
                                                            <p className="text-xl font-bold text-gray-400">--:--</p>
                                                            <p className="text-xs text-gray-500 font-medium">{trip.to_city}</p>
                                                        </div>
                                                    </div>

                                                    {/* Divider */}
                                                    <div className="w-px h-12 bg-gray-100 shrink-0 hidden sm:block" />

                                                    {/* Driver */}
                                                    <div className="flex items-center gap-2 shrink-0 hidden sm:flex">
                                                        <img src={trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver_name}&background=random&size=40`}
                                                            className="w-9 h-9 rounded-full object-cover border border-gray-100" alt={trip.driver_name} />
                                                        <div>
                                                            <p className="text-sm font-medium text-gray-800">{trip.driver_name?.split(' ')[0]}</p>
                                                            <div className="flex items-center gap-0.5">
                                                                <span className="material-symbols-outlined text-yellow-400 text-xs fill-1">star</span>
                                                                <span className="text-xs text-gray-500 font-medium">
                                                                    {trip.driver_rating ? Number(trip.driver_rating).toFixed(1) : 'Nouveau'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Divider */}
                                                    <div className="w-px h-12 bg-gray-100 shrink-0 hidden sm:block" />

                                                    {/* Seats */}
                                                    <div className="text-center shrink-0 hidden md:block">
                                                        <p className="text-xs text-gray-500 font-medium">Places</p>
                                                        <p className={cn("text-sm font-bold", isFull ? "text-red-500" : "text-gray-700")}>
                                                            {isFull ? 'Complet' : `${trip.available_seats} libre${trip.available_seats > 1 ? 's' : ''}`}
                                                        </p>
                                                    </div>

                                                    {/* Price */}
                                                    <div className="text-right shrink-0">
                                                        {isFull ? (
                                                            <p className="text-lg font-black text-gray-400">Complet</p>
                                                        ) : (
                                                            <>
                                                                <p className="text-2xl font-black text-gray-900">{trip.price_per_seat} <span className="text-sm font-bold text-gray-500">DA</span></p>
                                                                <p className="text-xs text-gray-400">par place</p>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Tags row */}
                                                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-50">
                                                    {trip.driver_rating && Number(trip.driver_rating) >= 4.5 && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-100">
                                                            <span className="material-symbols-outlined text-xs">verified</span> Top conducteur
                                                        </span>
                                                    )}
                                                    {trip.available_seats <= 2 && !isFull && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 text-[11px] font-bold border border-orange-100">
                                                            <span className="material-symbols-outlined text-xs">warning</span> Bientôt complet
                                                        </span>
                                                    )}
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50 text-gray-500 text-[11px] font-medium border border-gray-100 ml-auto">
                                                        <span className="material-symbols-outlined text-xs">airline_seat_recline_extra</span>
                                                        Max. {trip.max_passengers || 3} à l'arrière
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="bg-white rounded-xl border border-gray-200 py-20 text-center">
                                    <span className="material-symbols-outlined text-5xl text-gray-200 mb-4 block">commute</span>
                                    <h3 className="text-lg font-bold text-gray-900 mb-2">Aucun trajet trouvé</h3>
                                    <p className="text-gray-500 text-sm max-w-sm mx-auto">Essayez de modifier vos critères de recherche ou de changer la date.</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SearchTrips;
