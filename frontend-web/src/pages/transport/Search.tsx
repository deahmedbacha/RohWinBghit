import { useState, useMemo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { transportApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { WILAYAS_STR } from '../../constants/wilayas';

const TransportSearch = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const type = searchParams.get('type') || 'bus';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const dateParam = searchParams.get('date') || '';
  const seats = Number(searchParams.get('seats')) || 1;

  // Filters
  const [maxPrice, setMaxPrice] = useState(3000);
  const [timeFilter, setTimeFilter] = useState<'matin' | 'apres-midi' | 'soir' | null>(null);
  const [trainClass, setTrainClass] = useState<'1ere' | '2eme' | null>(null);
  const [companyFilter, setCompanyFilter] = useState<string[]>([]);

  const { data: rawData, isLoading } = useQuery({
    queryKey: ['transport-search', type, from, to, dateParam, seats],
    queryFn: async () => {
      const params: any = { type };
      if (from) params.from = from;
      if (to) params.to = to;
      if (dateParam) params.date = dateParam;
      if (seats) params.seats = seats;
      params.limit = 100;
      const res = await transportApi.search(params);
      return res.data?.data || { results: [] };
    },
    staleTime: type === 'train' ? 0 : 30000,
  });

  const results = rawData?.results || [];

  // Unique companies for filter
  const companies = useMemo(() => {
    const set = new Set<string>();
    results.forEach((r: any) => { if (r.company_name) set.add(r.company_name); });
    return Array.from(set);
  }, [results]);

  // Apply filters
  const filtered = useMemo(() => {
    let out = [...results];
    if (timeFilter) {
      out = out.filter((s: any) => {
        const h = new Date(s.departure_time).getHours();
        if (timeFilter === 'matin') return h < 12;
        if (timeFilter === 'apres-midi') return h >= 12 && h < 18;
        return h >= 18;
      });
    }
    out = out.filter((s: any) => !s.price || parseFloat(s.price) <= maxPrice);
    if (type === 'train' && trainClass) {
      out = out.filter((s: any) => s.train_class === trainClass);
    }
    if (companyFilter.length > 0) {
      out = out.filter((s: any) => companyFilter.includes(s.company_name));
    }
    return out;
  }, [results, timeFilter, maxPrice, trainClass, companyFilter, type]);

  const resetFilters = () => { setMaxPrice(3000); setTimeFilter(null); setTrainClass(null); setCompanyFilter([]); };

  // Inline search edit
  const [editFrom, setEditFrom] = useState(from);
  const [editTo, setEditTo] = useState(to);
  const [editDate, setEditDate] = useState(dateParam);
  const [editSeats, setEditSeats] = useState(seats);
  const [editType, setEditType] = useState(type);

  const handleUpdateSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('type', editType);
    if (editFrom) params.set('from', editFrom);
    if (editTo) params.set('to', editTo);
    if (editDate) params.set('date', editDate);
    params.set('seats', editSeats.toString());
    setSearchParams(params);
  };

  const typeLabel = type === 'train' ? 'Train' : 'Bus';
  const typeIcon = type === 'train' ? 'train' : 'directions_bus';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 transition-colors duration-300">
      {/* HEADER */}
      <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl sticky top-0 z-50 border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-brand-green flex items-center justify-center text-white shadow-lg shadow-brand-green/20 group-hover:scale-105 transition-transform">
                <span className="material-symbols-outlined text-lg">commute</span>
              </div>
              <span className="text-lg font-black text-slate-900 dark:text-white tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
            </Link>
            <div className="flex items-center gap-2">
              <Link to="/trips/search" className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all hidden md:block">Covoiturage</Link>
              <Link to="/login" className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all hidden sm:block">Connexion</Link>
              <Link to="/register" className="bg-brand-green text-white text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-brand-dark shadow-lg shadow-brand-green/20 transition-all hover:-translate-y-0.5">Inscription</Link>
            </div>
          </div>
        </div>
      </header>

      {/* SEARCH BAR */}
      <div className="sticky top-[64px] z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto px-4">
          <form onSubmit={handleUpdateSearch} className="flex flex-col md:flex-row items-center gap-3">
            {/* Type tabs */}
            <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1 gap-1">
              {[
                { id: 'bus', icon: 'directions_bus', label: 'Bus' },
                { id: 'train', icon: 'train', label: 'Train' },
              ].map(t => (
                <button key={t.id} type="button" onClick={() => setEditType(t.id)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all ${editType === t.id ? 'bg-brand-green text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'}`}>
                  <span className="material-symbols-outlined text-base">{t.icon}</span>{t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 flex-1 h-12 hover:border-brand-green/50 transition-colors">
              <span className="material-symbols-outlined text-slate-400 text-xl">trip_origin</span>
              <select value={editFrom} onChange={e => setEditFrom(e.target.value)} className="bg-transparent border-none focus:ring-0 text-sm font-bold text-slate-800 dark:text-white w-full outline-none cursor-pointer">
                <option value="">Départ</option>
                {WILAYAS_STR.map(w => <option key={w.code} value={w.name}>{w.name}</option>)}
              </select>
            </div>

            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 flex-1 h-12 hover:border-brand-green/50 transition-colors">
              <span className="material-symbols-outlined text-slate-400 text-xl">location_on</span>
              <select value={editTo} onChange={e => setEditTo(e.target.value)} className="bg-transparent border-none focus:ring-0 text-sm font-bold text-slate-800 dark:text-white w-full outline-none cursor-pointer">
                <option value="">Destination</option>
                {WILAYAS_STR.map(w => <option key={w.code} value={w.name}>{w.name}</option>)}
              </select>
            </div>

            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 h-12">
              <span className="material-symbols-outlined text-slate-400">calendar_month</span>
              <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="bg-transparent border-none focus:ring-0 outline-none text-sm font-bold text-slate-800 dark:text-white cursor-pointer" />
            </div>

            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 w-20 h-12">
              <span className="material-symbols-outlined text-slate-400">person</span>
              <input type="number" min="1" max="10" value={editSeats} onChange={e => setEditSeats(parseInt(e.target.value))} className="bg-transparent border-none focus:ring-0 outline-none w-8 text-sm font-bold text-slate-800 dark:text-white text-center" />
            </div>

            <button type="submit" className="bg-brand-green text-white px-8 py-2.5 rounded-full font-bold hover:bg-brand-dark transition-colors h-12 flex items-center gap-2 shadow-lg shadow-brand-green/20">
              <span className="material-symbols-outlined text-lg">search</span>Chercher
            </button>
          </form>
        </div>
      </div>

      {/* MAIN */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-8">

          {/* Sidebar Filters */}
          <aside className="w-full lg:w-80 shrink-0">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-8 sticky top-[180px]">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Filtres</h2>
                <button onClick={resetFilters} className="text-xs font-semibold text-brand-green hover:underline">Réinitialiser</button>
              </div>

              {/* Time */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">schedule</span>Heure de départ
                </h3>
                <div className="flex flex-wrap gap-2">
                  {([{ key: 'matin', label: 'Matin', sub: '06-12h' }, { key: 'apres-midi', label: 'Après-midi', sub: '12-18h' }, { key: 'soir', label: 'Soir', sub: '18-00h' }] as const).map(t => (
                    <button key={t.key} onClick={() => setTimeFilter(timeFilter === t.key ? null : t.key)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${timeFilter === t.key ? 'border-brand-green bg-brand-green/10 text-brand-green' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-brand-green/50'}`}>
                      {t.label}<span className="text-[9px] ml-1 opacity-60">{t.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Price */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <span className="material-symbols-outlined text-brand-green">payments</span>Prix max
                  </h3>
                  <span className="text-xs font-bold text-brand-green">{maxPrice} DA</span>
                </div>
                <input value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))} className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-brand-green" max="5000" min="100" step="100" type="range" />
                <div className="flex justify-between mt-2 text-[10px] font-bold text-slate-400"><span>100 DA</span><span>5000 DA</span></div>
              </div>

              {/* Train Class */}
              {type === 'train' && (
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-brand-green">airline_seat_recline_extra</span>Classe
                  </h3>
                  <div className="flex gap-2">
                    {([{ key: '1ere', label: '1ère Classe' }, { key: '2eme', label: '2ème Classe' }] as const).map(c => (
                      <button key={c.key} onClick={() => setTrainClass(trainClass === c.key ? null : c.key)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold border text-center transition-all ${trainClass === c.key ? 'border-brand-green bg-brand-green/10 text-brand-green' : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-brand-green/50'}`}>
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Company */}
              {companies.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-brand-green">business</span>Compagnie
                  </h3>
                  <div className="space-y-2">
                    {companies.map(c => (
                      <label key={c} className="flex items-center gap-3 cursor-pointer group">
                        <input type="checkbox" checked={companyFilter.includes(c)} onChange={e => {
                          if (e.target.checked) setCompanyFilter([...companyFilter, c]);
                          else setCompanyFilter(companyFilter.filter(x => x !== c));
                        }} className="rounded text-brand-green focus:ring-brand-green bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600" />
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-brand-green transition-colors">{c}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Results */}
          <div className="flex-1">
            {/* Results header */}
            <div className="flex items-center justify-between mb-6 px-2">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${type === 'train' ? 'bg-blue-500/10 text-blue-500' : 'bg-orange-500/10 text-orange-500'}`}>
                  <span className="material-symbols-outlined text-2xl">{typeIcon}</span>
                </div>
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    <span className="text-slate-900 dark:text-white font-bold">{filtered.length} départs</span> {typeLabel}
                    {from && to && <span className="text-slate-400"> · {from} → {to}</span>}
                  </p>
                  {dateParam && <p className="text-xs text-slate-400 capitalize">{format(new Date(dateParam), 'EEEE d MMMM yyyy', { locale: fr })}</p>}
                  {rawData?.source === 'sntf_live' && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 flex items-center gap-0.5 w-fit mt-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Résultats en direct — SNTF.dz
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-12 h-12 border-4 border-brand-green/30 border-t-brand-green rounded-full animate-spin mb-4"></div>
                  <p className="text-slate-500 dark:text-slate-400 font-medium">Recherche des départs {typeLabel.toLowerCase()}...</p>
                </div>
              ) : filtered.length > 0 ? (
                filtered.map((s: any) => (
                  <div key={s.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:shadow-xl dark:hover:shadow-black/30 hover:border-brand-green/40 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="p-5 md:p-6">
                      {/* Top: Company + Price */}
                      <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-3">
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${type === 'train' ? 'bg-blue-500/10 text-blue-600' : 'bg-orange-500/10 text-orange-600'}`}>
                            <span className="material-symbols-outlined text-2xl">{typeIcon}</span>
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm">{s.company_name || (type === 'train' ? 'SNTF' : 'SOGRAL')}</h4>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              {s.train_number && <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">N° {s.train_number}</span>}
                              {s.train_type && <span className="text-[10px] font-medium text-slate-400 hidden sm:inline">{s.train_type}</span>}
                              {s.train_class && <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/20 text-blue-600">{s.train_class === '1ere' ? '1ère Classe' : '2ème Classe'}</span>}
                              {s.seats_available && <span className="text-[10px] text-slate-400">{s.seats_available} places</span>}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          {s.price ? (
                            <><span className="text-2xl font-black text-brand-green leading-none">{Math.round(parseFloat(s.price))}<span className="text-sm font-bold text-slate-400 ml-1">DA</span></span>
                            <span className="text-[10px] text-slate-400 block mt-0.5">par place</span></>
                          ) : (
                            <span className="text-xs font-bold text-blue-500">Voir prix sur SNTF</span>
                          )}
                        </div>
                      </div>

                      {/* Route */}
                      <div className="flex items-center gap-4 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl p-4">
                        <div className="text-center min-w-[60px]">
                          <span className="text-xl font-black text-slate-900 dark:text-white leading-none block">{s.departure_time ? format(new Date(s.departure_time), 'HH:mm') : '--:--'}</span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 block truncate max-w-[80px]">{s.from_city}</span>
                        </div>
                        <div className="flex-1 flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-400 mb-1.5">{s.duration_minutes ? `${Math.floor(s.duration_minutes / 60)}h${s.duration_minutes % 60 > 0 ? ` ${s.duration_minutes % 60}m` : ''}` : '—'}</span>
                          <div className="w-full flex items-center">
                            <div className="w-2 h-2 rounded-full bg-brand-green"></div>
                            <div className="flex-1 h-[2px] bg-gradient-to-r from-brand-green via-slate-300 dark:via-slate-600 to-brand-green relative">
                              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-50 dark:bg-slate-800 px-1.5 rounded">
                                <span className="material-symbols-outlined text-brand-green text-sm">{typeIcon}</span>
                              </span>
                            </div>
                            <div className="w-2 h-2 rounded-full bg-brand-green"></div>
                          </div>
                        </div>
                        <div className="text-center min-w-[60px]">
                          <span className="text-xl font-black text-slate-900 dark:text-white leading-none block">{s.arrival_time ? format(new Date(s.arrival_time), 'HH:mm') : '--:--'}</span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 block truncate max-w-[80px]">{s.to_city}</span>
                        </div>
                      </div>

                      {/* Bottom: Tags + CTA */}
                      <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          {s.from_station && <span className="text-[10px] text-slate-400 font-medium">{s.from_station}</span>}
                          {s.from_station && s.to_station && <span className="text-[10px] text-slate-300 dark:text-slate-600">→</span>}
                          {s.to_station && <span className="text-[10px] text-slate-400 font-medium">{s.to_station}</span>}
                        </div>
                        {s.is_live ? (
                          <a href={`https://www.sntf.dz`} target="_blank" rel="noopener noreferrer"
                            className="py-2.5 px-6 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all flex items-center gap-2 shadow-md shadow-blue-600/20">
                            Réserver sur SNTF <span className="material-symbols-outlined text-sm">open_in_new</span>
                          </a>
                        ) : (
                          <button onClick={() => navigate(`/transport/checkout?scheduleId=${s.id}&seats=${seats}`)}
                            className="py-2.5 px-6 bg-brand-green text-white rounded-xl font-bold text-sm hover:bg-brand-dark transition-all flex items-center gap-2 shadow-md shadow-brand-green/20 group-hover:shadow-lg">
                            Réserver <span className="material-symbols-outlined text-sm group-hover:translate-x-0.5 transition-transform">arrow_forward</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
                    <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-600">search_off</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Aucun départ trouvé</h3>
                  <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">Aucun {typeLabel.toLowerCase()} disponible pour cette recherche. Essayez de modifier vos critères.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TransportSearch;
