/**
 * useRideMatching.ts
 * High-level ride lifecycle hook for both passenger and driver.
 *
 * Wraps useWebSocket and maps raw WS events onto typed local state.
 * All WS sends are exposed as descriptive action functions.
 *
 * Passenger flow:
 *   1. requestRide()       → server broadcasts to nearby drivers
 *   2. ride:searching      → watching for driver
 *   3. ride:matched        → driver accepted, driverInfo / vehicleInfo populated
 *   4. ride:driver_arrived → driver is at pickup
 *   5. ride:started        → in progress, location updates stream
 *   6. ride:completed      → show fare + trigger RatingModal
 *
 * Driver flow:
 *   1. goOnline()          → added to Redis GEO pool
 *   2. ride:offer          → received offer, offerInfo populated
 *   3. acceptOffer()       → confirmed match
 *   4. declineOffer()      → try next driver
 *   5. markArrived()       → notify passenger
 *   6. startRide()         → ride:started
 *   7. completeRide()      → earnings recorded, ride:completed
 */

import { useState, useCallback, useEffect } from 'react'
import { socketOn, socketOff, socketSend } from './useSocket'
import { useRideStore } from '../store/rideStore'

// ── Types ──────────────────────────────────────────────────────────────────

export type RideStatus =
    | 'idle'
    | 'searching'
    | 'matched'
    | 'driver_arriving'
    | 'in_progress'
    | 'completed'
    | 'cancelled'
    | 'no_drivers'

export interface DriverInfo {
    id: string
    firstName: string
    lastName: string
    rating: number
    phone: string
}

export interface VehicleInfo {
    make: string
    model: string
    color: string
    plate: string
}

export interface OfferInfo {
    rideId: string
    passengerId: string
    pickup: { lat: number; lng: number; address: string }
    dropoff: { lat: number; lng: number; address: string }
    fare: number          // DA
    fareFormatted: string
    surgeMultiplier: number
    distanceToPickupKm: string
    earnings: { grossAmount: number; platformFee: number; netAmount: number }
}

export interface FareInfo {
    rideId: string
    fare: number
    fareFormatted: string
    duration?: number
    distance?: number
    earnings?: number   // driver only — net DA
}

export interface DriverLocation {
    lat: number
    lng: number
    heading?: number
}

interface UseRideMatchingOptions {
    role: 'passenger' | 'driver'
    enabled?: boolean
}

// ── Hook ───────────────────────────────────────────────────────────────────

