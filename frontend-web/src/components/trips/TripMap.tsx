import { MapContainer, TileLayer, Marker, Polyline, useMap, ZoomControl } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { WILAYA_COORDS } from '../../constants/wilayaCoords';

// Fix for default marker icons in Leaflet with React
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom markers for Start and End - Updated to use Teal/Sand colors
const startIcon = L.divIcon({
    html: `<div class="relative">
            <div class="absolute inset-0 w-8 h-8 -translate-x-1/2 -translate-y-1/2 bg-brand-green/20 rounded-full animate-ping"></div>
            <div class="w-6 h-6 -translate-x-1/2 -translate-y-1/2 bg-brand-green border-4 border-white rounded-full shadow-lg flex items-center justify-center">
                <div class="w-1.5 h-1.5 bg-white rounded-full"></div>
            </div>
          </div>`,
    className: 'custom-div-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
});

const endIcon = L.divIcon({
    html: `<div class="w-6 h-6 -translate-x-1/2 -translate-y-1/2 bg-brand-orange border-4 border-white rounded-full shadow-lg flex items-center justify-center">
            <div class="w-1.5 h-1.5 bg-white rounded-full"></div>
          </div>`,
    className: 'custom-div-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
});

interface TripMapProps {
    fromWilayaId?: number;
    toWilayaId?: number;
    departureTime?: string;
    darkMode?: boolean;
}

// Haversine formula to calculate distance between two points
const calculateDistance = (coords1: [number, number], coords2: [number, number]) => {
    const R = 6371; // Earth's radius in km
    const dLat = (coords2[0] - coords1[0]) * Math.PI / 180;
    const dLon = (coords2[1] - coords1[1]) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(coords1[0] * Math.PI / 180) * Math.cos(coords2[0] * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    return Math.round(distance * 1.25); // Factor for road distance approximation
};

// Component to handle map centering and bounds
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
    }, [points, map]);

    return null;
};

const TripMap: React.FC<TripMapProps> = ({ fromWilayaId, toWilayaId, departureTime, darkMode = false }) => {
    const fromCoords = fromWilayaId ? WILAYA_COORDS[fromWilayaId] : null;
    const toCoords = toWilayaId ? WILAYA_COORDS[toWilayaId] : null;

    const distance = fromCoords && toCoords ? calculateDistance(fromCoords, toCoords) : null;

    // Estimate arrival time (Avg speed 80km/h)
    const getArrivalTime = () => {
        if (!distance || !departureTime) return '--:--';
        const [hours, minutes] = departureTime.split(':').map(Number);
        const totalMinutes = hours * 60 + minutes + (distance / 80) * 60;
        const arrivalHours = Math.floor(totalMinutes / 60) % 24;
        const arrivalMinutes = Math.round(totalMinutes % 60);
        return `${String(arrivalHours).padStart(2, '0')}:${String(arrivalMinutes).padStart(2, '0')}`;
    };

    const arrivalTime = getArrivalTime();

    const points: [number, number][] = [];
    if (fromCoords) points.push(fromCoords);
    if (toCoords) points.push(toCoords);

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
                style={{ height: '100%', width: '100%', zIndex: 0, background: darkMode ? '#0a0b0e' : '#f8fafc' }}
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

                {fromCoords && toCoords && (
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

            {/* Floating Info Card */}
            {fromCoords && toCoords && (
                <div className="absolute bottom-8 left-8 right-8 z-[400]">
                    <div className={`${darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-white/90 border-slate-200'} backdrop-blur-xl p-6 rounded-[2rem] shadow-xl border`}>
                        <div className="flex items-center gap-6">
                            <div className="flex-1">
                                <p className={`text-[9px] uppercase font-bold tracking-[0.2em] ${darkMode ? 'text-slate-400' : 'text-slate-500'} mb-1`}>Distance totale</p>
                                <p className={`text-xl font-extrabold tracking-wide ${darkMode ? 'text-white' : 'text-slate-900'}`}>{distance} km <span className="text-slate-400 font-bold text-xs ml-1">Est-Ouest</span></p>
                            </div>
                            <div className={`w-px h-10 ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`}></div>
                            <div className="flex-1 text-center">
                                <p className={`text-[9px] uppercase font-bold tracking-[0.2em] ${darkMode ? 'text-slate-400' : 'text-slate-500'} mb-1`}>Arrivée prévue</p>
                                <p className={`text-xl font-extrabold tracking-wide ${darkMode ? 'text-white' : 'text-slate-900'}`}>{arrivalTime}</p>
                            </div>
                            <div className={`w-px h-10 ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`}></div>
                            <div className="flex-1 text-right">
                                <p className={`text-[9px] uppercase font-bold tracking-[0.2em] ${darkMode ? 'text-slate-400' : 'text-slate-500'} mb-1`}>Durée approx.</p>
                                <p className={`text-xl font-extrabold tracking-wide ${darkMode ? 'text-brand-green' : 'text-brand-orange'}`}>{distance ? Math.floor(distance / 80) : 0}h {distance ? Math.round(((distance / 80) % 1) * 60) : 0}m</p>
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
