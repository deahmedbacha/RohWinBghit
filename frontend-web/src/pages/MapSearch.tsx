import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { tripsApi } from '../services/api';
import { format } from 'date-fns';
import React, { useState, useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import axios from 'axios';

// ── Comprehensive Algeria city/wilaya coordinates (no API needed) ──────────────
const ALGERIA_COORDS: Record<string, [number, number]> = {
  'Adrar': [0.2921, 27.8741], 'Chlef': [1.3300, 36.1647], 'Laghouat': [2.8650, 33.8000],
  'Oum El Bouaghi': [7.1108, 35.8789], 'Batna': [6.1735, 35.5550],
  'Béjaïa': [5.0842, 36.7511], 'Bejaia': [5.0842, 36.7511], 'Biskra': [5.7333, 34.8500],
  'Bechar': [2.2165, 31.6238], 'Béchar': [2.2165, 31.6238], 'Blida': [2.8289, 36.4703],
  'Bouira': [3.9015, 36.3712], 'Tamanrasset': [5.5238, 22.7851], 'Tebessa': [8.1273, 35.4042],
  'Tlemcen': [-1.3174, 34.8780], 'Tiaret': [1.3223, 35.3711], 'Tizi Ouzou': [4.0480, 36.7169],
  'Tizi-Ouzou': [4.0480, 36.7169], 'Alger': [3.0588, 36.7538], 'Algiers': [3.0588, 36.7538],
  'Alger Center': [3.0588, 36.7538], 'Djelfa': [3.2500, 34.6736], 'Jijel': [5.7667, 36.8206],
  'Setif': [5.4113, 36.1898], 'Sétif': [5.4113, 36.1898], 'Saida': [0.1500, 34.8303],
  'Saïda': [0.1500, 34.8303], 'Skikda': [6.9054, 36.8761], 'Sidi Bel Abbes': [-0.6331, 35.1897],
  'Sidi Bel Abbès': [-0.6331, 35.1897], 'Sidi Bel-Abbès': [-0.6331, 35.1897],
  'Annaba': [7.7669, 36.9000], 'Guelma': [7.4260, 36.4620], 'Constantine': [6.6147, 36.3650],
  'Medea': [2.7500, 36.2636], 'Médéa': [2.7500, 36.2636], 'Mostaganem': [0.0892, 35.9311],
  'Msila': [4.5383, 35.7061], 'M\'Sila': [4.5383, 35.7061], 'Mascara': [0.1406, 35.3962],
  'Ouargla': [5.3247, 31.9492], 'Oran': [-0.6331, 35.6969], 'El Bayadh': [1.0167, 33.6833],
  'Illizi': [8.4833, 26.5167], 'Bordj Bou Arreridj': [4.7631, 36.0720],
  'Boumerdes': [3.4770, 36.7638], 'Boumerdès': [3.4770, 36.7638],
  'El Tarf': [8.3134, 36.7673], 'Tindouf': [-8.1473, 27.6741],
  'Tissemsilt': [1.8127, 35.6076], 'El Oued': [6.8630, 33.3680],
  'Khenchela': [7.1429, 35.4295], 'Souk Ahras': [7.9510, 36.2865],
  'Tipaza': [2.4477, 36.5880], 'Tipasa': [2.4477, 36.5880], 'Mila': [6.2634, 36.4479],
  'Ain Defla': [1.9670, 36.2567], 'Aïn Defla': [1.9670, 36.2567], 'Naama': [-0.3166, 33.2710],
  'Nâama': [-0.3166, 33.2710], 'Ain Temouchent': [-1.1390, 35.2987],
  'Aïn Témouchent': [-1.1390, 35.2987], 'Ghardaia': [3.6686, 32.4900],
  "Ghardaïa": [3.6686, 32.4900], 'Relizane': [0.5550, 35.7386],
  'Bab Ezzouar': [3.1889, 36.7281], 'bab ezzouar': [3.1889, 36.7281],
  'El Amria': [-0.9800, 35.5400], 'el amria': [-0.9800, 35.5400],
  'Oran Ville': [-0.6331, 35.6969], 'Bejaia City': [5.0842, 36.7511],
  'Bejaia center': [5.0842, 36.7511], 'Tizi Ouzou center': [4.0480, 36.7169],
  'Constantine center': [6.6147, 36.3650], 'Annaba center': [7.7669, 36.9000],
};

// ── Route cache ────────────────────────────────────────────────────────────────
const routeCache: Record<string, { duration: number; distance: number }> = {};

const getCoords = (city: string): [number, number] | null => {
  if (!city) return null;
  if (ALGERIA_COORDS[city]) return ALGERIA_COORDS[city];
  const lower = city.toLowerCase();
  const key = Object.keys(ALGERIA_COORDS).find(k => k.toLowerCase() === lower);
  if (key) return ALGERIA_COORDS[key];
  const partial = Object.keys(ALGERIA_COORDS).find(
    k => lower.startsWith(k.toLowerCase()) || k.toLowerCase().startsWith(lower)
  );
  if (partial) return ALGERIA_COORDS[partial];
  return null;
};

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}min` : `${m}min`;
};

/**
 * Haversine straight-line distance (km) + road-factor estimate.
 * Uses a 1.35 road-factor multiplier so the displayed distance and
 * duration are closer to real-world values than the raw crow-flies figure.
 */
const haversineRoute = (
  from: [number, number],
  to: [number, number]
): { distanceM: number; durationSec: number } => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(to[1] - from[1]);
  const dLon = toRad(to[0] - from[0]);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from[1])) * Math.cos(toRad(to[1])) * Math.sin(dLon / 2) ** 2;
  const straightKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadKm = straightKm * 1.35;          // road-factor correction
  const durationSec = (roadKm / 90) * 3600;  // assume avg 90 km/h on Algerian highways
  return { distanceM: roadKm * 1000, durationSec };
};

// ── TripCard ───────────────────────────────────────────────────────────────────
const TripCard = ({ trip, isSelected, onClick, onReserver, geocodeTrigger }: any) => {
  const [arrivalTime, setArrivalTime] = useState<string | null>(null);

  useEffect(() => {
    const computeArrival = () => {
      const dep = new Date(trip.departure_time);

      // Prefer server-supplied duration
      if (trip.duration) {
        setArrivalTime(format(new Date(dep.getTime() + trip.duration * 60_000), 'HH:mm'));
        return;
      }

      const cacheKey = `${trip.from_city}-${trip.to_city}`;
      if (routeCache[cacheKey]) {
        setArrivalTime(
          format(new Date(dep.getTime() + routeCache[cacheKey].duration * 1000), 'HH:mm')
        );
        return;
      }

      const from = getCoords(trip.from_city);
      const to = getCoords(trip.to_city);
      if (from && to) {
        const { distanceM, durationSec } = haversineRoute(from, to);
        routeCache[cacheKey] = { duration: durationSec, distance: distanceM };
        setArrivalTime(format(new Date(dep.getTime() + durationSec * 1000), 'HH:mm'));
      }
    };

    computeArrival();
  }, [trip, geocodeTrigger]);

  const dep = format(new Date(trip.departure_time), 'HH:mm');

  return (
    <div
      className={`bg-white rounded-xl p-4 border shadow-sm transition-all cursor-pointer group ${
        isSelected
          ? 'border-brand-green ring-2 ring-brand-green/40 shadow-md z-10 relative'
          : 'border-slate-200 hover:shadow-md hover:border-brand-green/30'
      }`}
      onClick={onClick}
    >
      <div className="flex justify-between items-start mb-3">
        <div className="flex gap-3">
          <div className="flex flex-col items-center gap-1 pt-1">
            <div className="text-sm font-bold text-slate-900">{dep}</div>
            <div className="h-8 border-l-2 border-dotted border-slate-300" />
            <div className="text-sm font-bold text-brand-green">{arrivalTime || '--:--'}</div>
          </div>
          <div className="flex flex-col justify-between h-full gap-2">
            <div>
              <h4 className="font-bold text-slate-900 text-sm">{trip.from_city}</h4>
              <p className="text-slate-500 text-xs truncate max-w-[140px]">
                {trip.pickup_address || trip.from_city}
              </p>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">{trip.to_city}</h4>
              <p className="text-slate-500 text-xs truncate max-w-[140px]">
                {trip.dropoff_address || trip.to_city}
              </p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-extrabold text-brand-orange">{trip.price_per_seat} DA</div>
          <div className="text-xs font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded mt-1 inline-block">
            {trip.available_seats} places
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="relative w-8 h-8">
            <img
              alt={trip.driver_name || 'Conducteur'}
              className="w-full h-full rounded-full object-cover border border-slate-200"
              src={trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver_name || 'Driver'}`}
            />
            <div className="absolute -bottom-1 -right-1 bg-brand-green text-white p-[2px] rounded-full border border-white">
              <span className="material-symbols-outlined text-[10px] block">verified</span>
            </div>
          </div>
          <div className="text-xs">
            <div className="font-bold text-slate-900">{trip.driver_name || 'Conducteur'}</div>
            <div className="flex items-center gap-0.5 text-slate-500">
              <span className="material-symbols-outlined text-[10px] text-yellow-400">star</span>{' '}
              {trip.driver_rating || 'N/A'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {trip.preferences?.includes('women_only') && (
            <span className="flex items-center gap-1 text-xs font-bold text-pink-600 bg-pink-50 px-2 py-0.5 rounded-full">
              <span className="material-symbols-outlined text-xs">female</span> Femmes
            </span>
          )}
          <button
            onClick={e => {
              e.stopPropagation();
              onReserver();
            }}
            className="px-3 py-1.5 bg-brand-green hover:bg-green-700 text-white text-sm font-bold rounded-lg transition-colors shadow-sm"
          >
            Réserver
          </button>
        </div>
      </div>
    </div>
  );
};

