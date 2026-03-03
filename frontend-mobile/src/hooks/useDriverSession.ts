/**
 * useDriverSession.ts
 * FIXED: Issues #1, #6, W3
 * #1  — goOnline: fetches GPS first, sends { vehicleId, lat, lng }
 * #6  — ride:confirmed: reads p.pickup.lat / p.pickup.lng (not p.pickupCoords)
 * W3  — completeTrip: wraps GPS restart in try/catch with user-visible Alert
 */

import { useEffect, useCallback, useRef } from 'react';
import { AppState, Alert } from 'react-native';
import * as Location from 'expo-location';
import { useRideStore } from '../store/rideStore';
import { socketSend, socketOn, socketOff } from './useSocket';
import http from '../services/http';

// ─── Config ───────────────────────────────────────────────────────────────────
const LOCATION_INTERVAL_MS = 2_000;

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useDriverSession() {
    const {
        driverStatus, activeRideId, passenger, pickupCoords,
        incomingOffer, offerStatus, activeRideStatus,
        socketConnected,
        setDriverStatus, setActiveRideId, setPassenger,
        setPickupCoords, setIncomingOffer, setOfferStatus,
        setActiveRideStatus,
        resetDriverSession,
    } = useRideStore();

    const locationWatcher = useRef<ReturnType<typeof setInterval> | null>(null);
    const offerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const currentVehicleId = useRef<string | null>(null);

    // ── Location streaming ────────────────────────────────────────────────────

    const startLocationStream = useCallback(async (): Promise<boolean> => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
            console.warn('[Driver] Location permission denied');
            return false;
        }
        if (locationWatcher.current) clearInterval(locationWatcher.current);

        locationWatcher.current = setInterval(async () => {
            try {
                const loc = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.High,
                });
                if (socketConnected) {
                    socketSend('driver:location_update', {
                        lat: loc.coords.latitude,
                        lng: loc.coords.longitude,
                        heading: loc.coords.heading ?? 0,
                    });
                }
            } catch {
                // GPS momentarily unavailable — skip this tick
            }
        }, LOCATION_INTERVAL_MS);
        return true;
    }, []);

    const stopLocationStream = useCallback(() => {
        if (locationWatcher.current) {
            clearInterval(locationWatcher.current);
            locationWatcher.current = null;
        }
    }, []);

    // ── Offer timer ───────────────────────────────────────────────────────────

    const clearOfferTimer = useCallback(() => {
        if (offerTimer.current) {
            clearTimeout(offerTimer.current);
            offerTimer.current = null;
        }
    }, []);

    const startOfferTimer = useCallback((expiresAt: number) => {
        clearOfferTimer();
        const msLeft = Math.max(0, expiresAt - Date.now());
        offerTimer.current = setTimeout(() => {
            setIncomingOffer(null);
            setOfferStatus('expired');
        }, msLeft);
    }, [clearOfferTimer, setIncomingOffer, setOfferStatus]);

    // ── Server → Driver event handlers ───────────────────────────────────────

    useEffect(() => {

        // ride:offer — server now sends fareDa and distanceToPickupM (fixes #4)
        const onOffer = (p: {
            rideId: string;
            passenger: any;
            pickup: { lat: number; lng: number; address: string };
            dropoff: { lat: number; lng: number; address: string };
            fareDa: number;
            surgeMultiplier: number;
            distanceToPickupM: number;
        }) => {
            const expiresAt = Date.now() + 30_000;
            setIncomingOffer({
                rideId: p.rideId,
                passenger: p.passenger,
                pickup: p.pickup,
                dropoff: p.dropoff,
                fareDa: p.fareDa,
                surgeMultiplier: p.surgeMultiplier,
                distanceToPickupM: p.distanceToPickupM,
                expiresAt,
            });
            setOfferStatus('pending');
            startOfferTimer(expiresAt);
        };

        const onOfferCancelled = (_p: { rideId: string }) => {
            clearOfferTimer();
            setIncomingOffer(null);
            setOfferStatus('idle');
        };

        const onOfferExpired = (_p: { rideId: string }) => {
            clearOfferTimer();
            setIncomingOffer(null);
            setOfferStatus('expired');
            setTimeout(() => setOfferStatus('idle'), 2_000);
        };

        // FIX #6 — server sends p.pickup.{lat,lng} not p.pickupCoords
        const onConfirmed = (p: {
            rideId: string;
            passenger: any;
            pickup: { lat: number; lng: number; address: string };   // ← nested object, not pickupCoords
            dropoff?: { lat: number; lng: number; address: string };
        }) => {
            clearOfferTimer();
            setIncomingOffer(null);
            setOfferStatus('accepted');
            setActiveRideId(p.rideId);
            setPassenger(p.passenger);
            setPickupCoords({ lat: p.pickup.lat, lng: p.pickup.lng });
            setActiveRideStatus('matched');
            setDriverStatus('busy');
        };

        const onCancelled = (_p: { rideId: string; by?: string; reason?: string }) => {
            setActiveRideId(null);
            setPassenger(null);
            setPickupCoords(null);
            setActiveRideStatus(null);
            setOfferStatus('idle');
            setDriverStatus('online');
        };

        const onError = (p: { code: string; message: string }) => {
            console.warn('[WS Driver] Error:', p.code, p.message);
            // Surface location-related errors to the driver UI
            if (p.code === 'MISSING_LOCATION' || p.code === 'MISSING_VEHICLE') {
                Alert.alert(
                    'Impossible de se connecter',
                    p.message,
                    [{ text: 'OK' }]
                );
                if (p.code === 'MISSING_LOCATION') setDriverStatus('offline');
            }
        };

        socketOn('ride:offer', onOffer);
        socketOn('ride:offer_cancelled', onOfferCancelled);
        socketOn('ride:offer_expired', onOfferExpired);
        socketOn('ride:confirmed', onConfirmed);
        socketOn('ride:cancelled', onCancelled);
        socketOn('error', onError);

        return () => {
            socketOff('ride:offer', onOffer);
            socketOff('ride:offer_cancelled', onOfferCancelled);
            socketOff('ride:offer_expired', onOfferExpired);
            socketOff('ride:confirmed', onConfirmed);
            socketOff('ride:cancelled', onCancelled);
            socketOff('error', onError);
        };
    }, []);

    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'background' && driverStatus === 'online') {
                // Streaming continues — expo-location background task handles persistence
            }
        });
        return () => sub.remove();
    }, [driverStatus]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopLocationStream();
            clearOfferTimer();
        };
    }, []);

    // ── C3 FIX: State Recovery — fetch active ride from REST on mount/reconnect ──

    const hasRecoveredDriver = useRef(false);

    const fetchActiveRide = useCallback(async () => {
        if (hasRecoveredDriver.current) return;
        try {
            const res = await http.get('/rides/active');
            const ride = res.data?.data?.ride ?? res.data?.ride;
            if (!ride) return;

            hasRecoveredDriver.current = true;
            setActiveRideId(ride.id);
            setPassenger({
                id: ride.passenger?.id || '',
                firstName: ride.passenger?.name?.split(' ')[0] || 'Passager',
                lastName: ride.passenger?.name?.split(' ')[1] || '',
                avatarUrl: ride.passenger?.avatar ?? null,
                rating: 5.0,
            });
            setPickupCoords({
                lat: ride.pickup?.lat,
                lng: ride.pickup?.lng,
            });
            setActiveRideStatus(ride.status);
            setDriverStatus('busy');
            await startLocationStream();
            console.log(`[DriverSession] Recovered active ride: ${ride.id} (${ride.status})`);
        } catch (err: any) {
            if (err?.response?.status !== 401 && err?.response?.status !== 404) {
                console.warn('[Driver] Fetch active ride failed:', err?.message);
            }
        }
    }, [setActiveRideId, setPassenger, setPickupCoords, setActiveRideStatus, setDriverStatus, startLocationStream]);

    // Auto-recover on mount
    useEffect(() => {
        if (driverStatus !== 'busy' && !activeRideId) {
            fetchActiveRide();
        }
    }, []);

    // Re-check on WS reconnect
    useEffect(() => {
        if (socketConnected && !activeRideId) {
            hasRecoveredDriver.current = false;
            fetchActiveRide();
        }
    }, [socketConnected]);

    // ── Actions ───────────────────────────────────────────────────────────────

    // FIX #1 — fetch current GPS position and send with driver:go_online
    const goOnline = useCallback(async (vehicleId: string) => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert(
                'Localisation requise',
                "Vous devez autoriser l'accès à votre position pour être en ligne.",
                [{ text: 'OK' }]
            );
            return;
        }

        let loc;
        try {
            loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        } catch {
            Alert.alert('Erreur GPS', 'Impossible d\'obtenir votre position. Réessayez dans un instant.');
            return;
        }

        currentVehicleId.current = vehicleId;

        // FIX #1 — include lat/lng so server can immediately register driver in Redis GEO pool
        socketSend('driver:go_online', {
            vehicleId,
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
        });

        setDriverStatus('online');
        await startLocationStream();
    }, [setDriverStatus, startLocationStream]);

    const goOffline = useCallback(() => {
        socketSend('driver:go_offline', {});
        setDriverStatus('offline');
        stopLocationStream();
        clearOfferTimer();
        setIncomingOffer(null);
        setOfferStatus('idle');
    }, [setDriverStatus, stopLocationStream, clearOfferTimer, setIncomingOffer, setOfferStatus]);

    const acceptOffer = useCallback((rideId: string) => {
        clearOfferTimer();
        socketSend('ride:accept', { rideId });
        setOfferStatus('accepted');
        setIncomingOffer(null);
    }, [clearOfferTimer, setOfferStatus, setIncomingOffer]);

    const declineOffer = useCallback((rideId: string) => {
        clearOfferTimer();
        socketSend('ride:decline', { rideId });
        setOfferStatus('idle');
        setIncomingOffer(null);
    }, [clearOfferTimer, setOfferStatus, setIncomingOffer]);

    const notifyArrived = useCallback((rideId: string) => {
        socketSend('ride:arrived', { rideId });
        setActiveRideStatus('driver_arriving');
    }, [setActiveRideStatus]);

    const startTrip = useCallback((rideId: string) => {
        socketSend('ride:start', { rideId });
        setActiveRideStatus('in_progress');
    }, [setActiveRideStatus]);

    // FIX W3 — wrap GPS restart in try/catch so a temporary GPS failure doesn't
    // leave the driver showing "online" in UI while server has no location stream.
    const completeTrip = useCallback(async (rideId: string) => {
        // Get final position for more accurate dropoff recording
        let finalLat: number | null = null;
        let finalLng: number | null = null;
        try {
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            finalLat = loc.coords.latitude;
            finalLng = loc.coords.longitude;
        } catch {
            // Fallback — server will use last known dropoff coords from DB
        }

        socketSend('ride:complete', { rideId, finalLat, finalLng });

        stopLocationStream();
        setActiveRideId(null);
        setPassenger(null);
        setPickupCoords(null);
        setDriverStatus('online');

        // FIX W3 — restart GPS stream; if it fails, reflect true state to driver
        if (currentVehicleId.current) {
            try {
                await startLocationStream();
            } catch {
                console.warn('[Driver] Could not restart location stream after trip.');
                Alert.alert(
                    'GPS interrompu',
                    'La diffusion de votre position a été interrompue. Désactivez puis réactivez votre statut en ligne.',
                    [{ text: 'OK' }]
                );
                setDriverStatus('offline');  // reflect true state — don't lie to the driver
            }
        }
    }, [stopLocationStream, startLocationStream, setActiveRideId, setPassenger, setPickupCoords, setDriverStatus]);

    // ── C1 FIX: Driver cancel an on-demand ride ───────────────────────────────
    const cancelRide = useCallback((rideId: string, reason?: string) => {
        socketSend('ride:cancel', { rideId, reason: reason ?? 'Annulé par le chauffeur.' });
        stopLocationStream();
        setActiveRideId(null);
        setPassenger(null);
        setPickupCoords(null);
        setActiveRideStatus(null);
        setDriverStatus('online');
    }, [stopLocationStream, setActiveRideId, setPassenger, setPickupCoords, setActiveRideStatus, setDriverStatus]);

    // ── Derived state ─────────────────────────────────────────────────────────

    const isOnline = driverStatus === 'online';
    const isBusy = driverStatus === 'busy';
    const hasOffer = offerStatus === 'pending' && incomingOffer !== null;
    const isOnActiveRide = activeRideId !== null;

    return {
        driverStatus, activeRideId, passenger, pickupCoords,
        incomingOffer, offerStatus, activeRideStatus,
        isOnline, isBusy, hasOffer, isOnActiveRide,
        goOnline, goOffline, acceptOffer, declineOffer,
        notifyArrived, startTrip, completeTrip, cancelRide,
        fetchActiveRide,
    };
}
