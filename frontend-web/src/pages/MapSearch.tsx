import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { tripsApi } from '../services/api';
import { format } from 'date-fns';
import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// Mock coordinates for demo
const cityCoords: { [key: string]: [number, number] } = {
    'Alger': [3.0588, 36.7538],
    'Algiers': [3.0588, 36.7538],
    'Oran': [-0.6331, 35.6969],
    'Constantine': [6.6147, 36.365],
    'Annaba': [7.755, 36.9],
    'Setif': [5.4134, 36.19],
    'Batna': [6.1735, 35.55],
    'Ghardaia': [3.6667, 32.4833],
    'Tlemcen': [-1.3167, 34.8833],
    'Bejaia': [5.08, 36.75],
    'Tizi Ouzou': [4.05, 36.71],
    'Chlef': [1.33, 36.16],
    'Blida': [2.83, 36.47],
    'Djelfa': [3.26, 34.67],
    'Sidi Bel Abbes': [-0.63, 35.2],
    'Biskra': [5.73, 34.85],
    'Tiaret': [1.32, 35.37],
    'Adrar': [-0.29, 27.87],
    'Ouargla': [5.33, 31.95],
    'Aflou': [2.102, 34.113],
    'El Abiodh Sidi Cheikh': [0.544, 32.889],
    'El Aricha': [-1.385, 34.246],
    'El Kantara': [5.705, 35.225],
    'Barika': [5.365, 35.389],
    'Bou Saâda': [4.180, 35.213],
    'Bir El Ater': [8.061, 34.747],
    'Ksar El Boukhari': [2.730, 35.889],
    'Ksar Chellala': [2.316, 35.161],
    'Aïn Oussara': [2.906, 35.451],
    'Messaad': [3.504, 34.161]
};

const getCoords = (city: string) => {
    // Return coords or random nearby generic point in Algeria if unknown
    // Default to a point around the center of population density if unknown
    return cityCoords[city] || [3.0 + (Math.random() - 0.5) * 5, 36.0 + (Math.random() - 0.5) * 2];
};