// ── MapSearch ──────────────────────────────────────────────────────────────────
const MapSearch = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const mapLoaded = useRef(false);
  const markers = useRef<maplibregl.Marker[]>([]);

  const [geocodeTrigger] = useState(0);
  const [selectedTrip, setSelectedTrip] = useState<any>(null);
  const [routeInfo, setRouteInfo] = useState<{
    distance: number;
    duration: number;
    arrivalTime: string;
    departureTime: string;
  } | null>(null);

  const { data: trips, isLoading } = useQuery({
    queryKey: ['trips', searchParams.toString()],
    queryFn: async () => {
      const params: any = {};
      if (searchParams.get('from')) params.from = searchParams.get('from');
      if (searchParams.get('to')) params.to = searchParams.get('to');
      if (searchParams.get('date')) params.date = searchParams.get('date');
      if (searchParams.get('seats')) params.seats = searchParams.get('seats');
      const response = await tripsApi.search(params);
      const rawTrips = response.data.data || [];
      return rawTrips.map((t: any) => ({
        ...t,
        from_city: t.from?.city || t.from_city,
        to_city: t.to?.city || t.to_city,
        price_per_seat: t.pricing?.perSeat || t.price_per_seat,
        available_seats: t.seats?.available || t.available_seats,
        departure_time: t.departure?.time || t.departure_time,
        driver_name: t.driver?.fullName || t.driver_name || (t.driver_first_name ? `${t.driver_first_name} ${t.driver_last_name}` : 'Conducteur'),
        driver_avatar: t.driver?.avatarUrl || t.driver_avatar,
        duration: t.distance?.durationMinutes || t.duration,
        preferences: t.options ? Object.keys(t.options).filter(k => t.options[k]) : (t.preferences || [])
      }));
    },
  });

  // ── Init map ──
  useEffect(() => {
    if (map.current || !mapContainer.current) return;
    const m = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      center: [3.0, 28.0],
      zoom: 5,
      attributionControl: false,
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    m.on('load', () => {
      mapLoaded.current = true;
      (window as any)._mapRef = m;
    });
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      mapLoaded.current = false;
    };
  }, []);

  // ── Draw or clear route whenever selectedTrip changes ──
  useEffect(() => {
    if (!selectedTrip) {
      clearRoute();
      setRouteInfo(null);
      updateMarkers(trips || [], null);
      return;
    }
    drawRoute(selectedTrip);
    updateMarkers(trips || [], selectedTrip);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTrip]);

  // ── Render markers when trips change ──
  useEffect(() => {
    if (!map.current || !trips) return;
    const waitAndRender = () => {
      if (mapLoaded.current) updateMarkers(trips, selectedTrip);
      else map.current!.once('load', () => updateMarkers(trips, selectedTrip));
    };
    waitAndRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips]);

  // ── Fit bounds on first load ──
  useEffect(() => {
    if (!trips || !map.current || selectedTrip) return;
    const wait = () => {
      const bounds = new maplibregl.LngLatBounds();
      let has = false;
      trips.forEach((t: any) => {
        const c = getCoords(t.from_city);
        if (c) { bounds.extend(c); has = true; }
      });
      if (has) map.current!.fitBounds(bounds, { padding: 80, maxZoom: 8, duration: 1000 });
    };
    if (mapLoaded.current) wait();
    else map.current.once('load', wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips]);

  const renderLineOnMap = (coordinates: [number, number][], dashed = false) => {
    const m = map.current;
    if (!m) return;

    if (!m.isStyleLoaded()) {
      m.once('idle', () => renderLineOnMap(coordinates, dashed));
      return;
    }

    try {
      if (m.getLayer('route-line')) m.removeLayer('route-line');
      if (m.getSource('route')) m.removeSource('route');
    } catch (e) { /* ignore cleanup errors */ }

    try {
      m.addSource('route', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates },
        },
      });

      m.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#16a34a',
          'line-width': 5,
          'line-opacity': 0.85,
          ...(dashed ? { 'line-dasharray': [4, 3] } : {}),
        },
      });

      const bounds = coordinates.reduce(
        (b, c) => b.extend(c),
        new maplibregl.LngLatBounds(coordinates[0], coordinates[0])
      );
      m.fitBounds(bounds, { padding: 80, maxZoom: 12, duration: 1200 });
    } catch (err) {
      console.error('[renderLineOnMap] FAILED:', err);
    }
  };

  const clearRoute = () => {
    if (!map.current) return;
    try {
      if (map.current.getLayer('route-line')) map.current.removeLayer('route-line');
      if (map.current.getSource('route')) map.current.removeSource('route');
    } catch (e) { /* ignore */ }
  };

  /**
   * drawRoute — Uses Haversine + straight-line rendering as an instant fallback,
   * then fetches the precise curvy road directions from OSRM via the Vite proxy.
   */
  const drawRoute = async (trip: any) => {
    const m = map.current;
    if (!m) return;

    // Wait for style if needed
    if (!mapLoaded.current) {
      await new Promise<void>(resolve => { m.once('load', () => resolve()); });
      mapLoaded.current = true;
    }

    const from = getCoords(trip.from_city);
    const to = getCoords(trip.to_city);
    if (!from || !to) {
      console.warn(`No coords for: ${trip.from_city} or ${trip.to_city}`);
      return;
    }

    const { distanceM, durationSec } = haversineRoute(from, to);
    const dep = new Date(trip.departure_time);
    const arr = new Date(dep.getTime() + durationSec * 1000);

    // Cache for TripCard reuse
    routeCache[`${trip.from_city}-${trip.to_city}`] = {
      duration: durationSec,
      distance: distanceM,
    };

    // Draw a dashed straight line (accurate enough for Algeria intercity routes) instantly
    renderLineOnMap([from, to], true);

    setRouteInfo({
      distance: distanceM,
      duration: durationSec,
      departureTime: format(dep, 'HH:mm'),
      arrivalTime: format(arr, 'HH:mm'),
    });

    // Attempt to fetch exact road line via OSRM proxy
    try {
      const res = await axios.get(
        `/osrm/route/v1/driving/${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson`,
        { timeout: 8000 }
      );
      const route = res.data.routes?.[0];
      if (route && map.current) {
        const exactDuration = route.duration;
        const exactArr = new Date(dep.getTime() + exactDuration * 1000);
        
        routeCache[`${trip.from_city}-${trip.to_city}`] = {
          duration: exactDuration,
          distance: route.distance,
        };

        setRouteInfo({
          distance: route.distance,
          duration: exactDuration,
          departureTime: format(dep, 'HH:mm'),
          arrivalTime: format(exactArr, 'HH:mm'),
        });

        // Replace dashed straight line with the accurate curved road polyline
        renderLineOnMap(route.geometry.coordinates, false);
      }
    } catch (err: any) {
      console.warn('[Routing] Failed to fetch exact road from OSRM proxy, using straight-line fallback.', err.message);
    }
  };

  const updateMarkers = (allTrips: any[], active: any) => {
    if (!map.current) return;
    markers.current.forEach(m => m.remove());
    markers.current = [];

    allTrips.forEach((trip: any) => {
      const coords = getCoords(trip.from_city);
      if (!coords) return;

      const isSelected = active?.id === trip.id;
      if (active && !isSelected) return; // hide others when one is active

      const el = document.createElement('div');
      el.style.cssText = 'cursor:pointer;';
      el.innerHTML = `
        <div style="
          background:${isSelected ? '#f97316' : '#fff'};
          color:${isSelected ? '#fff' : '#0f172a'};
          border:2px solid ${isSelected ? '#f97316' : '#e2e8f0'};
          border-radius:12px;
          padding:4px 8px;
          font-size:11px;
          font-weight:700;
          box-shadow:0 2px 8px rgba(0,0,0,0.15);
          white-space:nowrap;
          position:relative;
          transform:${isSelected ? 'scale(1.1)' : 'scale(1)'};
          transition:transform 0.15s;
        ">
          ${trip.price_per_seat} DA
          <div style="
            position:absolute; bottom:-5px; left:50%;
            transform:translateX(-50%) rotate(45deg);
            width:8px; height:8px;
            background:${isSelected ? '#f97316' : '#fff'};
            border-right:2px solid ${isSelected ? '#f97316' : '#e2e8f0'};
            border-bottom:2px solid ${isSelected ? '#f97316' : '#e2e8f0'};
          "></div>
        </div>
      `;
      el.addEventListener('click', e => { e.stopPropagation(); setSelectedTrip(trip); });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(coords)
        .addTo(map.current!);
      markers.current.push(marker);
    });
  };

  return (
    <div className="bg-white h-screen flex flex-col relative overflow-hidden font-sans text-slate-900">
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f1f1f1; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 3px; }
        @keyframes fade-in-up { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }
      `}</style>

      {/* Header */}
      <header className="bg-white z-50 border-b border-slate-200 flex-shrink-0">
        <div className="w-full px-4 sm:px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-green to-brand-dark flex items-center justify-center text-white shadow-soft transform rotate-3">
                <span className="material-symbols-outlined text-xl">commute</span>
              </div>
              <span className="text-xl font-extrabold text-slate-900 tracking-tight">
                Roh<span className="text-brand-green">Win</span>Bghit
              </span>
            </div>
            <div className="hidden md:flex items-center bg-slate-100 rounded-full px-4 py-1.5 border border-slate-200">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <span>{searchParams.get('from') || 'Départ'}</span>
                <span className="material-symbols-outlined text-slate-400 text-xs">arrow_forward</span>
                <span>{searchParams.get('to') || 'Destination'}</span>
              </div>
              <span className="h-4 w-px bg-slate-300 mx-3" />
              <div className="text-slate-600 text-xs font-medium">
                {searchParams.get('date') || "Aujourd'hui"}, {searchParams.get('seats') || 1} Passager
              </div>
              <button
                className="ml-3 text-brand-green p-1"
                onClick={() => navigate('/trips/search?' + searchParams.toString())}
              >
                <span className="material-symbols-outlined text-lg">edit</span>
              </button>
            </div>
            <div className="flex items-center gap-4">
              <nav className="hidden md:flex items-center gap-6">
                <a
                  className="flex items-center gap-1 text-slate-600 hover:text-brand-green transition-colors font-semibold text-sm cursor-pointer"
                  onClick={() => navigate('/trips/search')}
                >
                  <span className="material-symbols-outlined text-lg">search</span> Rechercher
                </a>
                <a
                  className="flex items-center gap-1 text-slate-600 hover:text-brand-green transition-colors font-semibold text-sm cursor-pointer"
                  onClick={() => navigate('/driver/publish')}
                >
                  <span className="material-symbols-outlined text-lg">add_circle</span> Publier
                </a>
              </nav>
              <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden border border-slate-300 cursor-pointer">
                <img
                  alt="Profile"
                  className="w-full h-full object-cover"
                  src={user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.fullName || 'User'}`}
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden relative z-10">
        {/* Sidebar */}
        <div className="w-full md:w-[420px] lg:w-[480px] flex-shrink-0 bg-white shadow-xl z-20 flex flex-col h-full border-r border-slate-200">
          <div className="p-4 border-b border-slate-100 bg-white sticky top-0 z-30">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {trips?.length || 0} trajets disponibles
              </h2>
              <button className="flex items-center gap-1 text-slate-500 hover:text-brand-green text-sm font-medium border border-slate-200 rounded-lg px-3 py-1.5 transition-colors">
                <span className="material-symbols-outlined text-lg">tune</span> Filtres
              </button>
            </div>
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-bold text-sm bg-white text-brand-green shadow-sm">
                <span className="material-symbols-outlined text-lg">directions_car</span> Covoiturage
              </button>
              <button className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-semibold text-sm text-slate-500">
                <span className="material-symbols-outlined text-lg">directions_bus</span> Bus
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4 bg-slate-50/50">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <div className="w-12 h-12 border-4 border-brand-green/30 border-t-brand-green rounded-full animate-spin mb-4" />
                <p className="text-slate-500 font-medium">Chargement des trajets...</p>
              </div>
            ) : trips && trips.length > 0 ? (
              trips.map((trip: any) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  isSelected={selectedTrip?.id === trip.id}
                  onClick={() =>
                    setSelectedTrip((prev: any) => (prev?.id === trip.id ? null : trip))
                  }
                  onReserver={() => navigate(`/trips/${trip.id}`)}
                  geocodeTrigger={geocodeTrigger}
                />
              ))
            ) : (
              <div className="text-center py-10">
                <h3 className="font-bold text-slate-900">Aucun trajet trouvé</h3>
                <p className="text-sm text-slate-500">Essayez une autre recherche.</p>
              </div>
            )}
          </div>
        </div>

        {/* Map */}
        <div className="flex-1 relative bg-slate-200 h-full w-full">
          <div
            ref={mapContainer}
            className="absolute inset-0 w-full h-full"
            onClick={() => setSelectedTrip(null)}
          />

          {/* Route overlay card */}
          {selectedTrip && routeInfo && (
            <div
              className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-white rounded-2xl shadow-2xl p-4 border border-slate-200 z-10 w-[340px] pointer-events-auto"
              style={{ animation: 'fade-in-up 0.2s ease-out' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Détails du Trajet
                </p>
                <button
                  onClick={() => setSelectedTrip(null)}
                  className="text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full w-6 h-6 flex items-center justify-center transition-colors"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>
              <div className="flex items-center justify-between mb-4">
                <div className="text-center w-[85px]">
                  <p className="text-xl font-black text-slate-900">{routeInfo.departureTime}</p>
                  <div className="flex items-center gap-1.5 mt-1 justify-center">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-green" />
                    <span className="text-xs font-bold text-slate-600 truncate">
                      {selectedTrip.from_city}
                    </span>
                  </div>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center px-1">
                  <span className="material-symbols-outlined text-brand-green text-lg">local_taxi</span>
                  <p className="text-[10px] font-bold text-slate-500 mt-1 whitespace-nowrap">
                    ~{formatDuration(routeInfo.duration)}
                  </p>
                </div>
                <div className="text-center w-[85px]">
                  <p className="text-xl font-black text-brand-green">{routeInfo.arrivalTime}</p>
                  <div className="flex items-center gap-1.5 mt-1 justify-center">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-orange" />
                    <span className="text-xs font-bold text-slate-600 truncate">
                      {selectedTrip.to_city}
                    </span>
                  </div>
                </div>
              </div>
              <div className="bg-slate-50 rounded-xl py-2 flex items-center justify-center gap-3 border border-slate-100 mb-3">
                <span className="font-bold text-brand-orange text-lg">
                  {selectedTrip.price_per_seat} DA
                </span>
                <span className="h-4 w-px bg-slate-300" />
                <span className="text-[10px] uppercase font-bold text-slate-500">
                  ~{(routeInfo.distance / 1000).toFixed(0)} km
                </span>
              </div>
              <button
                onClick={() => navigate(`/trips/${selectedTrip.id}`)}
                className="w-full py-2.5 bg-brand-green hover:bg-green-700 text-white font-bold rounded-xl transition-colors shadow-sm cursor-pointer"
              >
                Réserver ce trajet
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MapSearch;