export function useRideMatching({ role, enabled = true }: UseRideMatchingOptions) {
    const isSocketConnected = useRideStore(s => s.socketConnected)
    const wsStatus = isSocketConnected ? 'connected' : 'disconnected'
    const [rideStatus, setRideStatus] = useState<RideStatus>('idle')
    const [rideId, setRideId] = useState<string | null>(null)
    const [fareInfo, setFareInfo] = useState<FareInfo | null>(null)
    const [driverInfo, setDriverInfo] = useState<DriverInfo | null>(null)
    const [vehicleInfo, setVehicleInfo] = useState<VehicleInfo | null>(null)
    const [driverLocation, setDriverLocation] = useState<DriverLocation | null>(null)
    const [offerInfo, setOfferInfo] = useState<OfferInfo | null>(null)
    const [error, setError] = useState<string | null>(null)

    // ── Message handler ────────────────────────────────────────────────────

    const handleMessage = useCallback((event: string, payload: Record<string, any>) => {
        switch (event) {

            // ── PASSENGER events ─────────────────────────────────────────
            case 'ride:searching':
                setRideId(payload.rideId)
                setFareInfo(null)
                setDriverInfo(null)
                setVehicleInfo(null)
                setDriverLocation(null)
                setRideStatus('searching')
                setError(null)
                break

            case 'ride:matched':
                setRideStatus('matched')
                setDriverInfo(payload.driver ?? null)
                setVehicleInfo(payload.vehicle ?? null)
                setFareInfo({
                    rideId: payload.rideId,
                    fare: payload.fare,
                    fareFormatted: payload.fareFormatted,
                })
                break

            case 'ride:driver_arrived':
                setRideStatus('driver_arriving')
                break

            case 'ride:started':
                setRideStatus('in_progress')
                break

            case 'ride:driver_location':
                setDriverLocation({
                    lat: payload.lat,
                    lng: payload.lng,
                    heading: payload.heading,
                })
                break

            case 'ride:completed':
                setRideStatus('completed')
                setFareInfo(prev => ({
                    ...(prev ?? { rideId: payload.rideId, fare: payload.fare, fareFormatted: payload.fareFormatted }),
                    duration: payload.duration,
                    distance: payload.distance,
                    earnings: payload.earnings,   // driver only
                }))
                break

            case 'ride:cancelled':
                setRideStatus('cancelled')
                setError(`Course annulée par ${payload.by === 'passenger' ? 'le passager' : 'le chauffeur'}.`)
                break

            case 'ride:no_drivers':
                setRideStatus('no_drivers')
                setError('Aucun chauffeur disponible dans votre zone. Réessayez dans quelques minutes.')
                break

            // ── DRIVER events ────────────────────────────────────────────
            case 'ride:offer':
                setOfferInfo(payload as OfferInfo)
                break

            case 'ride:offer_expired':
                setOfferInfo(null)
                break

            case 'ride:offer_cancelled':
                setOfferInfo(null)
                break

            case 'ride:confirmed':
                // Driver accepted — clear offer, go to arriving state
                setRideId(payload.rideId)
                setRideStatus('driver_arriving')
                setOfferInfo(null)
                break

            // ── Universal ────────────────────────────────────────────────
            case 'error':
            case 'app:error':
                console.warn('[WS][error]', payload)
                setError(payload.message ?? 'Une erreur est survenue.')
                break

            default:
                // Ignore unknown events
                break
        }
    }, [])

    // Set up listeners for all ride events
    useEffect(() => {
        if (!enabled) return;
        
        const events = [
            'ride:searching', 'ride:matched', 'ride:driver_arrived', 'ride:started',
            'ride:driver_location', 'ride:completed', 'ride:cancelled', 'ride:no_drivers',
            'ride:offer', 'ride:offer_expired', 'ride:offer_cancelled', 'ride:confirmed',
            'app:error'
        ];
        
        const listener = (event: string) => (payload: any) => handleMessage(event, payload);
        const map = new Map();
        
        events.forEach(evt => {
            const cb = listener(evt);
            map.set(evt, cb);
            socketOn(evt, cb);
        });
        
        return () => {
            events.forEach(evt => socketOff(evt, map.get(evt)));
        };
    }, [enabled, handleMessage]);

    // ── Public action API ──────────────────────────────────────────────────

    /** DRIVER: appear in the matching pool */
    const goOnline = useCallback((vehicleId: string, lat: number, lng: number) => {
        socketSend('driver:go_online', { vehicleId, lat, lng })
    }, [])

    /** DRIVER: leave the matching pool */
    const goOffline = useCallback(() => {
        socketSend('driver:go_offline', {})
    }, [])

    /** DRIVER: stream current GPS position to server */
    const updateLocation = useCallback((lat: number, lng: number, heading?: number) => {
        socketSend('driver:location_update', { lat, lng, heading })
    }, [])

    /** DRIVER: accept an incoming ride offer */
    const acceptOffer = useCallback((offeredRideId: string) => {
        socketSend('ride:accept', { rideId: offeredRideId })
    }, [])

    /** DRIVER: decline an incoming ride offer */
    const declineOffer = useCallback((offeredRideId: string) => {
        socketSend('ride:decline', { rideId: offeredRideId })
    }, [])

    /** DRIVER: arrived at pickup point */
    const markArrived = useCallback(() => {
        if (!rideId) return
        socketSend('ride:arrived', { rideId })
    }, [rideId])

    /** DRIVER: start the ride (passenger on board) */
    const startRide = useCallback(() => {
        if (!rideId) return
        socketSend('ride:start', { rideId })
    }, [rideId])

    /** DRIVER: complete the ride */
    const completeRide = useCallback((finalLat?: number, finalLng?: number) => {
        if (!rideId) return
        socketSend('ride:complete', { rideId, finalLat, finalLng })
    }, [rideId])

    /** PASSENGER: request a new on-demand ride */
    const requestRide = useCallback((params: {
        pickupLat: number
        pickupLng: number
        pickupAddress: string
        dropoffLat: number
        dropoffLng: number
        dropoffAddress: string
        distanceMeters: number
        durationSeconds: number
        paymentMethod?: 'cash' | 'cib' | 'edahabia'
    }) => {
        setRideStatus('searching')
        setError(null)
        socketSend('ride:request', params)
    }, [])

    /** PASSENGER: cancel an active or searching ride */
    const cancelRide = useCallback((reason?: string) => {
        if (!rideId) return
        socketSend('ride:cancel', { rideId, reason })
        setRideStatus('cancelled')
    }, [rideId])

    /** Reset all ride state (call after rating modal dismissed) */
    const resetRide = useCallback(() => {
        setRideStatus('idle')
        setRideId(null)
        setFareInfo(null)
        setDriverInfo(null)
        setVehicleInfo(null)
        setDriverLocation(null)
        setOfferInfo(null)
        setError(null)
    }, [])

    return {
        // Connection
        wsStatus,
        connect: () => {}, // Stubs for backward compat
        disconnect: () => {},

        // Ride state
        rideStatus,
        rideId,
        fareInfo,
        driverInfo,
        vehicleInfo,
        driverLocation,
        offerInfo,
        error,

        // Passenger actions
        requestRide,
        cancelRide,

        // Driver actions
        goOnline,
        goOffline,
        updateLocation,
        acceptOffer,
        declineOffer,
        markArrived,
        startRide,
        completeRide,

        // Shared
        resetRide,
    }
}
