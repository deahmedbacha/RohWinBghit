import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { tripsApi } from '../../services/api'; // Removed wilayasApi as used in sidebar filters maybe?
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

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
      if (from) params.from = from;
      if (to) params.to = to;
      if (dateParam) params.date = dateParam;
      if (seats) params.seats = seats;

      const response = await tripsApi.search(params);
      return response.data.data || [];
    },
    enabled: true // Always try to fetch if loaded, or filter by hasSearchParams if preferred
  });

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
              onClick={() => navigate('/')}
              className="flex items-center gap-2 px-6 py-2.5 text-brand-green bg-white hover:bg-slate-50 border border-slate-200 rounded-full font-bold transition-all text-sm w-full md:w-auto justify-center shadow-sm"
            >
              <span className="material-symbols-outlined text-lg">tune</span>
              Modifier
            </button>
          </div>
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
                <button className="text-xs font-semibold text-brand-green hover:underline">Réinitialiser</button>
              </div>

              {/* Departure Time Filter */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-brand-green">schedule</span>
                  Heure de départ
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-green/50 transition-all">Matin</button>
                  <button className="px-4 py-2 rounded-xl text-xs font-bold border-2 border-brand-green bg-brand-green/5 text-brand-green">Après-midi</button>
                  <button className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-green/50 transition-all">Soir</button>
                </div>
              </div>

              {/* Price Range Filter */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <span className="material-symbols-outlined text-brand-green">payments</span>
                    Prix
                  </h3>
                  <span className="text-xs font-bold text-brand-green">Max 2500 DA</span>
                </div>
                <input className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-brand-green" max="5000" min="500" step="100" type="range" />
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
                  <button className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center font-bold text-slate-600 hover:border-brand-green transition-all">1</button>
                  <button className="w-10 h-10 rounded-xl border-2 border-brand-green bg-brand-green/5 flex items-center justify-center font-bold text-brand-green">2</button>
                  <button className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center font-bold text-slate-600">3+</button>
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
                    <input className="rounded text-brand-green focus:ring-brand-green bg-slate-100 border-slate-300" type="checkbox" />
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

              <button className="w-full py-3.5 bg-brand-green/10 text-brand-green dark:text-white rounded-full font-bold shadow-lg shadow-brand-green/20 hover:scale-[1.02] transition-all">
                Appliquer les filtres
              </button>
            </div>
          </aside>

          {/* Results List */}
          <div className="flex-1">
            {/* Quick Filter Tabs */}
            <div className="bg-white p-2 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-2 mb-6 overflow-x-auto scrollbar-hide">
              <button className="flex-1 min-w-[120px] py-3 px-4 rounded-xl font-bold text-sm bg-brand-light border border-brand-green/20 text-brand-green flex items-center justify-center gap-2 transition-all shadow-sm">
                Tout <span className="bg-white text-brand-green text-[10px] py-0.5 px-2 rounded-full font-extrabold shadow-sm">{trips?.length || 0}</span>
              </button>
              <button className="flex-1 min-w-[120px] py-3 px-4 rounded-xl font-bold text-sm text-slate-500 hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-center gap-2 transition-all">
                <span className="material-symbols-outlined text-lg">directions_car</span>
                Covoiturage
              </button>
              <button className="flex-1 min-w-[120px] py-3 px-4 rounded-xl font-bold text-sm text-slate-500 hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-center gap-2 transition-all">
                <span className="material-symbols-outlined text-lg">directions_bus</span>
                Bus
              </button>
            </div>

            {/* Results Count & Sort */}
            <div className="flex items-center justify-between mb-6 px-2">
              <p className="text-slate-600 font-medium text-sm">
                <span className="text-slate-900 font-bold">{trips?.length || 0} trajets</span> trouvés <span className="text-slate-400">
                  {date ? format(date, 'EEEE d MMMM', { locale: fr }) : ''}
                </span>
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400">Trier par:</span>
                <select className="text-xs font-bold text-slate-800 border-none bg-transparent focus:ring-0 cursor-pointer pr-8">
                  <option>Prix le plus bas</option>
                  <option>Départ le plus tôt</option>
                  <option>Avis</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-12 h-12 border-4 border-brand-green/30 border-t-brand-green rounded-full animate-spin mb-4"></div>
                  <p className="text-slate-500 font-medium">Recherche des meilleurs trajets...</p>
                </div>
              ) : trips && trips.length > 0 ? (
                trips.map((trip: any) => (
                  <div key={trip.id} onClick={() => navigate(`/trips/${trip.id}`)} className="trip-card bg-white p-0 rounded-3xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-brand-green/30 flex flex-col md:flex-row items-stretch gap-0 relative overflow-hidden cursor-pointer group transition-all duration-300">

                    {/* Left: Driver & Time (Mobile optimized) */}
                    <div className="p-6 flex flex-col justify-between gap-4 md:w-64 shrink-0 bg-slate-50/50 border-r border-slate-100">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <div className="w-14 h-14 rounded-full bg-slate-200 overflow-hidden border-2 border-white shadow-sm group-hover:scale-105 transition-transform">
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
                            <span className="text-xs font-bold text-slate-700">{trip.driver_rating || 'N/A'}</span>
                            <span className="text-[10px] text-slate-400 font-medium">({trip.driver_trips_count || 12} trajets)</span>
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
                          <span className="text-2xl font-extrabold text-slate-900">{format(new Date(trip.departure_time), 'HH:mm')}</span>
                          <span className="text-xs font-semibold text-slate-500 mt-1">{trip.from_city}</span>
                          <span className="text-[10px] text-slate-400 max-w-[120px] truncate">{trip.pickup_address || 'Centre ville'}</span>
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

                        <div className="flex flex-col text-right">
                          <span className="text-2xl font-extrabold text-slate-400">--:--</span>
                          <span className="text-xs font-semibold text-slate-500 mt-1">{trip.to_city}</span>
                          <span className="text-[10px] text-slate-400 max-w-[120px] truncate ml-auto">{trip.dropoff_address || 'Centre ville'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Price & Button */}
                    <div className="p-6 flex flex-col items-end justify-center gap-3 w-full md:w-auto min-w-[140px] border-t md:border-t-0 md:border-l border-slate-100 bg-white/50">
                      <div className="text-right">
                        <span className="block text-2xl font-black text-brand-green">{trip.price_per_seat} <span className="text-sm font-bold text-slate-500">DA</span></span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md inline-block mt-1 ${trip.available_seats > 1 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                          {trip.available_seats} places rest.
                        </span>
                      </div>
                      <button className="w-full py-2.5 px-4 bg-slate-900 text-white rounded-xl font-bold text-sm shadow-lg shadow-slate-900/10 hover:bg-brand-green hover:shadow-brand-green/20 transition-all flex items-center justify-center gap-2 group-hover:scale-105">
                        <span>Réserver</span>
                        <span className="material-symbols-outlined text-sm">arrow_forward</span>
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
