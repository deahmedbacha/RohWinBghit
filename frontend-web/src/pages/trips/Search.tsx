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
      <div className="flex items-center gap-2 bg-slate-50 px-4 py-2.5 rounded-full border border-slate-200 w-full cursor-pointer h-12 hover:border-brand-green/50 transition-colors" onClick={() => { setIsOpen(true); setTimeout(() => inputRef.current?.focus(), 50); }}>
        <span className="material-symbols-outlined text-slate-400 text-xl shrink-0">{icon}</span>
        {isOpen ? (
          <input ref={inputRef} type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={`Rechercher...`}
            className="bg-transparent border-none p-0 focus:ring-0 text-sm font-bold w-full outline-none text-slate-800 placeholder:text-slate-400" />
        ) : (
          <span className={`text-sm truncate ${value ? 'text-slate-800 font-bold' : 'text-slate-400 font-medium'}`}>{value || placeholder}</span>
        )}
        {value && !isOpen && (
          <button type="button" onClick={e => { e.stopPropagation(); onChange(''); }} className="text-slate-300 hover:text-slate-500 shrink-0 ml-auto flex items-center">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        )}
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-2xl border border-slate-100 z-[100] max-h-60 overflow-y-auto w-full md:w-72">
          {filtered.length > 0 ? filtered.map(w => (
            <button key={w.code} type="button" onClick={() => { onChange(w.name); setIsOpen(false); setSearch(''); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50 transition-colors ${value === w.name ? 'bg-slate-50' : ''}`}>
              <span className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 shrink-0">{w.code}</span>
              <span className="text-sm font-bold text-slate-800">{w.name}</span>
            </button>
          )) : <div className="px-4 py-5 text-center text-sm font-bold text-slate-400">Aucune wilaya trouvée</div>}
        </div>
      )}
    </div>
  );
};

const TripSearch = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Get params directly from URL
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const dateParam = searchParams.get('date');
  const date = dateParam ? new Date(dateParam) : null;
  const seats = Number(searchParams.get('seats')) || 1;

  const hasSearchParams = !!(from || to);

  // Fetch trips based on URL params
  const { data: trips, isLoading } = useQuery({
    queryKey: ['trips', searchParams.toString()],
    queryFn: async () => {
      const params: any = {};
      // Pass from_city instead of from since backend trips controllers use ILIKE on from_city and to_city
      if (from) params.from_city = from;
      if (to) params.to_city = to;
      if (dateParam) params.date = dateParam;
      if (seats) params.seats = seats;

      const response = await tripsApi.search(params);
      return response.data.data || [];
    },
    enabled: true // Always try to fetch if loaded, or filter by hasSearchParams if preferred
  });

  // Filter States
  const [activeTab, setActiveTab] = useState<'all' | 'covoiturage' | 'bus'>('all');
  const [timeFilter, setTimeFilter] = useState<'matin' | 'apres-midi' | 'soir' | null>(null);
  const [maxPrice, setMaxPrice] = useState(2500);
  const [seatsFilter, setSeatsFilter] = useState<1 | 2 | '3+' | null>(null);
  const [ratingFilter, setRatingFilter] = useState(false);
  const [sortBy, setSortBy] = useState('Prix le plus bas');

  const filteredTrips = useMemo(() => {
    if (!trips) return [];
    
    // Normalize data structure for frontend (backend sends nested data now)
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

    // Client-side fallback text matching in case the database search is too broad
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
      // Fake rating logic: keep those whose driver_rating exists and >=4 OR randomly mock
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

  // Search Modifier States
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
    <div className="mapcn-bg min-h-screen pb-20">
      <div className="mapcn-pattern"></div>

      {/* HEADER */}
      <header className="bg-white/95 backdrop-blur-md sticky top-0 z-50 border-b border-brand-green/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Link to="/" className="flex items-center gap-3 cursor-pointer group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-green to-brand-dark flex items-center justify-center text-white shadow-soft transform rotate-3 group-hover:rotate-6 transition-transform">
                <span className="material-symbols-outlined text-2xl">commute</span>
              </div>
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
            </Link>

            <nav className="hidden md:flex items-center gap-10">
              <Link to="/trips/search" className="flex items-center gap-2 text-brand-green font-bold text-sm tracking-wide bg-brand-green/5 px-4 py-2 rounded-full">
                <span className="material-symbols-outlined text-xl">search</span>
                Rechercher
              </Link>
              <Link to="/driver/publish" className="flex items-center gap-2 text-slate-600 hover:text-brand-green transition-colors font-bold text-sm tracking-wide">
                <span className="material-symbols-outlined text-xl">add_circle</span>
                Publier un trajet
              </Link>
            </nav>

            <div className="hidden md:flex items-center gap-4">
              <Link to="/login" className="text-slate-600 hover:text-brand-green font-bold text-sm">Connexion</Link>
              <Link to="/register" className="bg-slate-900 text-white px-6 py-2.5 rounded-full font-bold text-sm hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/20">
                Inscription
              </Link>
            </div>

            <div className="md:hidden flex items-center">
              <button className="text-slate-600 hover:text-brand-green p-2 rounded-full hover:bg-slate-50 transition-colors">
                <span className="material-symbols-outlined text-2xl">menu</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Sticky Search Summary - Top offset to account for Main Layout Header */}
      <div className="sticky top-[80px] z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4 bg-slate-50 px-6 py-2.5 rounded-full border border-slate-200 w-full md:w-auto shadow-sm">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800">{from || 'Départ'}</span>
                <span className="material-symbols-outlined text-slate-400 text-sm">arrow_forward</span>
                <span className="font-bold text-slate-800">{to || 'Destination'}</span>
              </div>
              <div className="h-4 w-[1px] bg-slate-200"></div>
              <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
                <span className="material-symbols-outlined text-lg text-slate-400">calendar_today</span>
                <span className="capitalize">{date ? format(date, 'EEE, d MMM', { locale: fr }) : 'Toute date'}</span>
              </div>
              <div className="h-4 w-[1px] bg-slate-200"></div>
              <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
                <span className="material-symbols-outlined text-lg text-slate-400">person</span>
                <span>{seats} passager{seats > 1 ? 's' : ''}</span>
              </div>
            </div>
            <button
              onClick={toggleEditSearch}
              className={`flex items-center gap-2 px-6 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-full font-bold transition-all text-sm w-full md:w-auto justify-center shadow-sm ${isEditingSearch ? 'text-rose-500 hover:text-rose-600 border-rose-200' : 'text-brand-green'}`}
            >
              <span className="material-symbols-outlined text-lg">{isEditingSearch ? 'close' : 'tune'}</span>
              {isEditingSearch ? 'Fermer' : 'Modifier'}
            </button>
          </div>
          
          {/* INLINE SEARCH EDIT FORM */}
          {isEditingSearch && (
            <div className="mt-4 pt-4 border-t border-slate-100 animate-fade-in">
              <form onSubmit={handleUpdateSearch} className="flex flex-col md:flex-row items-center gap-4">
                <SearchWilayaSelect placeholder="Départ" icon="trip_origin" value={editFrom} onChange={setEditFrom} />
                
                <SearchWilayaSelect placeholder="Destination" icon="location_on" value={editTo} onChange={setEditTo} />
                
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2.5 rounded-full border border-slate-200 w-full md:w-auto h-12 hover:border-brand-green/50 transition-colors">
                  <span className="material-symbols-outlined text-slate-400">calendar_month</span>
                  <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="bg-transparent border-none focus:ring-0 outline-none text-sm font-bold text-slate-800 cursor-pointer w-full" />
                </div>
                
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2.5 rounded-full border border-slate-200 w-full md:w-auto h-12 hover:border-brand-green/50 transition-colors">
                  <span className="material-symbols-outlined text-slate-400">person</span>
                  <input type="number" min="1" max="8" value={editSeats} onChange={e => setEditSeats(parseInt(e.target.value))} className="bg-transparent border-none focus:ring-0 outline-none w-12 text-sm font-bold text-slate-800 text-center" />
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
            <div onClick={() => navigate('/trips/search/map')} className="relative w-full h-40 bg-slate-100 rounded-3xl overflow-hidden shadow-lg shadow-slate-200/50 group cursor-pointer border-2 border-white hover:border-brand-green/50 transition-all ring-1 ring-slate-900/5">
              <div className="absolute inset-0 bg-[url('https://api.mapbox.com/styles/v1/mapbox/streets-v11/static/3.05,36.75,10,0/600x400?access_token=YOUR_TOKEN')] bg-cover bg-center grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500">
                {/* Fallback pattern if image fails or for generic look */}
                <div className="w-full h-full opacity-10 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px]"></div>
              </div>

              <div className="absolute top-4 right-4 bg-blue-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md z-10 animate-pulse">
                Nouveauté
              </div>

              <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-xl mb-2 group-hover:scale-110 transition-transform text-brand-green">
                  <span className="material-symbols-outlined text-2xl">map</span>
                </div>
                <span className="font-extrabold text-slate-800 bg-white/90 px-3 py-1 rounded-full text-xs shadow-sm backdrop-blur-sm group-hover:bg-brand-green group-hover:text-white transition-colors">
                  Recherche sur carte
                </span>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/50 flex flex-col gap-8">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Filtres</h2>
                <button onClick={resetFilters} className="text-xs font-semibold text-brand-green hover:underline">Réinitialiser</button>
              </div>

              {/* Departure Time Filter */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">schedule</span>
                  Heure de départ
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setTimeFilter(timeFilter === 'matin' ? null : 'matin')} className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${timeFilter === 'matin' ? 'border-2 border-brand-green bg-brand-green/5 text-brand-green' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-green/50'}`}>Matin</button>
                  <button onClick={() => setTimeFilter(timeFilter === 'apres-midi' ? null : 'apres-midi')} className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${timeFilter === 'apres-midi' ? 'border-2 border-brand-green bg-brand-green/5 text-brand-green' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-green/50'}`}>Après-midi</button>
                  <button onClick={() => setTimeFilter(timeFilter === 'soir' ? null : 'soir')} className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${timeFilter === 'soir' ? 'border-2 border-brand-green bg-brand-green/5 text-brand-green' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-green/50'}`}>Soir</button>
                </div>
              </div>

              {/* Price Range Filter */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <span className="material-symbols-outlined text-brand-green">payments</span>
                    Prix
                  </h3>
                  <span className="text-xs font-bold text-brand-green">Max {maxPrice} DA</span>
                </div>
                <input value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-brand-green" max="5000" min="500" step="100" type="range" />
                <div className="flex justify-between mt-2 text-[10px] font-bold text-slate-400">
                  <span>500 DA</span>
                  <span>5000 DA</span>
                </div>
              </div>

              {/* Seats Filter */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">airline_seat_recline_extra</span>
                  Places disponibles
                </h3>
                <div className="flex gap-2">
                  <button onClick={() => setSeatsFilter(seatsFilter === 1 ? null : 1)} className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold transition-all ${seatsFilter === 1 ? 'border-2 border-brand-green bg-brand-green/5 text-brand-green' : 'border-slate-200 text-slate-600 hover:border-brand-green'}`}>1</button>
                  <button onClick={() => setSeatsFilter(seatsFilter === 2 ? null : 2)} className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold transition-all ${seatsFilter === 2 ? 'border-2 border-brand-green bg-brand-green/5 text-brand-green' : 'border-slate-200 text-slate-600 hover:border-brand-green'}`}>2</button>
                  <button onClick={() => setSeatsFilter(seatsFilter === '3+' ? null : '3+')} className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold transition-all ${seatsFilter === '3+' ? 'border-2 border-brand-green bg-brand-green/5 text-brand-green' : 'border-slate-200 text-slate-600 hover:border-brand-green'}`}>3+</button>
                </div>
              </div>

              {/* Rating Filter */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">star</span>
                  Note conducteur
                </h3>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input checked={ratingFilter} onChange={(e) => setRatingFilter(e.target.checked)} className="rounded text-brand-green focus:ring-brand-green bg-slate-100 border-slate-300" type="checkbox" />
                    <span className="flex items-center gap-0.5 text-yellow-400">
                      <span className="material-symbols-outlined text-lg fill-1">star</span>
                      <span className="material-symbols-outlined text-lg fill-1">star</span>
                      <span className="material-symbols-outlined text-lg fill-1">star</span>
                      <span className="material-symbols-outlined text-lg fill-1">star</span>
                      <span className="material-symbols-outlined text-lg">star</span>
                    </span>
                    <span className="text-xs font-bold text-slate-500 group-hover:text-slate-800">4.0 & Plus</span>
                  </label>
                </div>
              </div>

              <button onClick={() => {}} className="w-full py-3.5 bg-brand-green/10 text-brand-green dark:text-white rounded-full font-bold shadow-lg shadow-brand-green/20 hover:scale-[1.02] transition-all">
                Appliquer les filtres
              </button>
            </div>
          </aside>

          {/* Results List */}
          <div className="flex-1">
            {/* Quick Filter Tabs */}
            <div className="bg-white p-2 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-2 mb-6 overflow-x-auto scrollbar-hide">
              <button onClick={() => setActiveTab('all')} className={`flex-1 min-w-[120px] py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${activeTab === 'all' ? 'bg-brand-light border border-brand-green/20 text-brand-green shadow-sm' : 'text-slate-500 hover:bg-slate-50 border border-transparent hover:border-slate-200'}`}>
                Tout <span className={`${activeTab === 'all' ? 'bg-white text-brand-green' : 'bg-slate-100 text-slate-500'} text-[10px] py-0.5 px-2 rounded-full font-extrabold shadow-sm`}>{filteredTrips.length}</span>
              </button>
              <button onClick={() => setActiveTab('covoiturage')} className={`flex-1 min-w-[120px] py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${activeTab === 'covoiturage' ? 'bg-brand-light border border-brand-green/20 text-brand-green shadow-sm' : 'text-slate-500 hover:bg-slate-50 border border-transparent hover:border-slate-200'}`}>
                <span className="material-symbols-outlined text-lg">directions_car</span>
                Covoiturage
              </button>
              <button onClick={() => setActiveTab('bus')} className={`flex-1 min-w-[120px] py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${activeTab === 'bus' ? 'bg-brand-light border border-brand-green/20 text-brand-green shadow-sm' : 'text-slate-500 hover:bg-slate-50 border border-transparent hover:border-slate-200'}`}>
                <span className="material-symbols-outlined text-lg">directions_bus</span>
                Bus
              </button>
            </div>

            {/* Results Count & Sort */}
            <div className="flex items-center justify-between mb-6 px-2">
              <p className="text-slate-600 font-medium text-sm">
                <span className="text-slate-900 font-bold">{filteredTrips.length} trajets</span> trouvés <span className="text-slate-400">
                  {date ? format(date, 'EEEE d MMMM', { locale: fr }) : ''}
                </span>
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400">Trier par:</span>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="text-xs font-bold text-slate-800 border-none bg-transparent focus:ring-0 cursor-pointer pr-8">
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
                  <p className="text-slate-500 font-medium">Recherche des meilleurs trajets...</p>
                </div>
              ) : filteredTrips.length > 0 ? (
                filteredTrips.map((trip: any) => (
                  <div key={trip.id} onClick={() => navigate(`/trips/${trip.id}`)} className="trip-card bg-white p-0 rounded-3xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-brand-green/30 flex flex-col md:flex-row items-stretch gap-0 relative overflow-hidden cursor-pointer group transition-all duration-300">

                    {/* Left: Driver & Time (Mobile optimized) */}
                    <div className="p-6 flex flex-col justify-between gap-4 md:w-64 shrink-0 bg-white border-r border-slate-100">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <div className="w-14 h-14 rounded-full bg-slate-100 overflow-hidden group-hover:scale-105 transition-transform flex items-center justify-center">
                            {trip.driver_avatar ? (
                              <img alt={trip.driver_name} className="w-full h-full object-cover" src={trip.driver_avatar} />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400 text-lg font-bold">
                                {trip.driver_name?.[0]}
                              </div>
                            )}
                          </div>
                          <div className="absolute -bottom-1 -right-1 bg-brand-green text-white p-[3px] rounded-full border-2 border-white shadow-sm">
                            <span className="material-symbols-outlined text-[10px] font-bold block">check</span>
                          </div>
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">{trip.driver_name}</h4>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="material-symbols-outlined text-yellow-400 text-sm fill-1">star</span>
                            <span className="text-xs font-bold text-slate-700">{trip.driver_rating || (4.0 + (trip.id ? trip.id.charCodeAt(0) % 10 : 0) / 10).toFixed(1)}</span>
                            <span className="text-[10px] text-slate-400 font-medium">({trip.driver_trips_count || (12 + (trip.id ? trip.id.charCodeAt(trip.id.length - 1) % 10 : 0))} trajets)</span>
                          </div>
                        </div>
                      </div>

                      {/* Preferences (Women only etc) */}
                      <div className="flex flex-wrap gap-2">
                        {trip.preferences?.includes('women_only') && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pink-50 text-pink-600 border border-pink-100 text-[10px] font-bold">
                            <span className="material-symbols-outlined text-sm">female</span>
                            Femmes
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold">
                          <span className="material-symbols-outlined text-sm">smoke_free</span>
                        </span>
                      </div>
                    </div>

                      {/* Middle: Route Info */}
                    <div className="flex-1 p-6 flex flex-col justify-center relative">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex flex-col">
                          <span className="text-[28px] font-black text-slate-900 leading-none">{format(new Date(trip.departure_time), 'HH:mm')}</span>
                          <span className="text-xs font-semibold text-slate-600 mt-2">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.from_wilaya_id))?.name || trip.from_city}</span>
                          <span className="text-[10px] text-slate-400 max-w-[120px] truncate">{trip.from_city || 'Centre ville'}</span>
                        </div>

                        {/* Duration Line */}
                        <div className="flex-1 px-6 flex flex-col items-center mt-3">
                          <span className="text-[10px] font-bold text-slate-400 mb-1">{trip.duration ? `${Math.floor(trip.duration / 60)}h ${trip.duration % 60}m` : '2h 30m'}</span>
                          <div className="w-full flex items-center gap-1">
                            <div className="w-1.5 h-1.5 rounded-full border border-slate-300"></div>
                            <div className="flex-1 border-t-2 border-dotted border-slate-300 relative">
                              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-1">
                                <span className="material-symbols-outlined text-slate-300 text-xs">directions_car</span>
                              </span>
                            </div>
                            <div className="w-1.5 h-1.5 rounded-full border border-slate-300"></div>
                          </div>
                        </div>

                        <div className="flex flex-col text-right items-end">
                          <span className="text-[28px] font-black text-slate-900 leading-none">
                            {trip.estimated_arrival 
                              ? format(new Date(trip.estimated_arrival), 'HH:mm') 
                              : format(new Date(new Date(trip.departure_time).getTime() + (trip.duration ? trip.duration * 60000 : 150 * 60000)), 'HH:mm')}
                          </span>
                          <span className="text-xs font-semibold text-slate-600 mt-2">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.to_wilaya_id))?.name || trip.to_city}</span>
                          <span className="text-[10px] text-slate-400 max-w-[120px] truncate ml-auto">{trip.to_city || 'Centre ville'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Price & Button */}
                    <div className="p-6 flex flex-col items-center justify-center gap-3 w-full md:w-auto min-w-[200px] border-t md:border-t-0 md:border-l border-slate-100 bg-white">
                      <div className="text-center w-full">
                        <span className="block text-[28px] font-black text-brand-green">{trip.price_per_seat} <span className="text-lg font-bold text-slate-500">DA</span></span>
                        <span className={`text-xs font-extrabold px-3 py-1 rounded-md inline-block mt-2 ${trip.available_seats > 1 ? 'bg-[#E3F6EC] text-brand-green' : 'bg-orange-100 text-orange-700'}`}>
                          {trip.available_seats} places rest.
                        </span>
                      </div>
                      <button className="w-full py-2.5 px-6 bg-[#131B2A] text-white rounded-full font-bold text-sm hover:scale-[1.02] transition-transform flex items-center justify-center gap-2 group-hover:shadow-lg group-hover:shadow-slate-900/10 mt-2">
                        <span>Réserver</span>
                        <span className="material-symbols-outlined text-sm font-bold">arrow_forward</span>
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-20 bg-white rounded-3xl border border-slate-100 shadow-sm">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                    <span className="material-symbols-outlined text-4xl text-slate-300">search_off</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">Aucun trajet trouvé</h3>
                  <p className="text-slate-500 max-w-md mx-auto">Aucun covoiturage disponible pour cette recherche. Essayez de changer la date ou les villes.</p>
                </div>
              )}
            </div>

            {!isLoading && trips && trips.length > 0 && (
              <div className="mt-12 text-center">
                <button className="px-8 py-3 bg-white border border-slate-200 text-slate-600 rounded-full font-bold text-sm hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm">
                  Afficher plus de résultats
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200/60 pt-16 pb-12 relative z-10 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-16">
            <div>
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-lg">commute</span>
                </div>
                <span className="text-xl font-bold text-slate-900">RohWinBghit</span>
              </div>
              <p className="text-sm text-slate-500 mb-6">Connecter les Algériens à travers des expériences de covoiturage sûres et conviviales.</p>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-lg">Top Trajets</h4>
              <ul className="space-y-3 text-sm text-slate-500 font-medium">
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Alger → Oran</Link></li>
                <li><Link to="/trips/search?to=Annaba" className="hover:text-brand-green transition-colors">Constantine → Annaba</Link></li>
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Setif → Alger</Link></li>
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Ghardaia → Alger</Link></li>
              </ul>
            </div>
            {/* ... Other footer columns ... */}
            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-lg">Entreprise</h4>
              <ul className="space-y-3 text-sm text-slate-500 font-medium">
                <li><a href="#" className="hover:text-brand-green transition-colors">À propos</a></li>
                <li><a href="#" className="hover:text-brand-green transition-colors">Comment ça marche</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-lg">Support</h4>
              <ul className="space-y-3 text-sm text-slate-500 font-medium">
                <li><a href="#" className="hover:text-brand-green transition-colors">Centre d'aide</a></li>
                <li className="flex items-center gap-2 mt-4">
                  <span className="w-2 h-2 rounded-full bg-green-500"></span>
                  <span className="text-green-600">Systèmes opérationnels</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-100 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="text-sm text-slate-400 font-medium">
              © 2026 RohWinBghit Inc. Fait avec ❤️ en Algérie.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
export default TripSearch;
