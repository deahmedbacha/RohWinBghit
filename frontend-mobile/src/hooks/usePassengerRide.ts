/**
 * usePassengerRide.ts
 * FIXED: Issues #2, #3, #5, #8
 * #2 — ride:searching: reads p.fare (aligned with server emit)
 * #3 — ride:matched:  reads p.fareDa, p.etaSec, p.vehicle.plateNumber
 * #5 — ride:completed: reads p.fareDa, p.durationSec, p.distanceM
 * #8 — requestRide:   sends pickupAddress/dropoffAddress (server canonical names)
 */

import { useEffect, useCallback, useRef } from 'react';
import { useRideStore } from '../store/rideStore';
import { socketSend, socketOn, socketOff } from './useSocket';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RideRequest {
    pickupLat: number;
    pickupLng: number;
    pickupAddress: string;   // FIX #8 — was pickupAddr
    dropoffLat: number;
    dropoffLng: number;
    dropoffAddress: string;   // FIX #8 — was dropoffAddr
    paymentMethod: 'cash' | 'cib' | 'edahabia';
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function usePassengerRide() {
    const {
        rideId, rideStatus, estimatedFare, driver, driverLoc,
        completedRide, cancelReason,
        setRideId, setRideStatus, setEstimatedFare,
        setDriver, setDriverLoc, setCompletedRide,
        setCancelReason, resetPassengerRide,
    } = useRideStore();

    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    // ── Register all server → passenger event handlers ────────────────────────

    useEffect(() => {

        // FIX #2 — server emits estimatedFareDa (matching.service.js fixed) OR fare (old code)
        // Accept both field names for resilience during rolling deploys.
        const onSearching = (p: { rideId: string; estimatedFareDa?: number; fare?: number; surgeMultiplier?: number }) => {
            setRideId(p.rideId);
            setRideStatus('searching');
            setEstimatedFare(p.estimatedFareDa ?? p.fare ?? null);
        };

        // FIX #3 — corrected field names: fareDa, etaSec, plateNumber
        const onMatched = (p: {
            rideId: string;
            driver: any;
            vehicle: any;
            fareDa: number;   // ← server now emits fareDa
            etaSec: number;   // ← server now emits etaSec (0 initially, refined by driver_location)
        }) => {
            setRideStatus('matched');
            setEstimatedFare(p.fareDa);
            setDriver({
                id: p.driver.id,
                firstName: p.driver.firstName,
                lastName: p.driver.lastName,
                avatarUrl: p.driver.avatarUrl ?? null,
                rating: p.driver.rating ?? 5,
                vehicle: p.vehicle ? {
                    make: p.vehicle.make,
                    model: p.vehicle.model,
                    color: p.vehicle.color,
                    plateNumber: p.vehicle.plateNumber,  // FIX #3 — was p.vehicle.plate
                } : { make: '', model: '', color: '', plateNumber: '' },
                eta: p.etaSec ?? 0,
            });
        };

        // FIX #7 — p.etaSec now computed server-side and included in every tick
        const onDriverLocation = (p: {
            lat: number; lng: number; heading: number; etaSec: number;
        }) => {
            setDriverLoc({ lat: p.lat, lng: p.lng, heading: p.heading ?? 0, eta: p.etaSec ?? 0 });
            // Auto-promote to driver_arriving when ETA ≤ 30s
            if ((p.etaSec ?? 999) <= 30 && useRideStore.getState().rideStatus === 'matched') {
                setRideStatus('driver_arriving');
            }
        };

        const onDriverArrived = (_p: { rideId: string; arrivedAt?: string }) => {
            setRideStatus('driver_arriving');
        };

        const onStarted = (_p: { rideId: string; startedAt?: string }) => {
            setRideStatus('in_progress');
            setDriverLoc(null);
        };

        // FIX #5 — server emits fareDa, durationSec, distanceM (were fare/duration/distance)
        const onCompleted = (p: {
            rideId: string;
            fareDa: number;   // ← server renamed from fare
            durationSec: number;   // ← server renamed from duration
            distanceM: number;   // ← server renamed from distance
        }) => {
            setRideStatus('completed');
            setCompletedRide({
                rideId: p.rideId,
                fareDa: p.fareDa,
                duration: p.durationSec,
                distanceM: p.distanceM,
            });
            setDriver(null);
            setDriverLoc(null);
        };

        const onCancelled = (p: {
            rideId: string;
            by?: 'passenger' | 'driver' | 'system';
            reason?: string;
        }) => {
            setRideStatus('cancelled');
            setCancelReason(
                p.by === 'driver'
                    ? 'Le chauffeur a annulé la course.'
                    : p.by === 'system'
                        ? 'Aucun chauffeur disponible dans votre zone.'
                        : 'Course annulée.'
            );
            setDriver(null);
            setDriverLoc(null);
        };

        const onNoDrivers = (_p: { rideId: string }) => {
            setRideStatus('no_drivers');
            setDriver(null);
        };

        const onError = (p: { code: string; message: string }) => {
            console.warn('[WS Passenger] Error:', p.code, p.message);
        };

        socketOn('ride:searching', onSearching);
        socketOn('ride:matched', onMatched);
        socketOn('ride:driver_location', onDriverLocation);
        socketOn('ride:driver_arrived', onDriverArrived);
        socketOn('ride:started', onStarted);
        socketOn('ride:completed', onCompleted);
        socketOn('ride:cancelled', onCancelled);
        socketOn('ride:no_drivers', onNoDrivers);
        socketOn('error', onError);

        return () => {
            socketOff('ride:searching', onSearching);
            socketOff('ride:matched', onMatched);
            socketOff('ride:driver_location', onDriverLocation);
            socketOff('ride:driver_arrived', onDriverArrived);
            socketOff('ride:started', onStarted);
            socketOff('ride:completed', onCompleted);
            socketOff('ride:cancelled', onCancelled);
            socketOff('ride:no_drivers', onNoDrivers);
            socketOff('error', onError);
        };
    }, []);

    // ── Actions ───────────────────────────────────────────────────────────────

    const requestRide = useCallback((req: RideRequest) => {
        resetPassengerRide();
        socketSend('ride:request', {
            pickupLat: req.pickupLat,
            pickupLng: req.pickupLng,
            pickupAddress: req.pickupAddress,   // FIX #8 — server reads pickupAddress
            dropoffLat: req.dropoffLat,
            dropoffLng: req.dropoffLng,
            dropoffAddress: req.dropoffAddress,  // FIX #8 — server reads dropoffAddress
            paymentMethod: req.paymentMethod,
            // distanceMeters/durationSeconds omitted — matching.service.js fetches Mapbox internally
        });
    }, [resetPassengerRide]);

    const cancelRide = useCallback((reason?: string) => {
        const id = useRideStore.getState().rideId;
        if (!id) return;
        socketSend('ride:cancel', { rideId: id, reason: reason ?? 'Passenger cancelled' });
        setRideStatus('cancelled');
        setCancelReason('Vous avez annulé la course.');
    }, [setRideStatus, setCancelReason]);

    const resetRide = useCallback(() => {
        resetPassengerRide();
    }, [resetPassengerRide]);

    // ── Derived helpers ───────────────────────────────────────────────────────

    const isSearching = rideStatus === 'searching';
    const isMatched = rideStatus === 'matched' || rideStatus === 'driver_arriving';
    const isInProgress = rideStatus === 'in_progress';
    const isCompleted = rideStatus === 'completed';
    const isCancelled = rideStatus === 'cancelled' || rideStatus === 'no_drivers';
    const canCancel = isSearching || isMatched;

    return {
        rideId, rideStatus, estimatedFare, driver, driverLoc,
        completedRide, cancelReason,
        isSearching, isMatched, isInProgress, isCompleted, isCancelled, canCancel,
        requestRide, cancelRide, resetRide,
    };
}
