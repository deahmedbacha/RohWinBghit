import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isToday, isBefore, startOfDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import React from 'react';
import { WILAYAS_STR } from '../constants/wilayas';

// Hero images (fallback URLs - replace with local images when available)
const heroBg = 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?q=80&w=2000';
const securityImg = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?q=80&w=1000';

// ─── Wilaya Select ───────────────────────────────────────────
const HeroWilayaSelect: React.FC<{
  placeholder: string; icon: string; value: string; onChange: (name: string) => void;
  wilayas: { code: string; name: string }[];
}> = ({ placeholder, icon, value, onChange, wilayas }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const filtered = wilayas.filter(w => w.name.toLowerCase().includes(search.toLowerCase()) || w.code.includes(search));
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) { setIsOpen(false); setSearch(''); } };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative flex-1 min-w-0">
      <div className="flex items-center gap-2 px-4 py-2.5 cursor-pointer" onClick={() => { setIsOpen(true); setTimeout(() => inputRef.current?.focus(), 50); }}>
        <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-xl shrink-0">{icon}</span>
        {isOpen ? (
          <input ref={inputRef} type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={`Rechercher...`}
            className="bg-transparent border-none p-0 focus:ring-0 text-sm w-full outline-none text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500" />
        ) : (
          <span className={`text-sm truncate ${value ? 'text-slate-900 dark:text-white font-medium' : 'text-slate-400 dark:text-slate-500'}`}>{value || placeholder}</span>
        )}
        {value && !isOpen && (
          <button onClick={e => { e.stopPropagation(); onChange(''); }} className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 shrink-0 ml-auto">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        )}
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-700 z-[100] max-h-60 overflow-y-auto w-72">
          {filtered.length > 0 ? filtered.map(w => (
            <button key={w.code} onClick={() => { onChange(w.name); setIsOpen(false); setSearch(''); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-brand-green/10 dark:hover:bg-brand-green/10 transition-colors ${value === w.name ? 'bg-brand-green/10' : ''}`}>
              <span className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0">{w.code}</span>
              <span className="text-sm text-slate-800 dark:text-slate-200">{w.name}</span>
            </button>
          )) : <div className="px-4 py-5 text-center text-sm text-slate-400">Aucune wilaya trouvée</div>}
        </div>
      )}
    </div>
  );
};

// ─── Date Select ─────────────────────────────────────────────
const HeroDateSelect: React.FC<{ value: string; onChange: (d: string) => void }> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(value ? new Date(value) : new Date());
  const ref = useRef<HTMLDivElement>(null);
  const selectedDate = value ? new Date(value) : null;
  const displayValue = selectedDate ? format(selectedDate, 'dd MMM', { locale: fr }) : '';
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 1 }) });
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 px-4 py-2.5 cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
        <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-xl">calendar_month</span>
        <span className={`text-sm whitespace-nowrap ${displayValue ? 'text-slate-900 dark:text-white font-medium' : 'text-slate-400 dark:text-slate-500'}`}>{displayValue || "Aujourd'hui"}</span>
        {value && <button onClick={e => { e.stopPropagation(); onChange(''); }} className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 ml-1"><span className="material-symbols-outlined text-sm">close</span></button>}
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-700 z-[100] p-4 w-72">
          <div className="flex items-center justify-between mb-3">
            <button type="button" onClick={() => setViewMonth(subMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400 transition-colors">
              <span className="material-symbols-outlined text-base">chevron_left</span>
            </button>
            <span className="text-sm font-bold text-slate-800 dark:text-white capitalize">{format(viewMonth, 'MMMM yyyy', { locale: fr })}</span>
            <button type="button" onClick={() => setViewMonth(addMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400 transition-colors">
              <span className="material-symbols-outlined text-base">chevron_right</span>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map(d => <div key={d} className="text-center text-[10px] font-bold text-slate-400 dark:text-slate-500 py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {days.map((day, i) => {
              const inMonth = isSameMonth(day, viewMonth);
              const selected = selectedDate && isSameDay(day, selectedDate);
              const past = isBefore(day, startOfDay(new Date()));
              return (
                <button key={i} type="button" disabled={past} onClick={() => { onChange(format(day, 'yyyy-MM-dd')); setIsOpen(false); }}
                  className={`w-9 h-9 rounded-lg text-xs font-medium transition-all flex items-center justify-center
                    ${!inMonth ? 'text-slate-200 dark:text-slate-700' : ''}
                    ${inMonth && !selected && !past ? 'text-slate-700 dark:text-slate-300 hover:bg-brand-green/10 hover:text-brand-green' : ''}
                    ${past ? 'text-slate-200 dark:text-slate-700 cursor-not-allowed' : ''}
                    ${isToday(day) && !selected ? 'ring-1 ring-brand-green text-brand-green font-bold' : ''}
                    ${selected ? 'bg-brand-green text-white font-bold' : ''}`}>
                  {format(day, 'd')}
                </button>
              );
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-center">
            <button type="button" onClick={() => { onChange(format(new Date(), 'yyyy-MM-dd')); setViewMonth(new Date()); setIsOpen(false); }}
              className="text-xs font-bold text-brand-green hover:text-brand-dark">Aujourd'hui</button>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Seats Select ─────────────────────────────────────────────
const HeroSeatsSelect: React.FC<{ value: number; onChange: (n: number) => void }> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 px-4 py-2.5 cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
        <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-xl">person</span>
        <span className="text-sm text-slate-900 dark:text-white font-medium whitespace-nowrap">{value} passager{value > 1 ? 's' : ''}</span>
        <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-sm">{isOpen ? 'expand_less' : 'expand_more'}</span>
      </div>
      {isOpen && (
        <div className="absolute top-full right-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-700 z-[100] overflow-hidden w-44">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <button key={n} type="button" onClick={() => { onChange(n); setIsOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-brand-green/10 transition-colors text-sm ${value === n ? 'bg-brand-green/10 text-brand-green font-medium' : 'text-slate-700 dark:text-slate-300'}`}>
              <span className="material-symbols-outlined text-base text-slate-400 dark:text-slate-500">person</span>
              {n} passager{n > 1 ? 's' : ''}
              {value === n && <span className="material-symbols-outlined text-brand-green text-sm ml-auto">check</span>}
            </button>
          ))}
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

// ─── Main Home Component ─────────────────────────────────────
const Home = () => {
  const navigate = useNavigate();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState('');
  const [seats, setSeats] = useState(1);
  const [transportMode, setTransportMode] = useState<'covoiturage' | 'bus' | 'train'>('covoiturage');

  const wilayas = WILAYAS_STR;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    if (date) params.append('date', date);
    params.append('seats', seats.toString());

    if (transportMode === 'covoiturage') {
      navigate(`/trips/search?${params.toString()}`);
    } else {
      params.append('type', transportMode);
      navigate(`/transport/search?${params.toString()}`);
    }
  };

  const popularRoutes = [
    { from: 'Alger', to: 'Oran' }, { from: 'Alger', to: 'Constantine' },
    { from: 'Oran', to: 'Alger' }, { from: 'Constantine', to: 'Annaba' },
    { from: 'Sétif', to: 'Alger' }, { from: 'Béjaïa', to: 'Alger' },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 font-sans transition-colors duration-300">
      {/* ── HEADER ── */}
      <header className="bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-b border-slate-200/60 dark:border-slate-800/60 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
              <div className="w-9 h-9 rounded-xl bg-brand-green flex items-center justify-center text-white shadow-lg shadow-brand-green/20 group-hover:scale-105 transition-transform">
                <span className="material-symbols-outlined text-lg">commute</span>
              </div>
              <span className="font-black text-slate-900 dark:text-white text-lg tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
            </Link>
            <nav className="hidden md:flex items-center gap-1">
              <Link to="/trips/search" className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">Covoiturage</Link>
              <Link to="/transport/search?type=bus" className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">Bus & Train</Link>
              <Link to="/driver/publish" className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">Proposer un trajet</Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/login" className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all hidden sm:block">Connexion</Link>
            <Link to="/register" className="bg-brand-green text-white text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-brand-dark shadow-lg shadow-brand-green/20 hover:shadow-brand-green/30 transition-all hover:-translate-y-0.5">Inscription</Link>
          </div>
        </div>
      </header>

      {/* ── HERO ── */}
      <section className="relative pt-20 pb-28 overflow-visible">
        {/* Background */}
        <div className="absolute inset-0">
          <img src={heroBg} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/70 via-slate-900/60 to-slate-900/90" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-sm mb-6">
            <span className="w-2 h-2 rounded-full bg-brand-green animate-pulse"></span>
            <span className="text-xs font-semibold text-white/90">+15,000 utilisateurs actifs en Algérie</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white leading-[1.1] mb-5 tracking-tight">
            Voyagez en Algérie,<br />
            <span className="bg-gradient-to-r from-brand-green via-emerald-400 to-brand-green bg-clip-text text-transparent">partout où vous voulez</span>
          </h1>
          <p className="text-slate-300 text-lg md:text-xl max-w-2xl mx-auto mb-10 font-medium">
            Covoiturage, bus ou train — trouvez le meilleur trajet à petit prix.
          </p>

          {/* Popular routes pills */}
          <div className="mb-8 flex flex-wrap gap-2 justify-center">
            <span className="text-xs text-slate-400 font-medium self-center mr-1">Populaires :</span>
            {popularRoutes.slice(0, 4).map(r => (
              <button key={`${r.from}-${r.to}`}
                onClick={() => { setFrom(r.from); setTo(r.to); }}
                className="text-xs px-3.5 py-1.5 bg-white/10 border border-white/15 rounded-full text-slate-200 hover:bg-white/20 hover:text-white transition-all font-medium backdrop-blur-sm">
                {r.from} → {r.to}
              </button>
            ))}
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center justify-center gap-1.5 mb-5">
            {[
              { id: 'covoiturage' as const, icon: 'directions_car', label: 'Covoiturage' },
              { id: 'bus' as const, icon: 'directions_bus', label: 'Bus' },
              { id: 'train' as const, icon: 'train', label: 'Train' },
            ].map(mode => (
              <button key={mode.id} type="button" onClick={() => setTransportMode(mode.id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-all ${
                  transportMode === mode.id
                    ? 'bg-white text-brand-green shadow-lg shadow-black/10'
                    : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white border border-white/10'
                }`}>
                <span className="material-symbols-outlined text-lg">{mode.icon}</span>
                <span className="hidden sm:inline">{mode.label}</span>
              </button>
            ))}
          </div>

          {/* Search Bar */}
          <form onSubmit={handleSearch}
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl shadow-black/20 flex flex-col sm:flex-row items-stretch sm:items-center overflow-visible w-full mb-[-32px] border border-white/20 dark:border-slate-700/50">
            <div className="flex-1 min-w-0">
              <HeroWilayaSelect placeholder="Départ" icon="trip_origin" value={from} onChange={setFrom} wilayas={wilayas} />
            </div>
            <div className="w-full sm:w-px h-px sm:h-10 bg-slate-200 dark:bg-slate-700 shrink-0" />
            <div className="flex-1 min-w-0">
              <HeroWilayaSelect placeholder="Destination" icon="location_on" value={to} onChange={setTo} wilayas={wilayas} />
            </div>
            <div className="w-full sm:w-px h-px sm:h-10 bg-slate-200 dark:bg-slate-700 shrink-0" />
            <HeroDateSelect value={date} onChange={setDate} />
            <div className="w-full sm:w-px h-px sm:h-10 bg-slate-200 dark:bg-slate-700 shrink-0" />
            <HeroSeatsSelect value={seats} onChange={setSeats} />
            <div className="px-3 py-3 shrink-0">
              <button type="submit"
                className="w-full sm:w-auto bg-brand-green hover:bg-brand-dark text-white font-bold text-sm px-8 py-3 rounded-xl transition-all flex items-center justify-center gap-2 whitespace-nowrap shadow-lg shadow-brand-green/30 hover:shadow-brand-green/40 hover:-translate-y-0.5">
                <span className="material-symbols-outlined text-base">search</span>
                Rechercher
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* ── DRIVER CTA BANNER ── */}
      <section className="bg-brand-green dark:bg-brand-green/90 pt-16 pb-10 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,white_0%,transparent_70%)]"></div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          <div>
            <h2 className="text-xl font-bold text-white mb-1">Récupérez jusqu'à 3 000 DA par trajet</h2>
            <p className="text-green-100 text-sm font-medium">Vous avez une voiture ? Partagez vos trajets et couvrez vos frais d'essence.</p>
          </div>
          <Link to="/driver/publish" className="bg-white text-brand-green font-bold text-sm px-6 py-3 rounded-xl hover:bg-slate-50 transition-all whitespace-nowrap flex items-center gap-2 shadow-lg hover:-translate-y-0.5">
            <span className="material-symbols-outlined text-base">add_circle</span>
            Publier un trajet
          </Link>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-20 bg-slate-50 dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-14">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-3">Comment ça marche ?</h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Simple, rapide et sécurisé — en 3 étapes.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: 'search', title: 'Recherchez', desc: 'Entrez votre départ, destination et date pour voir les trajets disponibles.', color: 'bg-blue-500/10 dark:bg-blue-500/20 text-blue-500', num: '01' },
              { icon: 'bookmark_added', title: 'Réservez', desc: 'Choisissez votre trajet et envoyez une demande de réservation au conducteur.', color: 'bg-brand-green/10 dark:bg-brand-green/20 text-brand-green', num: '02' },
              { icon: 'directions_car', title: 'Voyagez', desc: 'Retrouvez votre conducteur et profitez du trajet à petit prix.', color: 'bg-amber-500/10 dark:bg-amber-500/20 text-amber-500', num: '03' },
            ].map((step, i) => (
              <div key={i} className="bg-white dark:bg-slate-800/60 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/50 hover:shadow-lg hover:-translate-y-1 transition-all group">
                <div className="flex items-center gap-4 mb-4">
                  <div className={`w-12 h-12 rounded-xl ${step.color} flex items-center justify-center shrink-0`}>
                    <span className="material-symbols-outlined text-2xl">{step.icon}</span>
                  </div>
                  <span className="text-3xl font-black text-slate-100 dark:text-slate-800 group-hover:text-brand-green/20 transition-colors">{step.num}</span>
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-lg mb-2">{step.title}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── POPULAR ROUTES ── */}
      <section className="py-16 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Trajets populaires</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Les routes les plus demandées en Algérie</p>
            </div>
            <Link to="/trips/search" className="text-sm font-bold text-brand-green hover:text-brand-dark flex items-center gap-1 transition-colors">
              Voir tous <span className="material-symbols-outlined text-base">arrow_forward</span>
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {popularRoutes.map((r, i) => (
              <button key={i} onClick={() => { setFrom(r.from); setTo(r.to); navigate(`/trips/search?from=${r.from}&to=${r.to}`); }}
                className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/50 rounded-xl p-4 text-left hover:border-brand-green hover:shadow-md dark:hover:shadow-brand-green/5 transition-all group">
                <div className="flex items-center gap-1 mb-3">
                  <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600 group-hover:bg-brand-green transition-colors" />
                  <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700 group-hover:bg-brand-green/30 transition-colors" />
                  <span className="material-symbols-outlined text-brand-green text-sm">location_on</span>
                </div>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500">{r.from}</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-brand-green transition-colors">{r.to}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="py-14 bg-slate-50 dark:bg-slate-900/50 border-y border-slate-200/80 dark:border-slate-800/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { value: '15K+', label: 'Utilisateurs', icon: 'groups' },
              { value: '48', label: 'Wilayas couvertes', icon: 'map' },
              { value: '4.9', label: 'Note moyenne', icon: 'star' },
              { value: '50K+', label: 'Trajets effectués', icon: 'route' },
            ].map((stat, i) => (
              <div key={i} className="p-4">
                <div className="w-10 h-10 rounded-xl bg-brand-green/10 dark:bg-brand-green/20 flex items-center justify-center mx-auto mb-3">
                  <span className="material-symbols-outlined text-brand-green text-xl">{stat.icon}</span>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{stat.value}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TRUST SECTION ── */}
      <section className="py-20 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row items-center gap-16">
            <div className="flex-1">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-green/10 dark:bg-brand-green/20 mb-5">
                <span className="material-symbols-outlined text-brand-green text-sm">shield</span>
                <span className="text-xs font-bold text-brand-green">Sécurité garantie</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-3">Voyagez en toute confiance</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-8 font-medium">Nous vérifions l'identité de chaque conducteur pour vous garantir des trajets sûrs.</p>
              <div className="space-y-5">
                {[
                  { icon: 'verified_user', title: 'Profils vérifiés', desc: "L'identité de chaque conducteur est contrôlée par notre équipe.", color: 'text-blue-500 bg-blue-500/10 dark:bg-blue-500/20' },
                  { icon: 'star', title: 'Avis communauté', desc: 'Des milliers d\'avis pour choisir le conducteur idéal.', color: 'text-amber-500 bg-amber-500/10 dark:bg-amber-500/20' },
                  { icon: 'headset_mic', title: 'Support 24/7', desc: 'Notre équipe algérienne est disponible à tout moment.', color: 'text-brand-green bg-brand-green/10 dark:bg-brand-green/20' },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4 p-4 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                    <div className={`w-10 h-10 rounded-xl ${item.color} flex items-center justify-center shrink-0`}>
                      <span className="material-symbols-outlined text-xl">{item.icon}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white mb-0.5">{item.title}</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="w-full lg:w-[420px] shrink-0">
              <div className="rounded-2xl overflow-hidden shadow-xl border border-slate-200/80 dark:border-slate-700/50 bg-white dark:bg-slate-800/60">
                <img src={securityImg} alt="Sécurité" className="w-full h-64 object-cover" />
                <div className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-brand-green/10 dark:bg-brand-green/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-brand-green text-xl">verified</span>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white text-sm">Conducteurs Vérifiés</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Identité contrôlée</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed">
                    Nous contrôlons l'identité de nos conducteurs pour vous offrir des trajets en toute sécurité.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200/80 dark:border-slate-800/60 pt-12 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-base">commute</span>
                </div>
                <span className="font-bold text-slate-900 dark:text-white">RohWinBghit</span>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed">Covoiturage inter-wilayas en Algérie. Sûr, simple et économique.</p>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Trajets populaires</h4>
              <ul className="space-y-2">
                {[{ from: 'Alger', to: 'Oran' }, { from: 'Alger', to: 'Constantine' }, { from: 'Oran', to: 'Alger' }, { from: 'Sétif', to: 'Alger' }].map(r => (
                  <li key={`${r.from}-${r.to}`}><Link to={`/trips/search?from=${r.from}&to=${r.to}`} className="text-xs text-slate-500 dark:text-slate-400 hover:text-brand-green transition-colors">{r.from} → {r.to}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Entreprise</h4>
              <ul className="space-y-2">
                {['À propos', 'Comment ça marche', 'Transparence'].map(l => (
                  <li key={l}><a href="#" className="text-xs text-slate-500 dark:text-slate-400 hover:text-brand-green transition-colors">{l}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Support</h4>
              <ul className="space-y-2">
                {["Centre d'aide", 'Informations légales', 'Cookies'].map(l => (
                  <li key={l}><a href="#" className="text-xs text-slate-500 dark:text-slate-400 hover:text-brand-green transition-colors">{l}</a></li>
                ))}
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-200/80 dark:border-slate-800/60 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-slate-400 dark:text-slate-500">© 2026 RohWinBghit · Fait avec ❤️ en Algérie</p>
            <div className="flex items-center gap-3">
              {[
                { icon: 'group', label: 'Facebook' },
                { icon: 'close', label: 'Twitter' },
                { icon: 'photo_camera', label: 'Instagram' },
              ].map(s => (
                <a key={s.label} href="#" className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:bg-brand-green/10 hover:text-brand-green transition-all" aria-label={s.label}>
                  <span className="material-symbols-outlined text-base">{s.icon}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
