import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isToday, isBefore, startOfDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import React from 'react';
import { WILAYAS_STR } from '../constants/wilayas';

// Import Assets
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
        <span className="material-symbols-outlined text-gray-400 text-xl shrink-0">{icon}</span>
        {isOpen ? (
          <input ref={inputRef} type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={`Rechercher...`}
            className="bg-transparent border-none p-0 focus:ring-0 text-sm w-full outline-none text-gray-800 placeholder:text-gray-400" />
        ) : (
          <span className={`text-sm truncate ${value ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>{value || placeholder}</span>
        )}
        {value && !isOpen && (
          <button onClick={e => { e.stopPropagation(); onChange(''); }} className="text-gray-300 hover:text-gray-500 shrink-0 ml-auto">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        )}
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-2xl border border-gray-100 z-[100] max-h-60 overflow-y-auto w-72">
          {filtered.length > 0 ? filtered.map(w => (
            <button key={w.code} onClick={() => { onChange(w.name); setIsOpen(false); setSearch(''); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-blue-50 transition-colors ${value === w.name ? 'bg-blue-50' : ''}`}>
              <span className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-500 shrink-0">{w.code}</span>
              <span className="text-sm text-gray-800">{w.name}</span>
            </button>
          )) : <div className="px-4 py-5 text-center text-sm text-gray-400">Aucune wilaya trouvée</div>}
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
        <span className="material-symbols-outlined text-gray-400 text-xl">calendar_month</span>
        <span className={`text-sm whitespace-nowrap ${displayValue ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>{displayValue || "Aujourd'hui"}</span>
        {value && <button onClick={e => { e.stopPropagation(); onChange(''); }} className="text-gray-300 hover:text-gray-500 ml-1"><span className="material-symbols-outlined text-sm">close</span></button>}
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-2xl border border-gray-100 z-[100] p-4 w-72">
          <div className="flex items-center justify-between mb-3">
            <button type="button" onClick={() => setViewMonth(subMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 transition-colors">
              <span className="material-symbols-outlined text-base">chevron_left</span>
            </button>
            <span className="text-sm font-bold text-gray-800 capitalize">{format(viewMonth, 'MMMM yyyy', { locale: fr })}</span>
            <button type="button" onClick={() => setViewMonth(addMonths(viewMonth, 1))} className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 transition-colors">
              <span className="material-symbols-outlined text-base">chevron_right</span>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map(d => <div key={d} className="text-center text-[10px] font-bold text-gray-400 py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {days.map((day, i) => {
              const inMonth = isSameMonth(day, viewMonth);
              const selected = selectedDate && isSameDay(day, selectedDate);
              const past = isBefore(day, startOfDay(new Date()));
              return (
                <button key={i} type="button" disabled={past} onClick={() => { onChange(format(day, 'yyyy-MM-dd')); setIsOpen(false); }}
                  className={`w-9 h-9 rounded-lg text-xs font-medium transition-all flex items-center justify-center
                    ${!inMonth ? 'text-gray-200' : ''}
                    ${inMonth && !selected && !past ? 'text-gray-700 hover:bg-blue-50 hover:text-blue-600' : ''}
                    ${past ? 'text-gray-200 cursor-not-allowed' : ''}
                    ${isToday(day) && !selected ? 'ring-1 ring-blue-300 text-blue-600 font-bold' : ''}
                    ${selected ? 'bg-blue-600 text-white font-bold' : ''}`}>
                  {format(day, 'd')}
                </button>
              );
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100 flex justify-center">
            <button type="button" onClick={() => { onChange(format(new Date(), 'yyyy-MM-dd')); setViewMonth(new Date()); setIsOpen(false); }}
              className="text-xs font-bold text-blue-600 hover:text-blue-800">Aujourd'hui</button>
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
        <span className="material-symbols-outlined text-gray-400 text-xl">person</span>
        <span className="text-sm text-gray-900 font-medium whitespace-nowrap">{value} passager{value > 1 ? 's' : ''}</span>
        <span className="material-symbols-outlined text-gray-300 text-sm">{isOpen ? 'expand_less' : 'expand_more'}</span>
      </div>
      {isOpen && (
        <div className="absolute top-full right-0 mt-2 bg-white rounded-xl shadow-2xl border border-gray-100 z-[100] overflow-hidden w-44">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <button key={n} type="button" onClick={() => { onChange(n); setIsOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-blue-50 transition-colors text-sm ${value === n ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-700'}`}>
              <span className="material-symbols-outlined text-base text-gray-400">person</span>
              {n} passager{n > 1 ? 's' : ''}
              {value === n && <span className="material-symbols-outlined text-blue-500 text-sm ml-auto">check</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Main Home Component ─────────────────────────────────────
const Home = () => {
  const navigate = useNavigate();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState('');
  const [seats, setSeats] = useState(1);

  const wilayas = WILAYAS_STR;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    if (date) params.append('date', date);
    params.append('seats', seats.toString());
    navigate(`/trips/search?${params.toString()}`);
  };

  const popularRoutes = [
    { from: 'Alger', to: 'Oran' }, { from: 'Alger', to: 'Constantine' },
    { from: 'Oran', to: 'Alger' }, { from: 'Constantine', to: 'Annaba' },
    { from: 'Sétif', to: 'Alger' }, { from: 'Béjaïa', to: 'Alger' },
  ];

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* HEADER */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                <span className="material-symbols-outlined text-lg">commute</span>
              </div>
              <span className="font-extrabold text-gray-900 text-lg">Roh<span className="text-brand-green">Win</span>Bghit</span>
            </Link>
            <nav className="hidden md:flex items-center gap-6">
              <Link to="/trips/search" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">Covoiturage</Link>
              <Link to="/driver/publish" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">Proposer un trajet</Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors hidden sm:block">Connexion</Link>
            <Link to="/register" className="bg-brand-green text-white text-sm font-bold px-4 py-2 rounded-full hover:bg-brand-dark transition-colors">Inscription</Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative bg-slate-900 pt-16 pb-20 overflow-visible">
        {/* Background image */}
        <div className="absolute inset-0">
          <img src={heroBg} alt="Covoiturage" className="w-full h-full object-cover opacity-20" />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/90 via-slate-900/40 to-slate-900/90" />
        </div>

        {/* Hero text — centered */}
        <div className="max-w-7xl mx-auto px-4 relative z-10 text-center">
          <h1 className="text-4xl md:text-6xl font-extrabold text-white leading-tight mb-4 drop-shadow-lg">
            Covoiturage en Algérie,<br />
            <span className="text-brand-green">partout où vous voulez</span>
          </h1>
          <p className="text-slate-300 text-lg md:text-xl max-w-2xl mx-auto mb-12">
            Trouvez un trajet parmi des milliers de conducteurs vérifiés à petits prix.
          </p>

          {/* Popular routes */}
          <div className="mb-8 flex flex-wrap gap-2 justify-center">
            <span className="text-xs text-slate-400 font-medium self-center">Populaires :</span>
            {popularRoutes.slice(0, 4).map(r => (
              <button key={`${r.from}-${r.to}`}
                onClick={() => { setFrom(r.from); setTo(r.to); }}
                className="text-xs px-3 py-1.5 bg-white/10 border border-white/20 rounded-full text-slate-300 hover:bg-white/20 hover:text-white transition-all font-medium backdrop-blur-sm">
                {r.from} → {r.to}
              </button>
            ))}
          </div>

          {/* Search Bar — full width, overlapping next section */}
          <form onSubmit={handleSearch}
            className="bg-white rounded-2xl shadow-2xl flex items-center gap-0 overflow-visible w-full mb-[-28px]">
            {/* Départ */}
            <div className="flex-1 min-w-0">
              <HeroWilayaSelect placeholder="Départ" icon="trip_origin" value={from} onChange={setFrom} wilayas={wilayas} />
            </div>
            {/* Séparateur */}
            <div className="w-px h-10 bg-gray-200 shrink-0" />
            {/* Destination */}
            <div className="flex-1 min-w-0">
              <HeroWilayaSelect placeholder="Destination" icon="location_on" value={to} onChange={setTo} wilayas={wilayas} />
            </div>
            {/* Séparateur */}
            <div className="w-px h-10 bg-gray-200 shrink-0" />
            {/* Date */}
            <HeroDateSelect value={date} onChange={setDate} />
            {/* Séparateur */}
            <div className="w-px h-10 bg-gray-200 shrink-0" />
            {/* Places */}
            <HeroSeatsSelect value={seats} onChange={setSeats} />
            {/* Bouton */}
            <div className="px-3 py-3 shrink-0">
              <button type="submit"
                className="bg-brand-green hover:bg-brand-dark text-white font-bold text-sm px-8 py-3 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shadow-lg shadow-brand-green/30">
                <span className="material-symbols-outlined text-base">search</span>
                Rechercher
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* DRIVER CTA BANNER */}
      <section className="bg-brand-green pt-16 pb-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold text-white mb-1">Récupérez jusqu'à 3 000 DA par trajet</h2>
            <p className="text-green-100 text-sm">Vous avez une voiture ? Partagez vos trajets et couvrez vos frais d'essence.</p>
          </div>
          <Link to="/driver/publish" className="bg-white text-brand-green font-bold text-sm px-6 py-3 rounded-full hover:bg-gray-50 transition-colors whitespace-nowrap flex items-center gap-2 shadow-md">
            <span className="material-symbols-outlined text-base">add_circle</span>
            Publier un trajet
          </Link>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">On y va comment ?</h2>
          <p className="text-gray-500 mb-10">Simple, rapide et sécurisé.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: 'search', title: 'Recherchez', desc: 'Entrez votre départ, destination et date pour voir les trajets disponibles.', color: 'bg-blue-50 text-blue-500' },
              { icon: 'bookmark', title: 'Réservez', desc: 'Choisissez votre trajet et envoyez une demande de réservation au conducteur.', color: 'bg-green-50 text-green-500' },
              { icon: 'directions_car', title: 'Voyagez', desc: 'Retrouvez votre conducteur et profitez du trajet à petit prix.', color: 'bg-orange-50 text-orange-500' },
            ].map((step, i) => (
              <div key={i} className="flex gap-4">
                <div className={`w-12 h-12 rounded-xl ${step.color} flex items-center justify-center shrink-0`}>
                  <span className="material-symbols-outlined text-2xl">{step.icon}</span>
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">{step.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* POPULAR ROUTES */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Trajets populaires</h2>
            <Link to="/trips/search" className="text-sm font-medium text-brand-green hover:underline flex items-center gap-1">
              Voir tous <span className="material-symbols-outlined text-base">arrow_forward</span>
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {popularRoutes.map((r, i) => (
              <button key={i} onClick={() => { setFrom(r.from); setTo(r.to); navigate(`/trips/search?from=${r.from}&to=${r.to}`); }}
                className="bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-brand-green hover:shadow-md transition-all group">
                <div className="flex items-center gap-1 mb-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                  <div className="flex-1 h-px bg-gray-200" />
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-green" />
                </div>
                <p className="text-xs font-medium text-gray-500">{r.from}</p>
                <p className="text-sm font-bold text-gray-900 group-hover:text-brand-green transition-colors">{r.to}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* TRUST SECTION */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col lg:flex-row items-center gap-16">
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Voyagez en toute confiance</h2>
              <p className="text-gray-500 mb-8">Nous vérifions l'identité de chaque conducteur pour vous garantir des trajets sûrs.</p>
              <div className="space-y-6">
                {[
                  { icon: 'verified_user', title: 'Profils vérifiés', desc: "L'identité de chaque conducteur est contrôlée par notre équipe.", color: 'text-blue-500 bg-blue-50' },
                  { icon: 'star', title: 'Avis communauté', desc: 'Des milliers d\'avis pour choisir le conducteur idéal.', color: 'text-yellow-500 bg-yellow-50' },
                  { icon: 'headset_mic', title: 'Support 24/7', desc: 'Notre équipe algérienne est disponible à tout moment.', color: 'text-green-500 bg-green-50' },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-xl ${item.color} flex items-center justify-center shrink-0`}>
                      <span className="material-symbols-outlined text-xl">{item.icon}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 mb-0.5">{item.title}</h3>
                      <p className="text-sm text-gray-500">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="w-full lg:w-96 shrink-0">
              <div className="rounded-2xl overflow-hidden shadow-xl border border-gray-100">
                <img src={securityImg} alt="Sécurité" className="w-full h-72 object-cover" />
                <div className="bg-white p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-brand-green/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-brand-green text-xl">verified</span>
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 text-sm">Conducteurs Vérifiés</p>
                      <p className="text-xs text-gray-500">Identité contrôlée</p>
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">Nous contrôlons l'identité de nos conducteurs pour vous offrir des trajets en toute sécurité.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-gray-50 border-t border-gray-200 py-12">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg bg-brand-green flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-base">commute</span>
                </div>
                <span className="font-bold text-gray-900">RohWinBghit</span>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">Covoiturage inter-wilayas en Algérie. Sûr, simple et économique.</p>
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm mb-3">Trajets populaires</h4>
              <ul className="space-y-2">
                {[{ from: 'Alger', to: 'Oran' }, { from: 'Alger', to: 'Constantine' }, { from: 'Oran', to: 'Alger' }, { from: 'Sétif', to: 'Alger' }].map(r => (
                  <li key={`${r.from}-${r.to}`}><Link to={`/trips/search?from=${r.from}&to=${r.to}`} className="text-xs text-gray-500 hover:text-brand-green transition-colors">Covoiturage {r.from} → {r.to}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm mb-3">Entreprise</h4>
              <ul className="space-y-2">
                {['À propos', 'Comment ça marche', 'Transparence'].map(l => (
                  <li key={l}><a href="#" className="text-xs text-gray-500 hover:text-brand-green transition-colors">{l}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm mb-3">Support</h4>
              <ul className="space-y-2">
                {["Centre d'aide", 'Informations légales', 'Paramètres des cookies'].map(l => (
                  <li key={l}><a href="#" className="text-xs text-gray-500 hover:text-brand-green transition-colors">{l}</a></li>
                ))}
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-200 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-gray-400">© RohWinBghit, 2026</p>
            <div className="flex items-center gap-4">
              {['facebook', 'twitter', 'instagram'].map(s => (
                <a key={s} href="#" className="text-gray-400 hover:text-gray-600 transition-colors">
                  <span className="material-symbols-outlined text-lg">{s === 'twitter' ? 'close' : s === 'facebook' ? 'group' : 'photo_camera'}</span>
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
