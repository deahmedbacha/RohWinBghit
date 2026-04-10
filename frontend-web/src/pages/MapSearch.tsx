import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { tripsApi } from '../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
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
      if (trip.duration) {
        setArrivalTime(format(new Date(dep.getTime() + trip.duration * 60_000), 'HH:mm'));
        return;
      }
      const cacheKey = `${trip.from_city}-${trip.to_city}`;
      if (routeCache[cacheKey]) {
        setArrivalTime(format(new Date(dep.getTime() + routeCache[cacheKey].duration * 1000), 'HH:mm'));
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

  const depTime = new Date(trip.departure_time);
  const depTimeValid = depTime instanceof Date && !isNaN(depTime.getTime());
  const availableSeats = trip.available_seats ?? 0;
  const isFull = availableSeats === 0;

  return (
    <div
      onClick={onClick}
      className={`relative bg-white dark:bg-slate-900 rounded-2xl border ${
        isSelected
          ? 'border-brand-green ring-2 ring-brand-green/20 shadow-lg dark:shadow-brand-green/10 z-10'
          : 'border-gray-100 dark:border-slate-800 hover:border-brand-green/40 dark:hover:border-brand-green/30 hover:shadow-md'
      } overflow-hidden transition-all duration-300 cursor-pointer group`}
    >
      {/* Accent top line */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${isFull ? 'bg-gray-200 dark:bg-slate-700' : 'bg-gradient-to-r from-brand-green via-emerald-400 to-teal-400'}`} />

      <div className="p-4">
        {/* Top details: Driver & Price */}
        <div className="flex justify-between items-start mb-3">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <img src={trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver_name || 'Driver'}&background=22c55e&color=fff&size=40`}
                   className="w-10 h-10 rounded-full object-cover border border-gray-100 dark:border-slate-700" alt={trip.driver_name || 'Driver'} />
              <div className="absolute -bottom-0.5 -right-0.5 bg-brand-green text-white p-[2px] rounded-full border-2 border-white dark:border-slate-900">
                <span className="material-symbols-outlined text-[8px] font-bold block">check</span>
              </div>
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white leading-tight">{trip.driver_name || 'Conducteur'}</p>
              <div className="flex items-center gap-0.5 mt-0.5">
                <span className="material-symbols-outlined text-amber-400 text-xs fill-1">star</span>
                <span className="text-xs font-semibold text-gray-500 dark:text-slate-400">{trip.driver_rating || 'Nouveau'}</span>
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-black text-brand-green tracking-tight">{trip.price_per_seat} <span className="text-xs text-gray-500 dark:text-slate-400 font-bold">DA</span></p>
            <p className={`text-[10px] font-bold mt-0.5 uppercase ${isFull ? 'text-red-500' : 'text-gray-500 dark:text-slate-400'}`}>
              {isFull ? 'Complet' : `${availableSeats} place${availableSeats > 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        {/* Route Times */}
        <div className="bg-gray-50 dark:bg-slate-800/50 rounded-xl p-3 flex items-center gap-3 mt-3">
          <div className="flex flex-col items-center gap-0.5">
            <p className="text-sm font-black text-gray-900 dark:text-white">{depTimeValid ? format(depTime, 'HH:mm') : '--:--'}</p>
            <div className="w-0.5 h-4 bg-gray-200 dark:bg-slate-700 rounded-full" />
            <p className="text-sm font-black text-gray-400 dark:text-slate-500">{arrivalTime || '--:--'}</p>
          </div>
          <div className="flex-1 min-w-0 flex flex-col justify-between h-full gap-2 py-0.5">
            <div>
              <p className="text-xs font-bold text-gray-800 dark:text-slate-200 truncate">{trip.from_city}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-600 dark:text-slate-400 truncate">{trip.to_city}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── MapSearch ──────────────────────────────────────────────────────────────────
const MapSearch = () => {
  const navigate = useNavigate();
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

    // Use dark mode mapping style if the document has 'dark' class
    const isDark = document.documentElement.classList.contains('dark');
    const styleUrl = isDark 
      ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
      : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

    const m = new maplibregl.Map({
      container: mapContainer.current,
      style: styleUrl,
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

  const drawRoute = async (trip: any) => {
    const m = map.current;
    if (!m) return;

    if (!mapLoaded.current) {
      await new Promise<void>(resolve => { m.once('load', () => resolve()); });
      mapLoaded.current = true;
    }

    const from = getCoords(trip.from_city);
    const to = getCoords(trip.to_city);
    if (!from || !to) return;

    const { distanceM, durationSec } = haversineRoute(from, to);
    const dep = new Date(trip.departure_time);
    const arr = new Date(dep.getTime() + durationSec * 1000);

    routeCache[`${trip.from_city}-${trip.to_city}`] = {
      duration: durationSec,
      distance: distanceM,
    };

    renderLineOnMap([from, to], true);

    setRouteInfo({
      distance: distanceM,
      duration: durationSec,
      departureTime: format(dep, 'HH:mm'),
      arrivalTime: format(arr, 'HH:mm'),
    });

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

    const isDark = document.documentElement.classList.contains('dark');
    const brandGreen = '#16a34a';

    allTrips.forEach((trip: any) => {
      const coords = getCoords(trip.from_city);
      if (!coords) return;

      const isSelected = active?.id === trip.id;
      if (active && !isSelected) return; 

      const el = document.createElement('div');
      el.style.cssText = 'cursor:pointer; z-index: 10;';
      
      const bgColor = isSelected ? brandGreen : (isDark ? '#1e293b' : '#ffffff');
      const fgColor = isSelected ? '#ffffff' : (isDark ? '#f8fafc' : '#0f172a');
      const borderColor = isSelected ? brandGreen : (isDark ? '#334155' : '#e2e8f0');
      
      const wrapper = document.createElement('div');
      wrapper.style.cssText = [
        `background:${bgColor}`,
        `color:${fgColor}`,
        `border:1px solid ${borderColor}`,
        'border-radius:12px',
        'padding:6px 10px',
        'font-size:12px',
        'font-weight:800',
        "font-family:'Inter',sans-serif",
        'box-shadow:0 4px 12px rgba(0,0,0,0.25)',
        'white-space:nowrap',
        'position:relative',
        `transform:${isSelected ? 'scale(1.1)' : 'scale(1)'}`,
        'transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1)',
      ].join(';');

      // Safe — uses textContent, no HTML injection possible
      wrapper.textContent = `${Number(trip.price_per_seat)} DA`;

      const caret = document.createElement('div');
      caret.style.cssText = [
        'position:absolute',
        'bottom:-4px',
        'left:50%',
        'transform:translateX(-50%) rotate(45deg)',
        'width:8px',
        'height:8px',
        `background:${bgColor}`,
        `border-right:1px solid ${borderColor}`,
        `border-bottom:1px solid ${borderColor}`,
        'z-index:-1',
      ].join(';');

      wrapper.appendChild(caret);
      el.appendChild(wrapper);
      el.addEventListener('click', e => { e.stopPropagation(); setSelectedTrip(trip); });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(coords)
        .addTo(map.current!);
      markers.current.push(marker);
    });
  };

  return (
    <div className="bg-gray-50 dark:bg-slate-950 h-screen flex flex-col relative overflow-hidden font-sans transition-colors duration-200">
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 3px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; }
        @keyframes fade-in-up { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }
      `}</style>

      {/* Header */}
      <header className="bg-white dark:bg-slate-900 z-50 border-b border-gray-200 dark:border-slate-800 flex-shrink-0 transition-colors duration-200">
        <div className="w-full px-4 sm:px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
              <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white shadow-soft">
                <span className="material-symbols-outlined text-lg">commute</span>
              </div>
              <span className="text-lg font-extrabold text-gray-900 dark:text-white tracking-tight hidden sm:block">
                Roh<span className="text-brand-green">Win</span>Bghit
              </span>
            </div>
            
            {/* Search Pill */}
            <div className="hidden md:flex items-center bg-gray-50 dark:bg-slate-800 rounded-full pl-4 pr-1.5 py-1.5 border border-gray-200 dark:border-slate-700 shadow-sm transition-colors duration-200 flex-1 max-w-xl mx-8">
              <div className="flex items-center gap-2 text-gray-900 dark:text-white font-bold text-sm min-w-0">
                <span className="truncate">{searchParams.get('from') || 'Départ'}</span>
                <span className="material-symbols-outlined text-gray-400 dark:text-slate-500 text-sm shrink-0">arrow_forward</span>
                <span className="truncate">{searchParams.get('to') || 'Destination'}</span>
              </div>
              <span className="h-4 w-px bg-gray-300 dark:bg-slate-600 mx-3 shrink-0" />
              <div className="text-gray-500 dark:text-slate-400 text-xs font-semibold flex-1 truncate">
                {searchParams.get('date') ? format(new Date(searchParams.get('date') as string), 'd MMM', { locale: fr }) : "Aujourd'hui"}, {searchParams.get('seats') || 1} passager
              </div>
              <button
                className="ml-2 bg-white dark:bg-slate-700 w-8 h-8 rounded-full shadow-sm flex items-center justify-center text-gray-400 dark:text-slate-300 hover:text-brand-green dark:hover:text-brand-green transition-colors border border-gray-100 dark:border-slate-600 shrink-0"
                onClick={() => navigate('/passenger/search?' + searchParams.toString())}
              >
                <span className="material-symbols-outlined text-sm font-bold">edit</span>
              </button>
            </div>

            <div className="flex items-center gap-4">
              <nav className="hidden md:flex items-center gap-6">
                <a
                  className="flex items-center gap-1.5 text-gray-600 dark:text-slate-400 hover:text-brand-green dark:hover:text-brand-green transition-colors font-bold text-sm cursor-pointer"
                  onClick={() => navigate('/passenger/search')}
                >
                  <span className="material-symbols-outlined text-lg">search</span> Rechercher
                </a>
                <a
                  className="flex items-center gap-1.5 text-gray-600 dark:text-slate-400 hover:text-brand-green dark:hover:text-brand-green transition-colors font-bold text-sm cursor-pointer"
                  onClick={() => navigate('/driver/publish')}
                >
                  <span className="material-symbols-outlined text-lg">add_circle</span> Publier
                </a>
              </nav>
              {/* Profile icon REMOVED completely as requested - pure search interface */}
              <button 
                  onClick={() => navigate('/passenger/search')}
                  className="bg-brand-green text-white w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shadow-md hover:scale-105 transition-transform md:hidden"
              >
                <span className="material-symbols-outlined text-sm">search</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden relative z-10 w-full h-full max-w-[100vw]">
        {/* Sidebar */}
        <div className="w-full md:w-[460px] flex-shrink-0 bg-white dark:bg-slate-900 shadow-2xl dark:shadow-none z-20 flex flex-col h-full border-r border-gray-200 dark:border-slate-800 transition-colors duration-200">
          <div className="p-5 border-b border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-30 transition-colors duration-200">
            <div className="flex items-center justify-between mb-0">
              <h2 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-brand-green">map</span>
                {isLoading ? 'Recherche...' : `${trips?.length || 0} trajets disponibles`}
              </h2>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4 bg-gray-50 dark:bg-slate-950 transition-colors duration-200">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <div className="w-12 h-12 border-4 border-gray-200 dark:border-slate-800 border-t-brand-green rounded-full animate-spin mb-4" />
                <p className="text-gray-500 dark:text-slate-400 font-medium text-sm">Chargement de la carte...</p>
              </div>
            ) : trips && trips.length > 0 ? (
              <div className="space-y-4 pb-20">
                {trips.map((trip: any) => (
                  <TripCard
                    key={trip.id}
                    trip={trip}
                    isSelected={selectedTrip?.id === trip.id}
                    onClick={() => setSelectedTrip((prev: any) => (prev?.id === trip.id ? null : trip))}
                    onReserver={() => navigate(`/passenger/trips/${trip.id}`)}
                    geocodeTrigger={geocodeTrigger}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <div className="w-16 h-16 bg-gray-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-3xl text-gray-400 dark:text-slate-500">search_off</span>
                </div>
                <h3 className="font-bold text-gray-900 dark:text-white text-lg">Aucun trajet trouvé</h3>
                <p className="text-sm text-gray-500 dark:text-slate-400 mt-1 px-4">Modifiez vos critères de recherche pour voir plus de résultats.</p>
                <button 
                  onClick={() => navigate('/passenger/search')}
                  className="mt-6 text-brand-green font-bold text-sm bg-brand-green/10 px-5 py-2.5 rounded-full hover:bg-brand-green/20 transition-colors"
                >
                  Modifier la recherche
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Map */}
        <div className="flex-1 relative bg-gray-200 dark:bg-slate-800 h-full w-full">
          <div ref={mapContainer} className="absolute inset-0 w-full h-full [&_.maplibregl-canvas]:outline-none" onClick={() => setSelectedTrip(null)} />

          {/* Route overlay card */}
          {selectedTrip && routeInfo && (
            <div
              className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl dark:shadow-none p-5 border border-gray-200 dark:border-slate-700 z-10 w-[340px] pointer-events-auto transition-colors duration-200"
              style={{ animation: 'fade-in-up 0.2s ease-out' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <p className="text-[10px] font-black text-gray-400 dark:text-slate-500 uppercase tracking-widest bg-gray-100 dark:bg-slate-800 px-2 py-1 rounded">
                  Itinéraire sélectionné
                </p>
                <button
                  onClick={() => setSelectedTrip(null)}
                  className="text-gray-400 dark:text-slate-500 hover:text-gray-900 dark:hover:text-white bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-full w-7 h-7 flex items-center justify-center transition-colors"
                >
                  <span className="material-symbols-outlined text-sm font-bold">close</span>
                </button>
              </div>
              
              <div className="flex items-center justify-between mb-5">
                <div className="text-center w-[85px]">
                  <p className="text-2xl font-black text-gray-900 dark:text-white">{routeInfo.departureTime}</p>
                  <div className="flex items-center gap-1 mt-1 justify-center">
                    <span className="w-2.5 h-2.5 rounded-full border border-brand-green bg-brand-green/20" />
                    <span className="text-xs font-bold text-gray-600 dark:text-slate-300 truncate max-w-[60px]">
                      {selectedTrip.from_city}
                    </span>
                  </div>
                </div>
                
                <div className="flex-1 flex flex-col items-center justify-center px-1">
                  <span className="material-symbols-outlined text-brand-green text-xl mb-1">directions_car</span>
                  <div className="w-full h-px bg-gradient-to-r from-transparent via-gray-300 dark:via-slate-600 to-transparent relative">
                     <span className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-slate-900 px-1 text-[10px] font-bold text-gray-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDuration(routeInfo.duration)}
                     </span>
                  </div>
                </div>
                
                <div className="text-center w-[85px]">
                  <p className="text-2xl font-black text-gray-400 dark:text-slate-500">{routeInfo.arrivalTime}</p>
                  <div className="flex items-center gap-1 mt-1 justify-center">
                    <span className="w-2.5 h-2.5 rounded-full border border-gray-400 dark:border-slate-500 bg-gray-200 dark:bg-slate-700" />
                    <span className="text-xs font-bold text-gray-600 dark:text-slate-300 truncate max-w-[60px]">
                      {selectedTrip.to_city}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="flex gap-2">
                  <div className="flex-1 bg-gray-50 dark:bg-slate-800/80 rounded-xl p-3 flex flex-col items-center justify-center border border-gray-100 dark:border-slate-700/50">
                    <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-slate-500 mb-0.5">Prix</span>
                    <span className="font-black text-gray-900 dark:text-white text-sm">{selectedTrip.price_per_seat} DA</span>
                  </div>
                  <div className="flex-1 bg-gray-50 dark:bg-slate-800/80 rounded-xl p-3 flex flex-col items-center justify-center border border-gray-100 dark:border-slate-700/50">
                    <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-slate-500 mb-0.5">Distance</span>
                    <span className="font-black text-gray-900 dark:text-white text-sm">{(routeInfo.distance / 1000).toFixed(0)} km</span>
                  </div>
              </div>
              
              <button
                onClick={() => navigate(`/passenger/trips/${selectedTrip.id}`)}
                className="w-full mt-4 py-3 bg-brand-green hover:bg-brand-dark text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-brand-green/20 hover:shadow-brand-green/30 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                Réservation <span className="material-symbols-outlined text-sm font-bold">arrow_forward</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MapSearch;