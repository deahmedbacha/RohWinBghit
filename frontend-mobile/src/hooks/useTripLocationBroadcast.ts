/**
 * useTripLocationBroadcast — while the driver's scheduled trip is
 * in_progress, stream GPS to the backend (same 'driver:location_update'
 * socket event as on-demand rides). The server relays it to the trip's
 * passengers ('trip:driver_location') and to the public share-link page.
 */
import { useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { socketSend, useSocket } from './useSocket';

const INTERVAL_MS = 3_000;

export function useTripLocationBroadcast(active: boolean) {
    useSocket(); // ensure the socket connection is alive
    const timer = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        if (!active) return;

        let cancelled = false;

        (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted' || cancelled) {
                console.warn('[TripBroadcast] Location permission denied');
                return;
            }
            if (timer.current) clearInterval(timer.current);
            timer.current = setInterval(async () => {
                try {
                    const loc = await Location.getCurrentPositionAsync({
                        accuracy: Location.Accuracy.High,
                    });
                    socketSend('driver:location_update', {
                        lat: loc.coords.latitude,
                        lng: loc.coords.longitude,
                        heading: loc.coords.heading ?? 0,
                    });
                } catch {
                    // GPS momentarily unavailable — skip this tick
                }
            }, INTERVAL_MS);
        })();

        return () => {
            cancelled = true;
            if (timer.current) {
                clearInterval(timer.current);
                timer.current = null;
            }
        };
    }, [active]);
}

export default useTripLocationBroadcast;
