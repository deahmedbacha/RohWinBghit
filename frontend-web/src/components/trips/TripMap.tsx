import { MapContainer, TileLayer, Marker, Polyline, useMap, ZoomControl } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useState, useEffect } from 'react';
import { WILAYA_COORDS } from '../../constants/wilayaCoords';
import { cn } from '@/utils/cn';

// Fix for default marker icons in Leaflet with React
// @ts-expect-error: Leaflet prototype manipulation
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom markers for Start and End - Updated to use Teal/Sand colors
const startIcon = L.divIcon({
    html: `<div class="relative">
            <div class="absolute inset-0 w-12 h-12 -translate-x-1/2 -translate-y-1/2 bg-brand-green/20 rounded-full animate-ping"></div>
            <div class="w-8 h-8 -translate-x-1/2 -translate-y-1/2 bg-brand-green border-4 border-white rounded-full shadow-2xl flex items-center justify-center">
                <div class="w-2 h-2 bg-white rounded-full"></div>
            </div>
          </div>`,
    className: 'custom-div-icon',
    iconSize: [32, 32],
    iconAnchor: [0, 0],
});

const endIcon = L.divIcon({
    html: `<div class="w-8 h-8 -translate-x-1/2 -translate-y-1/2 bg-brand-orange border-4 border-white rounded-full shadow-2xl flex items-center justify-center">
            <div class="w-2 h-2 bg-white rounded-full"></div>
          </div>`,
    className: 'custom-div-icon',
    iconSize: [32, 32],
    iconAnchor: [0, 0],
});

interface TripMapProps {
    fromCoords?: [number, number] | null;
    toCoords?: [number, number] | null;
    departureDate?: string;
    departureTime?: string;
    availableSeats?: number;
    pricePerSeat?: number;
    vehicleName?: string;
    currentStep?: number;
    darkMode?: boolean;
    onMetricsChange?: (metrics: { distance: number | null; arrivalTime: string | null; duration: number | null }) => void;
}

// Component to handle map centering, bounds and resizing
const MapBoundsHandler = ({ points }: { points: [number, number][] }) => {
    const map = useMap();

    useEffect(() => {
        if (points.length > 0) {
            const bounds = L.latLngBounds(points);
            if (points.length === 1) {
                map.setView(points[0], 10);
            } else {
                map.fitBounds(bounds, { padding: [50, 50], animate: true });
            }
        }
        // Fix for grey tiles or hidden map sections
        setTimeout(() => {
            map.invalidateSize();
        }, 300);
    }, [points, map]);

    return null;
};

