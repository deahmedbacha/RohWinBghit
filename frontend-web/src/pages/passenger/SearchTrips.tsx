import React, { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { tripsApi, wilayasApi } from '../../services/api';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isToday, isBefore, startOfDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigate, Link } from 'react-router-dom';
import { cn } from '@/utils/cn';
import { WILAYAS } from '../../constants/wilayas';
import { resolveMediaUrl } from '../../utils/media';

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
            <div className={cn("flex items-center gap-2 px-4 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors rounded-l-2xl", isOpen && "bg-blue-50 dark:bg-blue-900/20")}
                onClick={() => { setIsOpen(true); setTimeout(() => inputRef.current?.focus(), 50); }}>
                <span className="material-symbols-outlined text-gray-400 dark:text-slate-500 text-xl shrink-0">{icon}</span>
                <div className="flex flex-col min-w-0 flex-1">
                    {isOpen ? (
                        <input ref={inputRef} type="text" value={search} onChange={e => setSearch(e.target.value)}
                            placeholder={`Rechercher ${label.toLowerCase()}...`}
                            className="bg-transparent border-none p-0 focus:ring-0 text-sm font-medium w-full outline-none text-gray-800 placeholder:text-gray-400"
                            onKeyDown={e => { if (e.key === 'Escape') { setIsOpen(false); setSearch(''); } }} />
                    ) : (
                        <span className={cn("text-sm font-medium truncate", value ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-slate-500")}>
                            {selectedWilaya ? selectedWilaya.name : placeholder}
                        </span>
                    )}
                </div>
                {value && !isOpen && (
                    <button onClick={e => { e.stopPropagation(); onChange(null, ''); }} className="text-gray-300 dark:text-slate-600 hover:text-gray-500 dark:hover:text-slate-400 shrink-0">
                        <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                )}
            </div>
            {isOpen && (
                <div className="absolute top-full left-0 mt-1 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-gray-100 dark:border-slate-800 z-[100] max-h-64 overflow-y-auto w-72">
                    {filtered.length > 0 ? filtered.map((w: any) => (
                        <button key={w.code} onClick={() => { onChange(w.code, w.name); setIsOpen(false); setSearch(''); }}
                            className={cn("w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors", value === w.code && "bg-blue-50 dark:bg-blue-900/20")}>
                            <span className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-gray-500 dark:text-slate-400 shrink-0">{w.code}</span>
                            <span className="text-sm font-medium text-gray-800 dark:text-slate-200">{w.name}</span>
                            {value === w.code && <span className="material-symbols-outlined text-blue-500 text-sm ml-auto">check</span>}
                        </button>
                    )) : <div className="px-4 py-6 text-center text-sm text-gray-400 dark:text-slate-500">Aucune wilaya trouvée</div>}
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
            <div className={cn("flex items-center gap-2 px-4 py-2.5 border-r border-gray-200 dark:border-slate-800 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors", isOpen && "bg-blue-50 dark:bg-blue-900/20")}
                onClick={() => setIsOpen(!isOpen)}>
                <span className="material-symbols-outlined text-gray-400 dark:text-slate-500 text-xl">calendar_month</span>
                <span className={cn("text-sm font-medium whitespace-nowrap", displayValue ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-slate-500")}>
                    {displayValue || "Aujourd'hui"}
                </span>
                {date && <button onClick={e => { e.stopPropagation(); onChange(''); }} className="text-gray-300 dark:text-slate-600 hover:text-gray-500 dark:hover:text-slate-400 ml-1"><span className="material-symbols-outlined text-sm">close</span></button>}
            </div>
            {isOpen && (
                <div className="absolute top-full left-0 mt-1 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-gray-100 dark:border-slate-800 z-[100] p-4 w-72">
                    <div className="flex items-center justify-between mb-3">
                        <button type="button" onClick={() => setViewMonth(subMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 flex items-center justify-center text-gray-400 dark:text-slate-500 hover:text-gray-700 dark:hover:text-slate-300 transition-colors">
                            <span className="material-symbols-outlined text-base">chevron_left</span>
                        </button>
                        <span className="text-sm font-bold text-gray-800 dark:text-slate-200 capitalize">{format(viewMonth, 'MMMM yyyy', { locale: fr })}</span>
                        <button type="button" onClick={() => setViewMonth(addMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 flex items-center justify-center text-gray-400 dark:text-slate-500 hover:text-gray-700 dark:hover:text-slate-300 transition-colors">
                            <span className="material-symbols-outlined text-base">chevron_right</span>
                        </button>
                    </div>
                    <div className="grid grid-cols-7 gap-0.5 mb-1">
                        {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map(d => (
                            <div key={d} className="text-center text-[10px] font-bold text-gray-400 dark:text-slate-500 py-1">{d}</div>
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
                                        !inMonth && "text-gray-200 dark:text-slate-700",
                                        inMonth && !selected && !past && "text-gray-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-400",
                                        past && "text-gray-200 dark:text-slate-700 cursor-not-allowed",
                                        todayFlag && !selected && "ring-1 ring-blue-300 text-blue-600 dark:text-blue-400 font-bold",
                                        selected && "bg-blue-600 text-white font-bold shadow-sm"
                                    )}>
                                    {format(day, 'd')}
                                </button>
                            );
                        })}
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800 flex justify-center">
                        <button type="button" onClick={() => { onChange(format(new Date(), 'yyyy-MM-dd')); setViewMonth(new Date()); setIsOpen(false); }}
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors">Aujourd'hui</button>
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
            <div className={cn("flex items-center gap-2 px-4 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors", isOpen && "bg-blue-50 dark:bg-blue-900/20")}
                onClick={() => setIsOpen(!isOpen)}>
                <span className="material-symbols-outlined text-gray-400 dark:text-slate-500 text-xl">person</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white whitespace-nowrap">{seats} passager{seats > 1 ? 's' : ''}</span>
                <span className="material-symbols-outlined text-gray-300 dark:text-slate-600 text-sm">{isOpen ? 'expand_less' : 'expand_more'}</span>
            </div>
            {isOpen && (
                <div className="absolute top-full right-0 mt-1 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-gray-100 dark:border-slate-800 z-[100] overflow-hidden w-48">
                    {[1, 2, 3, 4, 5, 6].map(n => (
                        <button key={n} type="button" onClick={() => { onChange(n); setIsOpen(false); }}
                            className={cn("w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors text-sm font-medium dark:text-slate-200", seats === n && "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400")}>
                            <span className="material-symbols-outlined text-base text-gray-400 dark:text-slate-500">person</span>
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
    const [date, setDate] = useState<string>('');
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
        const getDepTime = (t: any) => new Date(t.departure?.time || t.departure_time).getTime();
        const getPrice = (t: any) => t.pricing?.perSeat ?? t.price_per_seat ?? 0;
        if (sortBy === 'earliest') trips.sort((a, b) => getDepTime(a) - getDepTime(b));
        if (sortBy === 'price') trips.sort((a, b) => getPrice(a) - getPrice(b));
        if (filterTime.length > 0) {
            trips = trips.filter(t => {
                const h = new Date(t.departure?.time || t.departure_time).getHours();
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

    const isToday = (dateString: string) => {
        const today = new Date();
        const d = new Date(dateString);
        return d.getDate() === today.getDate() &&
            d.getMonth() === today.getMonth() &&
            d.getFullYear() === today.getFullYear();
    };

    const displayDate = !date ? "Tous les trajets disponibles" : (isToday(date) ? "Aujourd'hui" : format(new Date(date), 'EEEE d MMMM', { locale: fr }));

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-slate-950 font-sans transition-colors duration-200">
            {/* TOP SEARCH BAR */}
            <div className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-40 shadow-sm overflow-visible transition-colors duration-200">
                <div className="max-w-7xl mx-auto px-4 overflow-visible">
                    <div className="flex items-center gap-2 py-2 overflow-visible">
                        {/* Logo */}
                        <Link to="/" className="flex items-center gap-2 mr-4 shrink-0">
                            <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                                <span className="material-symbols-outlined text-lg">commute</span>
                            </div>
                            <span className="font-extrabold text-gray-900 dark:text-white text-lg hidden sm:block">Roh<span className="text-brand-green">Win</span>Bghit</span>
                        </Link>

                        {/* Search Form — overflow-visible so dropdowns are not clipped */}
                        <form onSubmit={handleSearch} className="flex-1 flex items-center bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-visible transition-colors duration-200">
                            {/* Départ */}
                            <div className="flex-1 min-w-0">
                                <WilayaSelect label="Départ" icon="trip_origin" placeholder="Rechercher départ..." value={fromWilayaId}
                                    onChange={(code, name) => { setFromWilayaId(code); setFromCity(name); }} wilayas={wilayas} />
                            </div>

                            {/* Swap button */}
                            <button type="button"
                                onClick={() => { const ti = fromWilayaId, tc = fromCity; setFromWilayaId(toWilayaId); setFromCity(toCity); setToWilayaId(ti); setToCity(tc); }}
                                className="w-8 h-8 rounded-full border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-400 dark:text-slate-500 hover:text-brand-green hover:border-brand-green transition-all shrink-0">
                                <span className="material-symbols-outlined text-sm">swap_horiz</span>
                            </button>

                            {/* Destination */}
                            <div className="flex-1 min-w-0">
                                <WilayaSelect label="Destination" icon="location_on" placeholder="Rechercher destination..." value={toWilayaId}
                                    onChange={(code, name) => { setToWilayaId(code); setToCity(name); }} wilayas={wilayas} />
                            </div>

                            {/* Séparateur */}
                            <div className="w-px h-8 bg-gray-200 dark:bg-slate-800 shrink-0" />

                            {/* Date */}
                            <DateSelect date={date} onChange={setDate} />

                            {/* Séparateur */}
                            <div className="w-px h-8 bg-gray-200 dark:bg-slate-800 shrink-0" />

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
                    /* Empty / Hero State */
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 border border-slate-700/50">
                        {/* Dot grid pattern */}
                        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#4ade80_1px,transparent_1px)] [background-size:24px_24px]" />
                        {/* Glow */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-64 bg-brand-green/20 rounded-full blur-3xl pointer-events-none" />

                        <div className="relative flex flex-col items-center justify-center py-20 text-center px-6">
                            <div className="w-20 h-20 rounded-3xl bg-brand-green/20 border border-brand-green/30 flex items-center justify-center mb-6 shadow-xl shadow-brand-green/10">
                                <span className="material-symbols-outlined text-5xl text-brand-green">commute</span>
                            </div>
                            <h2 className="text-3xl font-black text-white mb-3 tracking-tight">
                                Où allez-vous <span className="text-brand-green">aujourd'hui ?</span>
                            </h2>
                            <p className="text-slate-400 max-w-sm text-sm leading-relaxed mb-8">
                                Sélectionnez votre départ et votre destination ci-dessus pour voir les trajets disponibles.
                            </p>

                            <div className="flex flex-col items-center gap-3 w-full max-w-sm">
                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Trajets populaires</p>
                                <div className="flex flex-wrap gap-2.5 justify-center">
                                    {[
                                        { from: 16, fromName: 'Alger', to: 31, toName: 'Oran' },
                                        { from: 16, fromName: 'Alger', to: 25, toName: 'Constantine' },
                                        { from: 31, fromName: 'Oran', to: 25, toName: 'Constantine' },
                                        { from: 9, fromName: 'Blida', to: 31, toName: 'Oran' },
                                    ].map(r => (
                                        <button key={`${r.from}-${r.to}`}
                                            onClick={() => { setFromWilayaId(r.from); setFromCity(r.fromName); setToWilayaId(r.to); setToCity(r.toName); setIsSearching(true); refetch(); }}
                                            className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-brand-green/20 border border-white/10 hover:border-brand-green/40 rounded-full text-sm font-bold text-slate-300 hover:text-white transition-all group">
                                            <span className="material-symbols-outlined text-slate-400 group-hover:text-brand-green text-sm transition-colors">trip_origin</span>
                                            {r.fromName}
                                            <span className="material-symbols-outlined text-slate-500 group-hover:text-brand-green/70 text-base transition-colors">arrow_forward</span>
                                            {r.toName}
                                            <span className="material-symbols-outlined text-slate-500 group-hover:text-brand-green text-sm transition-colors">location_on</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex gap-6">
                        {/* LEFT SIDEBAR - Filters */}
                        <aside className="w-56 shrink-0 hidden lg:block">
                            {/* Map widget */}
                            <div
                                onClick={() => {
                                    const params = new URLSearchParams();
                                    if (fromCity) params.set('from', fromCity);
                                    if (toCity) params.set('to', toCity);
                                    if (date) params.set('date', date);
                                    navigate(`/trips/search/map${params.toString() ? '?' + params.toString() : ''}`);
                                }}
                                className="relative w-full h-32 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-hidden mb-4 cursor-pointer group border border-gray-200 dark:border-slate-700 hover:border-brand-green/40 transition-all"
                            >
                                {/* Dot pattern background */}
                                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:12px_12px]" />
                                <div className="absolute top-3 right-3 bg-blue-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">Nouveau</div>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <div className="w-10 h-10 bg-white dark:bg-slate-700 rounded-xl flex items-center justify-center shadow-lg mb-2 group-hover:scale-110 transition-transform text-brand-green dark:text-brand-green">
                                        <span className="material-symbols-outlined text-xl">map</span>
                                    </div>
                                    <span className="text-xs font-black text-gray-700 dark:text-slate-300 bg-white/80 dark:bg-slate-800/80 px-3 py-1 rounded-full backdrop-blur-sm group-hover:bg-brand-green group-hover:text-white transition-colors">
                                        Recherche sur carte
                                    </span>
                                </div>
                            </div>

                            {/* Sort */}
                            <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 p-4 mb-4 transition-colors duration-200">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">Trier par</h3>
                                    <button onClick={() => { setSortBy('earliest'); setFilterTime([]); }} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">Tout effacer</button>
                                </div>
                                <div className="space-y-2">
                                    {[
                                        { id: 'earliest', label: 'Départ le plus tôt', icon: 'schedule' },
                                        { id: 'price', label: 'Prix le plus bas', icon: 'payments' },
                                    ].map(opt => (
                                        <label key={opt.id} className="flex items-center gap-3 cursor-pointer group">
                                            <div className={cn("w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                                                sortBy === opt.id ? "border-blue-600 bg-blue-600 dark:border-blue-500 dark:bg-blue-500" : "border-gray-300 dark:border-slate-600 group-hover:border-blue-400")}>
                                                {sortBy === opt.id && <div className="w-1.5 h-1.5 rounded-full bg-white dark:bg-slate-950" />}
                                            </div>
                                            <span className="text-sm text-gray-700 dark:text-slate-300 flex items-center gap-1.5">
                                                <span className="material-symbols-outlined text-base text-gray-400 dark:text-slate-500">{opt.icon}</span>
                                                {opt.label}
                                            </span>
                                            <input type="radio" className="sr-only" checked={sortBy === opt.id} onChange={() => setSortBy(opt.id)} />
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Departure Time */}
                            <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 p-4 mb-4 transition-colors duration-200">
                                <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Heure de départ</h3>
                                <div className="space-y-2">
                                    {[
                                        { id: 'before6', label: 'Avant 06:00' },
                                        { id: '6to12', label: '06:00 - 12:00' },
                                        { id: '12to18', label: '12:01 - 18:00' },
                                        { id: 'after18', label: 'Après 18:00' },
                                    ].map(opt => (
                                        <label key={opt.id} className="flex items-center gap-3 cursor-pointer group">
                                            <div className={cn("w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors",
                                                filterTime.includes(opt.id) ? "border-blue-600 bg-blue-600 dark:border-blue-500 dark:bg-blue-500" : "border-gray-300 dark:border-slate-600 group-hover:border-blue-400")}>
                                                {filterTime.includes(opt.id) && <span className="material-symbols-outlined text-white dark:text-slate-950 text-[10px]">check</span>}
                                            </div>
                                            <span className="text-sm text-gray-700 dark:text-slate-300">{opt.label}</span>
                                            <input type="checkbox" className="sr-only" checked={filterTime.includes(opt.id)} onChange={() => toggleTimeFilter(opt.id)} />
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Trust */}
                            <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 p-4 transition-colors duration-200">
                                <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Confiance et sécurité</h3>
                                <div className="space-y-2">
                                    {[
                                        { id: 'verified', label: 'Profil Vérifié', icon: 'verified_user' },
                                    ].map(opt => (
                                        <label key={opt.id} className="flex items-center gap-3 cursor-pointer group">
                                            <div className="w-4 h-4 rounded border-2 border-gray-300 dark:border-slate-600 group-hover:border-blue-400 flex items-center justify-center shrink-0 transition-colors" />
                                            <span className="text-sm text-gray-700 dark:text-slate-300 flex items-center gap-1.5">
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
                                    <p className="text-sm text-gray-500 dark:text-slate-400 capitalize">{displayDate} {fromCity && toCity ? `${fromCity} → ${toCity}` : ''}</p>
                                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                        {isLoading ? 'Recherche...' : `${sortedTrips.length} trajet${sortedTrips.length !== 1 ? 's' : ''} disponible${sortedTrips.length !== 1 ? 's' : ''}`}
                                    </h2>
                                </div>
                                <button onClick={() => setIsSearching(false)} className="text-sm text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-base">arrow_back</span>
                                    Modifier
                                </button>
                            </div>

                            {/* Trip Cards */}
                            {isLoading ? (
                                <div className="space-y-3">
                                    {[1, 2, 3, 4].map(i => (
                                        <div key={i} className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 p-5 animate-pulse transition-colors duration-200">
                                            <div className="flex gap-4">
                                                <div className="flex-1 space-y-3">
                                                    <div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-3/4" />
                                                    <div className="h-3 bg-gray-100 dark:bg-slate-800 rounded w-1/2" />
                                                </div>
                                                <div className="h-8 bg-gray-100 dark:bg-slate-800 rounded w-20" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : sortedTrips.length > 0 ? (
                                <div className="space-y-4">
                                    {sortedTrips.map((trip: any) => {
                                        const depTime = new Date(trip.departure?.time || trip.departure_time);
                                        const depTimeValid = depTime instanceof Date && !isNaN(depTime.getTime());
                                        const availableSeats = trip.seats?.available ?? trip.available_seats ?? 0;
                                        const pricePerSeat = trip.pricing?.perSeat ?? trip.price_per_seat;
                                        const fromCity = trip.from?.city ?? trip.from_city;
                                        const toCity = trip.to?.city ?? trip.to_city;
                                        const driverName = trip.driver?.fullName ?? trip.driver_name;
                                        const driverAvatarRaw = trip.driver?.avatarUrl ?? trip.driver_avatar;
                                        const driverAvatar = (driverAvatarRaw && driverAvatarRaw !== 'null') ? resolveMediaUrl(driverAvatarRaw) : null;
                                        const driverRating = trip.driver_rating;
                                        const estDuration = trip.distance?.durationMinutes ?? trip.est_duration;
                                        const isFull = availableSeats === 0;

                                        // Calculate arrival time
                                        let arrivalTimeStr = '--:--';
                                        if (depTimeValid && estDuration) {
                                            const arrTime = new Date(depTime);
                                            arrTime.setMinutes(arrTime.getMinutes() + estDuration);
                                            arrivalTimeStr = format(arrTime, 'HH:mm');
                                        }

                                        // Format the trip date
                                        const tripDateDay = depTimeValid ? format(depTime, 'dd') : '--';
                                        const tripDateMonth = depTimeValid ? format(depTime, 'MMM', { locale: fr }) : '';
                                        const tripDateWeekday = depTimeValid ? format(depTime, 'EEE', { locale: fr }) : '';
                                        const isTripToday = depTimeValid && depTime.toDateString() === new Date().toDateString();
                                        const isTripTomorrow = depTimeValid && depTime.toDateString() === new Date(Date.now() + 86400000).toDateString();

                                        return (
                                            <div key={trip.id}
                                                onClick={() => !isFull && navigate(`/passenger/trips/${trip.id}`)}
                                                className={cn(
                                                    "relative bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 overflow-hidden transition-all group duration-300",
                                                    isFull ? "opacity-50 cursor-not-allowed" : "hover:border-brand-green/40 dark:hover:border-brand-green/30 hover:shadow-lg hover:shadow-brand-green/5 cursor-pointer"
                                                )}>
                                                {/* Accent top line */}
                                                <div className={cn("absolute top-0 left-0 right-0 h-0.5", isFull ? "bg-gray-200 dark:bg-slate-700" : "bg-gradient-to-r from-brand-green via-emerald-400 to-teal-400")} />

                                                <div className="flex items-stretch">
                                                    {/* Date badge */}
                                                    <div className={cn(
                                                        "flex flex-col items-center justify-center px-5 py-4 border-r border-gray-100 dark:border-slate-800 shrink-0 min-w-[80px]",
                                                        isTripToday ? "bg-brand-green/5 dark:bg-brand-green/10" : "bg-gray-50/80 dark:bg-slate-800/30"
                                                    )}>
                                                        <span className={cn(
                                                            "text-[10px] font-black uppercase tracking-widest mb-0.5",
                                                            isTripToday ? "text-brand-green" : isTripTomorrow ? "text-blue-500 dark:text-blue-400" : "text-gray-400 dark:text-slate-500"
                                                        )}>
                                                            {isTripToday ? "Auj." : isTripTomorrow ? "Demain" : tripDateWeekday}
                                                        </span>
                                                        <span className={cn(
                                                            "text-2xl font-black leading-none",
                                                            isTripToday ? "text-brand-green" : "text-gray-800 dark:text-white"
                                                        )}>
                                                            {tripDateDay}
                                                        </span>
                                                        <span className={cn(
                                                            "text-[10px] font-bold uppercase mt-0.5",
                                                            isTripToday ? "text-brand-green/70" : "text-gray-400 dark:text-slate-500"
                                                        )}>
                                                            {tripDateMonth}
                                                        </span>
                                                    </div>

                                                    {/* Main content */}
                                                    <div className="flex-1 p-5">
                                                        <div className="flex items-center gap-6">
                                                            {/* Time + Route */}
                                                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                                                <div className="text-right shrink-0">
                                                                    <p className="text-xl font-black text-gray-900 dark:text-white tracking-tight">{depTimeValid ? format(depTime, 'HH:mm') : '--:--'}</p>
                                                                    <p className="text-[11px] text-gray-500 dark:text-slate-400 font-semibold mt-0.5">{fromCity}</p>
                                                                </div>
                                                                <div className="flex-1 flex flex-col items-center gap-1 min-w-[60px]">
                                                                    <div className="flex items-center w-full gap-1">
                                                                        <div className="w-2.5 h-2.5 rounded-full border-2 border-brand-green shrink-0" />
                                                                        <div className="flex-1 h-px bg-gradient-to-r from-brand-green/40 via-gray-200 dark:via-slate-700 to-gray-300 dark:to-slate-600 relative">
                                                                            <div className="absolute inset-0 flex items-center justify-center">
                                                                                <span className="text-[10px] text-gray-400 dark:text-slate-500 font-bold bg-white dark:bg-slate-900 px-1.5 rounded">
                                                                                    {estDuration ? `${Math.floor(estDuration / 60)}h${estDuration % 60 > 0 ? String(estDuration % 60).padStart(2, '0') : ''}` : '~'}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                        <div className="w-2.5 h-2.5 rounded-full bg-gray-400 dark:bg-slate-500 shrink-0" />
                                                                    </div>
                                                                </div>
                                                                <div className="shrink-0">
                                                                    <p className="text-xl font-black text-gray-400 dark:text-slate-500 tracking-tight">{arrivalTimeStr}</p>
                                                                    <p className="text-[11px] text-gray-500 dark:text-slate-400 font-semibold mt-0.5">{toCity}</p>
                                                                </div>
                                                            </div>

                                                            {/* Divider */}
                                                            <div className="w-px h-12 bg-gray-100 dark:bg-slate-800 shrink-0 hidden sm:block" />

                                                            {/* Driver */}
                                                            <div className="flex items-center gap-2.5 shrink-0 hidden sm:flex">
                                                                <div className="relative">
                                                                    <img src={driverAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(driverName)}&background=22c55e&color=fff&size=40`}
                                                                        className="w-10 h-10 rounded-full object-cover border-2 border-gray-100 dark:border-slate-700 group-hover:border-brand-green/30 transition-colors" alt={driverName}
                                                                        onError={(e) => {
                                                                            const target = e.target as HTMLImageElement;
                                                                            target.onerror = null;
                                                                            target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(driverName)}&background=22c55e&color=fff&size=40`;
                                                                        }}
                                                                    />
                                                                    {driverRating && Number(driverRating) >= 4.5 && (
                                                                        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900">
                                                                            <span className="material-symbols-outlined text-white text-[8px]">check</span>
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div>
                                                                    <p className="text-sm font-bold text-gray-800 dark:text-slate-200">{driverName?.split(' ')[0]}</p>
                                                                    <div className="flex items-center gap-0.5">
                                                                        <span className="material-symbols-outlined text-amber-400 text-xs fill-1">star</span>
                                                                        <span className="text-xs text-gray-500 dark:text-slate-400 font-semibold">
                                                                            {driverRating ? Number(driverRating).toFixed(1) : 'Nouveau'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Divider */}
                                                            <div className="w-px h-12 bg-gray-100 dark:bg-slate-800 shrink-0 hidden sm:block" />

                                                            {/* Seats */}
                                                            <div className="text-center shrink-0 hidden md:block">
                                                                <p className="text-[10px] text-gray-400 dark:text-slate-500 font-bold uppercase tracking-wider">Places</p>
                                                                <p className={cn("text-sm font-black mt-0.5", isFull ? "text-red-500 dark:text-red-400" : availableSeats <= 2 ? "text-amber-500 dark:text-amber-400" : "text-gray-700 dark:text-slate-300")}>
                                                                    {isFull ? 'Complet' : `${availableSeats} libre${availableSeats > 1 ? 's' : ''}`}
                                                                </p>
                                                            </div>

                                                            {/* Price */}
                                                            <div className="text-right shrink-0 pl-2">
                                                                {isFull ? (
                                                                    <p className="text-lg font-black text-gray-400 dark:text-slate-600">Complet</p>
                                                                ) : (
                                                                    <>
                                                                        <p className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">{Number(pricePerSeat).toLocaleString()} <span className="text-xs font-bold text-gray-400 dark:text-slate-500">DA</span></p>
                                                                        <p className="text-[10px] text-gray-400 dark:text-slate-500 font-semibold">par place</p>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Tags row */}
                                                        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-50 dark:border-slate-800/50">
                                                            {isTripToday && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-green/10 dark:bg-brand-green/20 text-brand-green text-[10px] font-black uppercase tracking-wider border border-brand-green/20">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-green animate-pulse" /> Aujourd'hui
                                                                </span>
                                                            )}
                                                            {isTripTomorrow && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-[10px] font-black uppercase tracking-wider border border-blue-100 dark:border-blue-800/50">
                                                                    Demain
                                                                </span>
                                                            )}
                                                            {availableSeats <= 2 && !isFull && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 text-[10px] font-black border border-orange-100 dark:border-orange-800/50">
                                                                    <span className="material-symbols-outlined text-[10px]">warning</span> Bientôt complet
                                                                </span>
                                                            )}
                                                            <div className="ml-auto flex items-center gap-2">
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50 dark:bg-slate-800 text-gray-400 dark:text-slate-500 text-[10px] font-bold border border-gray-100 dark:border-slate-700">
                                                                    <span className="material-symbols-outlined text-[10px]">airline_seat_recline_extra</span>
                                                                    Max. {trip.seats?.total ?? trip.max_passengers ?? 4}
                                                                </span>
                                                                {!isFull && (
                                                                    <span className="material-symbols-outlined text-gray-300 dark:text-slate-700 text-base group-hover:text-brand-green group-hover:translate-x-0.5 transition-all">arrow_forward</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 py-20 text-center transition-colors duration-200">
                                    <span className="material-symbols-outlined text-5xl text-gray-200 dark:text-slate-700 mb-4 block">commute</span>
                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Aucun trajet trouvé</h3>
                                    <p className="text-gray-500 dark:text-slate-400 text-sm max-w-sm mx-auto">Essayez de modifier vos critères de recherche ou de changer la date.</p>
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
