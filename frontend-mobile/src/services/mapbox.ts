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

export default Mapbox;