const MapSearch = () => {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [searchParams] = useSearchParams();
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const markers = useRef<maplibregl.Marker[]>([]);

    // Fetch trips based on URL params
    const { data: trips, isLoading } = useQuery({
        queryKey: ['trips', searchParams.toString()],
        queryFn: async () => {
            const params: any = {};
            if (searchParams.get('from')) params.from = searchParams.get('from');
            if (searchParams.get('to')) params.to = searchParams.get('to');
            if (searchParams.get('date')) params.date = searchParams.get('date');
            if (searchParams.get('seats')) params.seats = searchParams.get('seats');

            const response = await tripsApi.search(params);
            return response.data.data || [];
        },
        enabled: true
    });

    useEffect(() => {
        if (map.current || !mapContainer.current) return;

        map.current = new maplibregl.Map({
            container: mapContainer.current,
            style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
            center: [3.0, 36.0], // Center of Algeria (north)
            zoom: 6,
            attributionControl: false
        });

        // Add navigation controls
        map.current.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

        // Add geolocate control
        map.current.addControl(new maplibregl.GeolocateControl({
            positionOptions: { enableHighAccuracy: true },
            trackUserLocation: true
        }), 'bottom-right');

        return () => {
            map.current?.remove();
            map.current = null;
        };
    }, []);

    // Update markers when trips change
    useEffect(() => {
        if (!map.current || !trips) return;

        // Clear existing markers
        markers.current.forEach(marker => marker.remove());
        markers.current = [];

        trips.forEach((trip: any) => {
            const coords = getCoords(trip.from_city); // Use departure city for now

            // Create custom marker element
            const el = document.createElement('div');
            el.className = 'map-marker-custom group cursor-pointer';
            // We use inline styles or existing tailwind classes. Since we can't fully control innerHTML react-way easily here, we use string
            el.innerHTML = `
                <div class="relative transform transition-transform hover:scale-110 hover:z-50">
                    <div class="bg-white rounded-xl shadow-lg p-1.5 flex items-center gap-2 border border-slate-200">
                         <div class="font-bold text-slate-900 text-xs">${trip.price_per_seat} DA</div>
                    </div>
                     <div class="absolute w-2 h-2 bg-white border-b border-r border-slate-200 transform rotate-45 left-1/2 -translate-x-1/2 -bottom-1 z-0"></div>
                </div>
            `;

            el.addEventListener('click', () => {
                navigate(`/trips/${trip.id}`);
            });

            const marker = new maplibregl.Marker({ element: el })
                .setLngLat(coords as [number, number])
                .addTo(map.current!);

            markers.current.push(marker);
        });

        // Fit bounds if trips exist
        if (trips.length > 0) {
            const bounds = new maplibregl.LngLatBounds();
            trips.forEach((trip: any) => {
                bounds.extend(getCoords(trip.from_city) as [number, number]);
                bounds.extend(getCoords(trip.to_city) as [number, number]);
            });
            map.current.fitBounds(bounds, { padding: 80, maxZoom: 12 });
        }
    }, [trips, navigate]);


    return (
        <div className="bg-white h-screen flex flex-col relative overflow-hidden font-sans text-slate-900">
            <style>{`
        .zellige-pattern {
            background-image: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%2316a34a' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
        }
        .custom-scrollbar::-webkit-scrollbar {
            width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
            background: #f1f1f1;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #cbd5e1;
            border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #94a3b8;
        }
      `}</style>

            <div className="fixed inset-0 z-0 pointer-events-none zellige-pattern opacity-100 h-full w-full"></div>

            <header className="bg-white z-50 border-b border-brand-green/10 flex-shrink-0">
                <div className="w-full px-4 sm:px-6">
                    <div className="flex justify-between items-center h-16">
                        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-green to-brand-dark flex items-center justify-center text-white shadow-soft transform rotate-3">
                                <span className="material-symbols-outlined text-xl">commute</span>
                            </div>
                            <span className="text-xl font-extrabold text-slate-900 tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
                        </div>

                        <div className="hidden md:flex items-center bg-slate-100 rounded-full px-4 py-1.5 border border-slate-200">
                            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                                <span>{searchParams.get('from') || 'Départ'}</span>
                                <span className="material-symbols-outlined text-slate-400 text-xs">arrow_forward</span>
                                <span>{searchParams.get('to') || 'Destination'}</span>
                            </div>
                            <span className="h-4 w-px bg-slate-300 mx-3"></span>
                            <div className="text-slate-600 text-xs font-medium">
                                {searchParams.get('date') || "Aujourd'hui"}, {searchParams.get('seats') || 1} Passager
                            </div>
                            <button className="ml-3 text-brand-green hover:bg-white hover:shadow-sm p-1 rounded-full transition-all" onClick={() => navigate('/trips/search?' + searchParams.toString())}>
                                <span className="material-symbols-outlined text-lg">edit</span>
                            </button>
                        </div>

                        <div className="flex items-center gap-4">
                            <nav className="hidden md:flex items-center gap-6">
                                <a className="flex items-center gap-1 text-slate-600 hover:text-brand-green transition-colors font-semibold text-sm cursor-pointer" onClick={() => navigate('/trips/search')}>
                                    <span className="material-symbols-outlined text-lg">search</span>
                                    Rechercher
                                </a>
                                <a className="flex items-center gap-1 text-slate-600 hover:text-brand-green transition-colors font-semibold text-sm cursor-pointer" onClick={() => navigate('/driver/publish')}>
                                    <span className="material-symbols-outlined text-lg">add_circle</span>
                                    Publier
                                </a>
                            </nav>
                            <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden border border-slate-300 cursor-pointer">
                                <img alt="Profile" className="w-full h-full object-cover" src={user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.fullName || 'User'}`} />
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex flex-1 overflow-hidden relative z-10">
                {/* Sidebar List */}
                <div className="w-full md:w-[420px] lg:w-[480px] flex-shrink-0 bg-white shadow-xl z-20 flex flex-col h-full border-r border-slate-200">
                    <div className="p-4 border-b border-slate-100 bg-white sticky top-0 z-30">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-slate-900">{trips?.length || 0} trajets disponibles</h2>
                            <button className="flex items-center gap-1 text-slate-500 hover:text-brand-green text-sm font-medium border border-slate-200 rounded-lg px-3 py-1.5 transition-colors">
                                <span className="material-symbols-outlined text-lg">tune</span>
                                Filtres
                            </button>
                        </div>
                        <div className="flex bg-slate-100 p-1 rounded-xl">
                            <button className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-bold text-sm bg-white text-brand-green shadow-sm transition-all">
                                <span className="material-symbols-outlined text-lg">directions_car</span>
                                Covoiturage
                            </button>
                            <button className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-semibold text-sm text-slate-500 hover:text-slate-700 transition-colors">
                                <span className="material-symbols-outlined text-lg">directions_bus</span>
                                Bus
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4 bg-slate-50/50">
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center py-20">
                                <div className="w-12 h-12 border-4 border-brand-green/30 border-t-brand-green rounded-full animate-spin mb-4"></div>
                                <p className="text-slate-500 font-medium">Chargement des trajets...</p>
                            </div>
                        ) : trips && trips.length > 0 ? (
                            trips.map((trip: any) => (
                                <div key={trip.id} className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm hover:shadow-md hover:border-brand-green/30 transition-all cursor-pointer group" onClick={() => navigate(`/trips/${trip.id}`)}>
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex gap-3">
                                            <div className="flex flex-col items-center gap-1 pt-1">
                                                <div className="text-sm font-bold text-slate-900">{format(new Date(trip.departure_time), 'HH:mm')}</div>
                                                <div className="h-8 border-l-2 border-dotted border-slate-300"></div>
                                                <div className="text-sm font-bold text-slate-500">
                                                    {trip.duration ?
                                                        format(new Date(new Date(trip.departure_time).getTime() + trip.duration * 60000), 'HH:mm')
                                                        : '--:--'}
                                                </div>
                                            </div>
                                            <div className="flex flex-col justify-between h-full gap-2">
                                                <div>
                                                    <h4 className="font-bold text-slate-900 text-sm">{trip.from_city}</h4>
                                                    <p className="text-slate-500 text-xs truncate max-w-[140px]">{trip.pickup_address || trip.from_city}</p>
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-slate-900 text-sm">{trip.to_city}</h4>
                                                    <p className="text-slate-500 text-xs truncate max-w-[140px]">{trip.dropoff_address || trip.to_city}</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-lg font-extrabold text-brand-orange">{trip.price_per_seat} DA</div>
                                            <div className="text-xs font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded mt-1 inline-block">{trip.available_seats} places</div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                                        <div className="flex items-center gap-2">
                                            <div className="relative w-8 h-8">
                                                <img alt={trip.driver_name} className="w-full h-full rounded-full object-cover border border-slate-200" src={trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver_name}`} />
                                                <div className="absolute -bottom-1 -right-1 bg-brand-green text-white p-[2px] rounded-full border border-white">
                                                    <span className="material-symbols-outlined text-[10px] block">verified</span>
                                                </div>
                                            </div>
                                            <div className="text-xs">
                                                <div className="font-bold text-slate-900">{trip.driver_name}</div>
                                                <div className="flex items-center gap-0.5 text-slate-500">
                                                    <span className="material-symbols-outlined text-[10px] text-yellow-400 fill-current">star</span> {trip.driver_rating || 'N/A'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {trip.preferences?.includes('women_only') && (
                                                <span className="flex items-center gap-1 text-xs font-bold text-pink-600 bg-pink-50 px-2 py-0.5 rounded-full">
                                                    <span className="material-symbols-outlined text-xs">female</span> Femmes
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-10">
                                <div className="text-slate-400 mb-2">
                                    <span className="material-symbols-outlined text-4xl">travel_explore</span>
                                </div>
                                <h3 className="font-bold text-slate-900">Aucun trajet trouvé</h3>
                                <p className="text-sm text-slate-500">Essayez une autre recherche.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Map Area */}
                <div className="flex-1 relative bg-slate-200 h-full w-full">
                    <div ref={mapContainer} className="absolute inset-0 w-full h-full" />
                </div>
            </div>
        </div>
    );
};

export default MapSearch;
