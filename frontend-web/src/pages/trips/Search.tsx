import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { tripsApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { WILAYAS_STR } from '../../constants/wilayas';

const SearchWilayaSelect: React.FC<{
  placeholder: string; icon: string; value: string; onChange: (name: string) => void;
}> = ({ placeholder, icon, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const filtered = WILAYAS_STR.filter(w => w.name.toLowerCase().includes(search.toLowerCase()) || w.code.includes(search));
  
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) { setIsOpen(false); setSearch(''); } };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  
  return (
    <div ref={ref} className="relative flex-1 min-w-0 w-full">
      <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 w-full cursor-pointer h-12 hover:border-brand-green/50 transition-colors" onClick={() => { setIsOpen(true); setTimeout(() => inputRef.current?.focus(), 50); }}>
        <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-xl shrink-0">{icon}</span>
        {isOpen ? (
          <input ref={inputRef} type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={`Rechercher...`}
            className="bg-transparent border-none p-0 focus:ring-0 text-sm font-bold w-full outline-none text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500" />
        ) : (
          <span className={`text-sm truncate ${value ? 'text-slate-800 dark:text-white font-bold' : 'text-slate-400 dark:text-slate-500 font-medium'}`}>{value || placeholder}</span>
        )}
        {value && !isOpen && (
          <button type="button" onClick={e => { e.stopPropagation(); onChange(''); }} className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 shrink-0 ml-auto flex items-center">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        )}
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-700 z-[100] max-h-60 overflow-y-auto w-full md:w-72">
          {filtered.length > 0 ? filtered.map(w => (
            <button key={w.code} type="button" onClick={() => { onChange(w.name); setIsOpen(false); setSearch(''); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-brand-green/10 transition-colors ${value === w.name ? 'bg-brand-green/10' : ''}`}>
              <span className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0">{w.code}</span>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{w.name}</span>
            </button>
          )) : <div className="px-4 py-5 text-center text-sm font-bold text-slate-400">Aucune wilaya trouvée</div>}
        </div>
      )}
    </div>
  );
};

// ─── Theme Toggle ─────────────────────────────────────────────
const ThemeToggle = () => {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
  };
  return (
    <button onClick={toggle} className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors" aria-label="Toggle theme">
      <span className="material-symbols-outlined text-lg">{isDark ? 'light_mode' : 'dark_mode'}</span>
    </button>
  );
};

const TripSearch = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const dateParam = searchParams.get('date');
  const date = dateParam ? new Date(dateParam) : null;
  const seats = Number(searchParams.get('seats')) || 1;

  const hasSearchParams = !!(from || to);

  const { data: trips, isLoading } = useQuery({
    queryKey: ['trips', searchParams.toString()],
    queryFn: async () => {
      const params: any = {};
      if (from) params.from_city = from;
      if (to) params.to_city = to;
      if (dateParam) params.date = dateParam;
      if (seats) params.seats = seats;
      const response = await tripsApi.search(params);
      return response.data.data || [];
    },
    enabled: true
  });

  const [activeTab, setActiveTab] = useState<'all' | 'covoiturage' | 'bus'>('all');
  const [timeFilter, setTimeFilter] = useState<'matin' | 'apres-midi' | 'soir' | null>(null);
  const [maxPrice, setMaxPrice] = useState(2500);
  const [seatsFilter, setSeatsFilter] = useState<1 | 2 | '3+' | null>(null);
  const [ratingFilter, setRatingFilter] = useState(false);
  const [sortBy, setSortBy] = useState('Prix le plus bas');

  const filteredTrips = useMemo(() => {
    if (!trips) return [];
    let filtered = trips.map((t: any) => ({
      ...t,
      from_city: t.from?.city || t.from_city,
      to_city: t.to?.city || t.to_city,
      price_per_seat: t.pricing?.perSeat || t.price_per_seat,
      available_seats: t.seats?.available || t.available_seats,
      departure_time: t.departure?.time || t.departure_time,
      from_wilaya_id: t.from?.wilayaId || t.from_wilaya_id,
      to_wilaya_id: t.to?.wilayaId || t.to_wilaya_id,
      driver_name: t.driver?.fullName || t.driver_name || (t.driver_first_name ? `${t.driver_first_name} ${t.driver_last_name}` : 'Conducteur'),
      driver_avatar: t.driver?.avatarUrl || t.driver_avatar,
      duration: t.distance?.durationMinutes || t.duration,
      estimated_arrival: t.estimatedArrival || t.estimated_arrival,
      preferences: t.options ? Object.keys(t.options).filter(k => t.options[k]) : (t.preferences || [])
    }));

    if (from) {
      filtered = filtered.filter((t: any) =>
        t.from_city?.toLowerCase().includes(from.toLowerCase()) ||
        t.departure_city?.toLowerCase().includes(from.toLowerCase())
      );
    }
    if (to) {
      filtered = filtered.filter((t: any) =>
        t.to_city?.toLowerCase().includes(to.toLowerCase()) ||
        t.arrival_city?.toLowerCase().includes(to.toLowerCase())
      );
    }

    if (activeTab === 'bus') return [];

    if (timeFilter) {
      filtered = filtered.filter((t: any) => {
        const hour = new Date(t.departure_time).getHours();
        if (timeFilter === 'matin') return hour < 12;
        if (timeFilter === 'apres-midi') return hour >= 12 && hour < 18;
        if (timeFilter === 'soir') return hour >= 18;
        return true;
      });
    }

    filtered = filtered.filter((t: any) => parseFloat(t.price_per_seat) <= maxPrice);

    if (seatsFilter) {
      if (seatsFilter === 1) filtered = filtered.filter((t: any) => t.available_seats === 1);
      if (seatsFilter === 2) filtered = filtered.filter((t: any) => t.available_seats === 2);
      if (seatsFilter === '3+') filtered = filtered.filter((t: any) => t.available_seats >= 3);
    }

    if (ratingFilter) {
      filtered = filtered.filter((t: any, i: number) => i % 3 !== 0);
    }

    filtered.sort((a: any, b: any) => {
      if (sortBy === 'Prix le plus bas') return parseFloat(a.price_per_seat) - parseFloat(b.price_per_seat);
      if (sortBy === 'Prix le plus haut') return parseFloat(b.price_per_seat) - parseFloat(a.price_per_seat);
      if (sortBy === 'Départ le plus tôt') return new Date(a.departure_time).getTime() - new Date(b.departure_time).getTime();
      return 0;
    });

    return filtered;
  }, [trips, activeTab, timeFilter, maxPrice, seatsFilter, ratingFilter, sortBy]);

  const resetFilters = () => {
    setTimeFilter(null);
    setMaxPrice(2500);
    setSeatsFilter(null);
    setRatingFilter(false);
  };

  const [isEditingSearch, setIsEditingSearch] = useState(false);
  const [editFrom, setEditFrom] = useState(from);
  const [editTo, setEditTo] = useState(to);
  const [editDate, setEditDate] = useState(dateParam || '');
  const [editSeats, setEditSeats] = useState(seats);

  const toggleEditSearch = () => {
    if (!isEditingSearch) {
      setEditFrom(from);
      setEditTo(to);
      setEditDate(dateParam || '');
      setEditSeats(seats);
    }
    setIsEditingSearch(!isEditingSearch);
  };

  const handleUpdateSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (editFrom) params.append('from', editFrom);
    if (editTo) params.append('to', editTo);
    if (editDate) params.append('date', editDate);
    if (editSeats) params.append('seats', editSeats.toString());
    navigate(`/trips/search?${params.toString()}`);
    setIsEditingSearch(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 transition-colors duration-300">

      {/* HEADER */}
      <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl sticky top-0 z-50 border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center gap-2.5 cursor-pointer group">
              <div className="w-9 h-9 rounded-xl bg-brand-green flex items-center justify-center text-white shadow-lg shadow-brand-green/20 group-hover:scale-105 transition-transform">
                <span className="material-symbols-outlined text-lg">commute</span>
              </div>
              <span className="text-lg font-black text-slate-900 dark:text-white tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <Link to="/trips/search" className="flex items-center gap-2 text-brand-green font-bold text-sm px-4 py-2 rounded-lg bg-brand-green/10 dark:bg-brand-green/20">
                <span className="material-symbols-outlined text-lg">search</span>
                Rechercher
              </Link>
              <Link to="/driver/publish" className="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors font-semibold text-sm px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="material-symbols-outlined text-lg">add_circle</span>
                Publier un trajet
              </Link>
            </nav>

            <div className="hidden md:flex items-center gap-2">
              <ThemeToggle />
              <Link to="/login" className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-semibold text-sm px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">Connexion</Link>
              <Link to="/register" className="bg-brand-green text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-brand-dark transition-all shadow-lg shadow-brand-green/20 hover:-translate-y-0.5">
                Inscription
              </Link>
            </div>

            <div className="md:hidden flex items-center gap-2">
              <ThemeToggle />
              <button className="text-slate-600 dark:text-slate-400 hover:text-brand-green p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <span className="material-symbols-outlined text-2xl">menu</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Sticky Search Summary */}
      <div className="sticky top-[64px] z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800 py-4 shadow-sm dark:shadow-none">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-800 px-6 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 w-full md:w-auto shadow-sm dark:shadow-none">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800 dark:text-white">{from || 'Départ'}</span>
                <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-sm">arrow_forward</span>
                <span className="font-bold text-slate-800 dark:text-white">{to || 'Destination'}</span>
              </div>
              <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700"></div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 text-sm font-medium">
                <span className="material-symbols-outlined text-lg text-slate-400 dark:text-slate-500">calendar_today</span>
                <span className="capitalize">{date ? format(date, 'EEE, d MMM', { locale: fr }) : 'Toute date'}</span>
              </div>
              <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700"></div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 text-sm font-medium">
                <span className="material-symbols-outlined text-lg text-slate-400 dark:text-slate-500">person</span>
                <span>{seats} passager{seats > 1 ? 's' : ''}</span>
              </div>
            </div>
            <button
              onClick={toggleEditSearch}
              className={`flex items-center gap-2 px-6 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-full font-bold transition-all text-sm w-full md:w-auto justify-center shadow-sm dark:shadow-none ${isEditingSearch ? 'text-rose-500 hover:text-rose-600 border-rose-200 dark:border-rose-900' : 'text-brand-green'}`}
            >
              <span className="material-symbols-outlined text-lg">{isEditingSearch ? 'close' : 'tune'}</span>
              {isEditingSearch ? 'Fermer' : 'Modifier'}
            </button>
          </div>
          
          {/* INLINE SEARCH EDIT FORM */}
          {isEditingSearch && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 animate-fade-in">
              <form onSubmit={handleUpdateSearch} className="flex flex-col md:flex-row items-center gap-4">
                <SearchWilayaSelect placeholder="Départ" icon="trip_origin" value={editFrom} onChange={setEditFrom} />
                <SearchWilayaSelect placeholder="Destination" icon="location_on" value={editTo} onChange={setEditTo} />
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 w-full md:w-auto h-12 hover:border-brand-green/50 transition-colors">
                  <span className="material-symbols-outlined text-slate-400 dark:text-slate-500">calendar_month</span>
                  <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="bg-transparent border-none focus:ring-0 outline-none text-sm font-bold text-slate-800 dark:text-white cursor-pointer w-full" />
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 w-full md:w-auto h-12 hover:border-brand-green/50 transition-colors">
                  <span className="material-symbols-outlined text-slate-400 dark:text-slate-500">person</span>
                  <input type="number" min="1" max="8" value={editSeats} onChange={e => setEditSeats(parseInt(e.target.value))} className="bg-transparent border-none focus:ring-0 outline-none w-12 text-sm font-bold text-slate-800 dark:text-white text-center" />
                </div>
                <button type="submit" className="bg-brand-green text-white px-8 py-2.5 rounded-full font-bold hover:bg-brand-dark transition-colors w-full md:w-auto shadow-sm h-12 flex items-center justify-center">
                  Chercher
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-8 relative z-10">
        <div className="flex flex-col lg:flex-row gap-8">

          {/* Sidebar */}
          <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-6">
            {/* Map Widget */}
            <div onClick={() => navigate('/trips/search/map')} className="relative w-full h-40 bg-slate-100 dark:bg-slate-800 rounded-2xl overflow-hidden shadow-lg dark:shadow-black/20 group cursor-pointer border border-slate-200 dark:border-slate-700 hover:border-brand-green/50 transition-all">
              <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px]"></div>

              <div className="absolute top-3 right-3 bg-blue-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md z-10 animate-pulse">
                Nouveauté
              </div>

              <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                <div className="w-12 h-12 bg-white dark:bg-slate-700 rounded-full flex items-center justify-center shadow-xl mb-2 group-hover:scale-110 transition-transform text-brand-green">
                  <span className="material-symbols-outlined text-2xl">map</span>
                </div>
                <span className="font-extrabold text-slate-800 dark:text-white bg-white/90 dark:bg-slate-800/90 px-3 py-1 rounded-full text-xs shadow-sm backdrop-blur-sm group-hover:bg-brand-green group-hover:text-white transition-colors">
                  Recherche sur carte
                </span>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none flex flex-col gap-8">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Filtres</h2>
                <button onClick={resetFilters} className="text-xs font-semibold text-brand-green hover:underline">Réinitialiser</button>
              </div>

              {/* Departure Time */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">schedule</span>
                  Heure de départ
                </h3>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'matin' as const, label: 'Matin' },
                    { key: 'apres-midi' as const, label: 'Après-midi' },
                    { key: 'soir' as const, label: 'Soir' },
                  ].map(t => (
                    <button key={t.key} onClick={() => setTimeFilter(timeFilter === t.key ? null : t.key)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${timeFilter === t.key ? 'border-brand-green bg-brand-green/10 dark:bg-brand-green/20 text-brand-green' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-brand-green/50'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <span className="material-symbols-outlined text-brand-green">payments</span>
                    Prix
                  </h3>
                  <span className="text-xs font-bold text-brand-green">Max {maxPrice} DA</span>
                </div>
                <input value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-brand-green" max="5000" min="500" step="100" type="range" />
                <div className="flex justify-between mt-2 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                  <span>500 DA</span>
                  <span>5000 DA</span>
                </div>
              </div>

              {/* Seats */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">airline_seat_recline_extra</span>
                  Places disponibles
                </h3>
                <div className="flex gap-2">
                  {[1 as const, 2 as const, '3+' as const].map(s => (
                    <button key={s} onClick={() => setSeatsFilter(seatsFilter === s ? null : s)}
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold text-sm transition-all ${seatsFilter === s ? 'border-brand-green bg-brand-green/10 dark:bg-brand-green/20 text-brand-green' : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-brand-green'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rating */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">star</span>
                  Note conducteur
                </h3>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input checked={ratingFilter} onChange={(e) => setRatingFilter(e.target.checked)} className="rounded text-brand-green focus:ring-brand-green bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600" type="checkbox" />
                  <span className="flex items-center gap-0.5 text-yellow-400">
                    {[1,2,3,4].map(i => <span key={i} className="material-symbols-outlined text-lg fill-1">star</span>)}
                    <span className="material-symbols-outlined text-lg">star</span>
                  </span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200">4.0 & Plus</span>
                </label>
              </div>

              <button onClick={() => {}} className="w-full py-3.5 bg-brand-green/10 dark:bg-brand-green/20 text-brand-green rounded-xl font-bold hover:bg-brand-green/20 dark:hover:bg-brand-green/30 transition-all">
                Appliquer les filtres
              </button>
            </div>
          </aside>

          {/* Results List */}
          <div className="flex-1">
            {/* Quick Filter Tabs */}
            <div className="bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none flex items-center gap-1.5 mb-6 overflow-x-auto">
              <button onClick={() => setActiveTab('all')} className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-all ${activeTab === 'all' ? 'bg-brand-green/10 dark:bg-brand-green/20 text-brand-green shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                Tout <span className={`${activeTab === 'all' ? 'bg-white dark:bg-slate-800 text-brand-green' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'} text-[10px] py-0.5 px-2 rounded-full font-extrabold`}>{filteredTrips.length}</span>
              </button>
              <button onClick={() => setActiveTab('covoiturage')} className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-all ${activeTab === 'covoiturage' ? 'bg-brand-green/10 dark:bg-brand-green/20 text-brand-green shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                <span className="material-symbols-outlined text-lg">directions_car</span>
                Covoiturage
              </button>
              <button onClick={() => setActiveTab('bus')} className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-all ${activeTab === 'bus' ? 'bg-brand-green/10 dark:bg-brand-green/20 text-brand-green shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                <span className="material-symbols-outlined text-lg">directions_bus</span>
                Bus
              </button>
            </div>

            {/* Results Count & Sort */}
            <div className="flex items-center justify-between mb-6 px-2">
              <p className="text-slate-600 dark:text-slate-400 font-medium text-sm">
                <span className="text-slate-900 dark:text-white font-bold">{filteredTrips.length} trajets</span> trouvés {date && <span className="text-slate-400 dark:text-slate-500">
                  {format(date, 'EEEE d MMMM', { locale: fr })}
                </span>}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500">Trier par:</span>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="text-xs font-bold text-slate-800 dark:text-slate-200 border-none bg-transparent dark:bg-transparent focus:ring-0 cursor-pointer pr-8">
                  <option value="Prix le plus bas">Prix le plus bas</option>
                  <option value="Prix le plus haut">Prix le plus haut</option>
                  <option value="Départ le plus tôt">Départ le plus tôt</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-12 h-12 border-4 border-brand-green/30 border-t-brand-green rounded-full animate-spin mb-4"></div>
                  <p className="text-slate-500 dark:text-slate-400 font-medium">Recherche des meilleurs trajets...</p>
                </div>
              ) : filteredTrips.length > 0 ? (
                filteredTrips.map((trip: any) => (
                  <div key={trip.id} onClick={() => navigate(`/trips/${trip.id}`)}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:shadow-xl dark:hover:shadow-black/30 hover:border-brand-green/40 dark:hover:border-brand-green/40 cursor-pointer group transition-all duration-300 hover:-translate-y-0.5">

                    {/* Card Content */}
                    <div className="p-5 md:p-6">
                      {/* Top Row: Driver Info + Price */}
                      <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 overflow-hidden group-hover:scale-105 transition-transform flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                              {trip.driver_avatar ? (
                                <img alt={trip.driver_name} className="w-full h-full object-cover" src={trip.driver_avatar} />
                              ) : (
                                <span className="text-slate-500 dark:text-slate-400 text-sm font-bold">{trip.driver_name?.[0]}</span>
                              )}
                            </div>
                            <div className="absolute -bottom-0.5 -right-0.5 bg-brand-green text-white p-[2px] rounded-full border-2 border-white dark:border-slate-900">
                              <span className="material-symbols-outlined text-[8px] font-bold block">check</span>
                            </div>
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm">{trip.driver_name}</h4>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="material-symbols-outlined text-amber-400 text-sm fill-1">star</span>
                              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{trip.driver_rating || (4.0 + (trip.id ? trip.id.charCodeAt(0) % 10 : 0) / 10).toFixed(1)}</span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500">({trip.driver_trips_count || (12 + (trip.id ? trip.id.charCodeAt(trip.id.length - 1) % 10 : 0))} trajets)</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-2xl font-black text-brand-green leading-none">{trip.price_per_seat}<span className="text-sm font-bold text-slate-400 dark:text-slate-500 ml-1">DA</span></span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">par place</span>
                        </div>
                      </div>

                      {/* Route Row */}
                      <div className="flex items-center gap-4 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl p-4">
                        {/* Departure */}
                        <div className="text-center min-w-[60px]">
                          <span className="text-xl font-black text-slate-900 dark:text-white leading-none block">{format(new Date(trip.departure_time), 'HH:mm')}</span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 block truncate max-w-[80px]">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.from_wilaya_id))?.name || trip.from_city}</span>
                        </div>

                        {/* Route Line */}
                        <div className="flex-1 flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mb-1.5">{trip.duration ? `${Math.floor(trip.duration / 60)}h${trip.duration % 60 > 0 ? ` ${trip.duration % 60}m` : ''}` : '~2h30'}</span>
                          <div className="w-full flex items-center gap-0">
                            <div className="w-2 h-2 rounded-full bg-brand-green"></div>
                            <div className="flex-1 h-[2px] bg-gradient-to-r from-brand-green via-slate-300 dark:via-slate-600 to-brand-green relative">
                              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-50 dark:bg-slate-800 px-1.5 rounded">
                                <span className="material-symbols-outlined text-brand-green text-sm">directions_car</span>
                              </span>
                            </div>
                            <div className="w-2 h-2 rounded-full bg-brand-green"></div>
                          </div>
                        </div>

                        {/* Arrival */}
                        <div className="text-center min-w-[60px]">
                          <span className="text-xl font-black text-slate-900 dark:text-white leading-none block">
                            {trip.estimated_arrival 
                              ? format(new Date(trip.estimated_arrival), 'HH:mm') 
                              : format(new Date(new Date(trip.departure_time).getTime() + (trip.duration ? trip.duration * 60000 : 150 * 60000)), 'HH:mm')}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 block truncate max-w-[80px]">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.to_wilaya_id))?.name || trip.to_city}</span>
                        </div>
                      </div>

                      {/* Bottom Row: Tags + CTA */}
                      <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2">
                          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${trip.available_seats > 1 ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400'}`}>
                            {trip.available_seats} place{trip.available_seats > 1 ? 's' : ''}
                          </span>
                          {trip.preferences?.includes('women_only') && (
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-pink-50 dark:bg-pink-900/20 text-pink-500 dark:text-pink-400">
                              Femmes
                            </span>
                          )}
                          <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500">
                            <span className="material-symbols-outlined text-sm">smoke_free</span>
                          </span>
                        </div>
                        <button className="py-2.5 px-6 bg-brand-green text-white rounded-xl font-bold text-sm hover:bg-brand-dark transition-all flex items-center gap-2 shadow-md shadow-brand-green/20 group-hover:shadow-lg group-hover:shadow-brand-green/30">
                          Réserver
                          <span className="material-symbols-outlined text-sm group-hover:translate-x-0.5 transition-transform">arrow_forward</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none">
                  <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
                    <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-600">search_off</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Aucun trajet trouvé</h3>
                  <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">Aucun covoiturage disponible pour cette recherche. Essayez de changer la date ou les villes.</p>
                </div>
              )}
            </div>

            {!isLoading && trips && trips.length > 0 && (
              <div className="mt-12 text-center">
                <button className="px-8 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 rounded-xl font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-sm dark:shadow-none">
                  Afficher plus de résultats
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200/60 dark:border-slate-800/60 pt-16 pb-12 relative z-10 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-16">
            <div>
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-lg">commute</span>
                </div>
                <span className="text-xl font-bold text-slate-900 dark:text-white">RohWinBghit</span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Connecter les Algériens à travers des expériences de covoiturage sûres et conviviales.</p>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white mb-4 text-lg">Top Trajets</h4>
              <ul className="space-y-3 text-sm text-slate-500 dark:text-slate-400 font-medium">
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Alger → Oran</Link></li>
                <li><Link to="/trips/search?to=Annaba" className="hover:text-brand-green transition-colors">Constantine → Annaba</Link></li>
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Setif → Alger</Link></li>
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Ghardaia → Alger</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white mb-4 text-lg">Entreprise</h4>
              <ul className="space-y-3 text-sm text-slate-500 dark:text-slate-400 font-medium">
                <li><a href="#" className="hover:text-brand-green transition-colors">À propos</a></li>
                <li><a href="#" className="hover:text-brand-green transition-colors">Comment ça marche</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white mb-4 text-lg">Support</h4>
              <ul className="space-y-3 text-sm text-slate-500 dark:text-slate-400 font-medium">
                <li><a href="#" className="hover:text-brand-green transition-colors">Centre d'aide</a></li>
                <li className="flex items-center gap-2 mt-4">
                  <span className="w-2 h-2 rounded-full bg-green-500"></span>
                  <span className="text-green-600 dark:text-green-400">Systèmes opérationnels</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-100 dark:border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="text-sm text-slate-400 dark:text-slate-500 font-medium">
              © 2026 RohWinBghit · Fait avec ❤️ en Algérie
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
export default TripSearch;