const TripMap: React.FC<TripMapProps> = ({
    fromCoords,
    toCoords,
    departureDate,
    departureTime,
    availableSeats,
    pricePerSeat,
    vehicleName,
    currentStep = 1,
    darkMode = false,
    onMetricsChange
}) => {
    const [routeGeometry, setRouteGeometry] = useState<[number, number][] | null>(null);
    const [distance, setDistance] = useState<number | null>(null);
    const [durationMinutes, setDurationMinutes] = useState<number | null>(null);

    useEffect(() => {
        let isMounted = true;
        if (fromCoords && toCoords) {
            const fetchRoute = async () => {
                try {
                    // OSRM expects lng,lat
                    const url = `https://router.project-osrm.org/route/v1/driving/${fromCoords[1]},${fromCoords[0]};${toCoords[1]},${toCoords[0]}?overview=full&geometries=geojson`;
                    const res = await fetch(url);
                    const data = await res.json();
                    
                    if (data.code === 'Ok' && data.routes && data.routes.length > 0 && isMounted) {
                        const route = data.routes[0];
                        // OSRM returns coordinates in [lng, lat] form, Leaflet needs [lat, lng]
                        const coords = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]);
                        setRouteGeometry(coords);
                        
                        const distKm = Math.round(route.distance / 1000);
                        const durMin = Math.round(route.duration / 60);
                        setDistance(distKm);
                        setDurationMinutes(durMin);
                    }
                } catch (err) {
                    console.error("OSRM Route fetching error", err);
                }
            };
            fetchRoute();
        } else {
            setRouteGeometry(null);
            setDistance(null);
            setDurationMinutes(null);
        }

        return () => { isMounted = false; };
    }, [fromCoords, toCoords]);

    // Estimate arrival time
    const getArrivalTime = () => {
        if (!durationMinutes || !departureTime) return '--:--';
        const [hours, minutes] = departureTime.split(':').map(Number);
        const totalMinutes = hours * 60 + minutes + durationMinutes;
        const arrivalHours = Math.floor(totalMinutes / 60) % 24;
        const arrivalMinutes = Math.round(totalMinutes % 60);
        return `${String(arrivalHours).padStart(2, '0')}:${String(arrivalMinutes).padStart(2, '0')}`;
    };

    const arrivalTime = getArrivalTime();

    const durationMetrics = {
        h: durationMinutes ? Math.floor(durationMinutes / 60) : 0,
        m: durationMinutes ? durationMinutes % 60 : 0
    };

    useEffect(() => {
        if (onMetricsChange) {
            onMetricsChange({
                distance,
                arrivalTime: arrivalTime === '--:--' ? null : arrivalTime,
                duration: durationMetrics.h || null
            });
        }
    }, [distance, arrivalTime]);

    const points: [number, number][] = routeGeometry || [];
    if (points.length === 0) {
        if (fromCoords) points.push(fromCoords);
        if (toCoords) points.push(toCoords);
    }

        
    // Algeria bounds as default view
    const center: [number, number] = [36.7538, 3.0588]; // Algiers

    const tileLayerUrl = darkMode
        ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";

    return (
        <div className="h-full w-full relative font-sans">
            <MapContainer
                center={center}
                zoom={6}
                scrollWheelZoom={false}
                style={{ height: '100%', minHeight: '500px', width: '100%', zIndex: 0, background: darkMode ? '#0a0b0e' : '#f1f5f9' }}
                zoomControl={false}
            >
                <TileLayer
                    url={tileLayerUrl}
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                />

                {fromCoords && (
                    <Marker position={fromCoords} icon={startIcon} />
                )}

                {toCoords && (
                    <Marker position={toCoords} icon={endIcon} />
                )}

                {routeGeometry && (
                    <Polyline
                        positions={routeGeometry}
                        pathOptions={{
                            color: '#10b981', // brand-green
                            weight: 5,
                            lineCap: 'round',
                            opacity: 0.8
                        }}
                    />
                )}
                {!routeGeometry && fromCoords && toCoords && (
                    <Polyline
                        positions={[fromCoords, toCoords]}
                        pathOptions={{
                            color: '#10b981', // brand-green
                            weight: 4,
                            dashArray: '10, 10',
                            lineCap: 'round',
                            opacity: 0.8
                        }}
                    />
                )}

                <MapBoundsHandler points={points} />
                <ZoomControl position="topright" />
            </MapContainer>

            {/* Floating Info Card - Compact Premium Version */}
            {fromCoords && toCoords && distance !== null && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[85%] z-[1000]">
                    <div className={cn(
                        "backdrop-blur-3xl px-6 py-4 rounded-[2rem] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] border flex items-center justify-between gap-4 transition-all duration-500",
                        darkMode ? "bg-slate-950/90 border-white/5" : "bg-white/95 border-slate-100"
                    )}>
                        <div className="flex-1">
                            <p className={cn("text-[7px] font-black uppercase tracking-[0.1em] mb-1", darkMode ? "text-slate-500" : "text-slate-400")}>DISTANCE TOTALE</p>
                            <div className="flex items-baseline gap-1">
                                <span className={cn("text-xl font-black tracking-tighter", darkMode ? "text-white" : "text-slate-900")}>{distance}</span>
                                <span className={cn("text-sm font-black", darkMode ? "text-white" : "text-slate-900")}>km</span>
                            </div>
                            <p className="text-[8px] font-bold text-slate-500/40 mt-1 opacity-50 px-0.5">ESTIMÉE OSRM</p>
                        </div>

                        <div className="w-px h-10 self-center bg-slate-200/10"></div>

                        <div className="flex-1 text-center">
                            <p className={cn("text-[7px] font-black uppercase tracking-[0.1em] mb-1.5", darkMode ? "text-slate-500" : "text-slate-400")}>ARRIVÉE PRÉVUE</p>
                            <div className="flex flex-col items-center">
                                <p className={cn("text-lg font-black tracking-tighter", darkMode ? "text-white" : "text-slate-900")}>{arrivalTime}</p>
                                <p className="text-base font-bold text-slate-500/40 mt-0.5">-</p>
                            </div>
                        </div>

                        <div className="w-px h-10 self-center bg-slate-200/10"></div>

                        <div className="flex-1 text-right">
                            <p className={cn("text-[7px] font-black uppercase tracking-[0.15em] mb-1", darkMode ? "text-slate-500" : "text-slate-400")}>DURÉE APPROX.</p>
                            <div className="flex flex-col items-end">
                                <p className="text-xl font-black leading-none tracking-tighter text-brand-orange">{durationMetrics.h}h</p>
                                <p className="text-lg font-black text-brand-orange mt-0.5">{durationMetrics.m}m</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Live Indicator */}
            <div className="absolute top-8 left-8 z-[400]">
                <div className={`${darkMode ? 'bg-slate-900/80 border-slate-700 text-white' : 'bg-white/90 border-slate-200 text-slate-800'} backdrop-blur-md border px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg flex items-center gap-3`}>
                    <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_#22c55e]"></span>
                    GPS TEMPS RÉEL
                </div>
            </div>

            {/* Sidebar / Floating Controls */}
            <div className="absolute right-8 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-[400]">
                <button className={`${darkMode ? 'bg-slate-900/80 text-white border-slate-700' : 'bg-white/90 text-slate-600 border-slate-200'} backdrop-blur-xl p-3.5 rounded-xl hover:text-brand-green transition-all shadow-md border group active:scale-90`}>
                    <span className="material-symbols-outlined text-xl group-hover:scale-110 transition-transform">my_location</span>
                </button>
                <div className={`flex flex-col ${darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-white/90 border-slate-200'} backdrop-blur-xl rounded-xl shadow-md border overflow-hidden`}>
                    <button
                        className={`p-3.5 ${darkMode ? 'text-white hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-50'} hover:text-brand-green transition-all border-b ${darkMode ? 'border-slate-700' : 'border-slate-100'} group`}
                    >
                        <span className="material-symbols-outlined text-xl group-hover:scale-110 transition-transform">add</span>
                    </button>
                    <button className={`p-3.5 ${darkMode ? 'text-white hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-50'} hover:text-brand-green transition-all group`}>
                        <span className="material-symbols-outlined text-xl group-hover:scale-110 transition-transform">remove</span>
                    </button>
                </div>
                <button className={`${darkMode ? 'bg-slate-900/80 text-white border-slate-700' : 'bg-white/90 text-slate-600 border-slate-200'} backdrop-blur-xl p-3.5 rounded-xl hover:text-brand-green transition-all shadow-md border group active:scale-90`}>
                    <span className="material-symbols-outlined text-xl group-hover:scale-110 transition-transform">layers</span>
                </button>
            </div>

        </div>
    );
};

export default TripMap;
