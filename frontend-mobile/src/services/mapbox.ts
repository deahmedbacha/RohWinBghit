import { Platform } from 'react-native';

let Mapbox: any = null;

try {
    const MapboxModule = require('@rnmapbox/maps');
    Mapbox = MapboxModule.default || MapboxModule;

    // Initialize token only if the native module loaded successfully
    if (Mapbox?.setAccessToken) {
        // Clean token: remove potential quotes or surrounding whitespace from .env
        const rawToken = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
        const token = rawToken.replace(/["']/g, '').trim();

        if (token && token.startsWith('pk.')) {
            Mapbox.setAccessToken(token);
        } else {
            console.warn('[MapboxService] EXPO_PUBLIC_MAPBOX_TOKEN is invalid or not set in .env');
        }
    }
} catch (e) {
    console.warn('[MapboxService] Native module not detected. Map features will be disabled.');
}

// Type-safe camera ref helper — avoids TypeScript crash when Mapbox is null
export type MapboxCameraRef = {
    setCamera: (config: {
        centerCoordinate?: [number, number];
        zoomLevel?: number;
        animationDuration?: number;
    }) => void;
    fitBounds: (
        northEast: [number, number],
        southWest: [number, number],
        padding?: number | number[],
        animationDuration?: number
    ) => void;
} | null;

export const isMapboxAvailable = (): boolean => {
    return Mapbox !== null && Mapbox?.MapView !== undefined;
};

export const reverseGeocode = async (lng: number, lat: number) => {
    const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
    if (!token) return null;
    try {
        const response = await fetch(
            `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${token}&country=dz&language=fr&types=place,address`
        );
        const data = await response.json();
        return data.features?.[0];
    } catch (e) {
        console.error('[MapboxService] reverseGeocode error:', e);
        return null;
    }
};

export default Mapbox;
