/**
 * useDriverSession.ts
 * Full driver WebSocket session:
 *   - Go online/offline (enters/leaves Redis GEO pool)
 *   - Receive ride offers with 30s client countdown + auto-expiry
 *   - Accept / decline offers
 *   - Trip lifecycle: arrived → startTrip → completeTrip
 *   - GPS streamed every 2s while online (expo-location)
 *   - After completeTrip: immediately restarts location stream for next ride
 *
 * Usage in DriverDashboardScreen:
 *   const { goOnline, goOffline, acceptOffer, declineOffer,
 *           notifyArrived, startTrip, completeTrip,
 *           hasOffer, incomingOffer, isOnActiveRide } = useDriverSession()
 */

import { useEffect, useCallback, useRef } from 'react'
import { AppState } from 'react-native'
import * as Location from 'expo-location'
import { useRideStore } from '../store/rideStore'
import { socketSend, socketOn, socketOff } from './useSocket'

// ── Config ─────────────────────────────────────────────────────────────────

const LOCATION_INTERVAL_MS = 2_000   // stream GPS every 2s
const OFFER_DURATION_MS = 30_000  // offer expires in 30s if no response

// ── Hook ───────────────────────────────────────────────────────────────────

export function useDriverSession() {
    const {
        driverStatus, activeRideId, passenger, pickupCoords,
        incomingOffer, offerStatus,
        setDriverStatus, setActiveRideId, setPassenger,
        setPickupCoords, setIncomingOffer, setOfferStatus,
        resetDriverSession,
    } = useRideStore()

    const locationTimer = useRef<ReturnType<typeof setInterval> | null>(null)
    const offerTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const currentVehicleId = useRef<string | null>(null)

    // ── Location streaming ─────────────────────────────────────────────────

    const startLocationStream = useCallback(async () => {
        const { status } = await Location.requestForegroundPermissionsAsync()
        if (status !== 'granted') {
            console.warn('[Driver] Location permission denied')
            return
        }
        if (locationTimer.current) return   // already streaming

        locationTimer.current = setInterval(async () => {
            try {
                const loc = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.High,
                })
                socketSend('driver:location_update', {
                    lat: loc.coords.latitude,
                    lng: loc.coords.longitude,
                    heading: loc.coords.heading ?? 0,
                })
            } catch {
                // GPS momentarily unavailable — skip this tick
            }
        }, LOCATION_INTERVAL_MS)
    }, [])

    const stopLocationStream = useCallback(() => {
        if (locationTimer.current) {
            clearInterval(locationTimer.current)
            locationTimer.current = null
        }
    }, [])

    // ── Offer countdown ────────────────────────────────────────────────────

    const clearOfferTimer = useCallback(() => {
        if (offerTimer.current) { clearTimeout(offerTimer.current); offerTimer.current = null }
    }, [])

    const startOfferTimer = useCallback((expiresAt: number) => {
        clearOfferTimer()
        const msLeft = Math.max(0, expiresAt - Date.now())
        offerTimer.current = setTimeout(() => {
            // Client-side expiry — server also sends ride:offer_expired
            setIncomingOffer(null)
            setOfferStatus('expired')
            setTimeout(() => setOfferStatus('idle'), 2_000)
        }, msLeft)
    }, [clearOfferTimer, setIncomingOffer, setOfferStatus])

    // ── Server → Driver event handlers ────────────────────────────────────

    useEffect(() => {

        // New ride offer — show offer card with 30s countdown
        const onOffer = (p: {
            rideId: string
            passenger: any
            pickup: { lat: number; lng: number; address: string }
            dropoff: { lat: number; lng: number; address: string }
            fareDa: number
            surgeMultiplier: number
            distanceToPickupM: number
        }) => {
            const expiresAt = Date.now() + OFFER_DURATION_MS
            setIncomingOffer({
                rideId: p.rideId,
                passenger: p.passenger,
                pickup: p.pickup,
                dropoff: p.dropoff,
                fareDa: p.fareDa,
                surgeMultiplier: p.surgeMultiplier,
                distanceToPickupM: p.distanceToPickupM,
                expiresAt,
            })
            setOfferStatus('pending')
            startOfferTimer(expiresAt)
        }

        // Passenger cancelled before driver responded
        const onOfferCancelled = (_p: { rideId: string }) => {
            clearOfferTimer()
            setIncomingOffer(null)
            setOfferStatus('idle')
        }

        // Server-side offer expired
        const onOfferExpired = (_p: { rideId: string }) => {
            clearOfferTimer()
            setIncomingOffer(null)
            setOfferStatus('expired')
            setTimeout(() => setOfferStatus('idle'), 2_000)
        }

        // Driver's accept was confirmed — navigate to pickup
        const onConfirmed = (p: {
            rideId: string
            passenger: any
            pickup: { lat: number; lng: number; address: string }  // server sends nested pickup object
            dropoff: { lat: number; lng: number; address: string }
        }) => {
            clearOfferTimer()
            setIncomingOffer(null)
            setOfferStatus('accepted')
            setActiveRideId(p.rideId)
            setPassenger(p.passenger)
            setPickupCoords({ lat: p.pickup.lat, lng: p.pickup.lng })  // fix: was p.pickupCoords (undefined)
            setDriverStatus('busy')
        }

        // Passenger cancelled after driver accepted
        const onCancelled = (_p: { rideId: string; reason: string }) => {
            setActiveRideId(null)
            setPassenger(null)
            setPickupCoords(null)
            setOfferStatus('idle')
            // Stay online for next offer
            setDriverStatus('online')
        }

        const onError = (p: { code: string; message: string }) => {
            console.warn('[WS Driver]', p.code, p.message)
        }

        socketOn('ride:offer', onOffer)
        socketOn('ride:offer_cancelled', onOfferCancelled)
        socketOn('ride:offer_expired', onOfferExpired)
        socketOn('ride:confirmed', onConfirmed)
        socketOn('ride:cancelled', onCancelled)
        socketOn('error', onError)

        return () => {
            socketOff('ride:offer', onOffer)
            socketOff('ride:offer_cancelled', onOfferCancelled)
            socketOff('ride:offer_expired', onOfferExpired)
            socketOff('ride:confirmed', onConfirmed)
            socketOff('ride:cancelled', onCancelled)
            socketOff('error', onError)
        }
    }, [])

    // ── Cleanup on unmount ────────────────────────────────────────────────

    useEffect(() => () => {
        stopLocationStream()
        clearOfferTimer()
    }, [])

    // ── Actions ────────────────────────────────────────────────────────────

    /** Put driver online — joins Redis GEO pool, starts GPS stream */
    const goOnline = useCallback(async (vehicleId: string) => {
        currentVehicleId.current = vehicleId

        // Try to get current position to send with go_online.
        // Server now accepts go_online without coords (first location_update registers GEO).
        let lat: number | undefined;
        let lng: number | undefined;
        try {
            const { status } = await Location.requestForegroundPermissionsAsync()
            if (status === 'granted') {
                const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
                lat = pos.coords.latitude
                lng = pos.coords.longitude
            }
        } catch { /* GPS unavailable — server will get coords on first location_update */ }

        socketSend('driver:go_online', { vehicleId, lat, lng })
        setDriverStatus('online')
        await startLocationStream()
    }, [setDriverStatus, startLocationStream])

    /** Take driver offline — stops GPS stream, leaves pool */
    const goOffline = useCallback(() => {
        socketSend('driver:go_offline', {})
        setDriverStatus('offline')
        stopLocationStream()
        clearOfferTimer()
        setIncomingOffer(null)
        setOfferStatus('idle')
    }, [setDriverStatus, stopLocationStream, clearOfferTimer, setIncomingOffer, setOfferStatus])

    /** Accept an incoming offer */
    const acceptOffer = useCallback((rideId: string) => {
        clearOfferTimer()
        socketSend('ride:accept', { rideId })
        setOfferStatus('accepted')
        setIncomingOffer(null)
    }, [clearOfferTimer, setOfferStatus, setIncomingOffer])

    /** Decline an incoming offer — server tries next nearest driver */
    const declineOffer = useCallback((rideId: string) => {
        clearOfferTimer()
        socketSend('ride:decline', { rideId })
        setOfferStatus('idle')
        setIncomingOffer(null)
    }, [clearOfferTimer, setOfferStatus, setIncomingOffer])

    /** Notify server driver arrived at pickup */
    const notifyArrived = useCallback((rideId: string) => {
        socketSend('ride:arrived', { rideId })
    }, [])

    /** Passenger is on board — start the trip */
    const startTrip = useCallback((rideId: string) => {
        socketSend('ride:start', { rideId })
    }, [])

    /** Complete the trip — sends final GPS coords, restarts stream for next ride */
    const completeTrip = useCallback(async (rideId: string) => {
        try {
            const loc = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.High,
            })
            socketSend('ride:complete', {
                rideId,
                finalLat: loc.coords.latitude,
                finalLng: loc.coords.longitude,
            })
        } catch {
            socketSend('ride:complete', { rideId, finalLat: null, finalLng: null })
        }

        stopLocationStream()
        setActiveRideId(null)
        setPassenger(null)
        setPickupCoords(null)
        setOfferStatus('idle')
        setDriverStatus('online')   // immediately available for next ride

        // Restart GPS stream so server keeps driver position up-to-date
        if (currentVehicleId.current) {
            await startLocationStream()
        }
    }, [stopLocationStream, setActiveRideId, setPassenger, setPickupCoords,
        setOfferStatus, setDriverStatus, startLocationStream])

    // ── Derived booleans ───────────────────────────────────────────────────

    const isOnline = driverStatus === 'online'
    const isBusy = driverStatus === 'busy'
    const hasOffer = offerStatus === 'pending' && incomingOffer !== null
    const isOnActiveRide = activeRideId !== null

    return {
        // State
        driverStatus, activeRideId, passenger, pickupCoords,
        incomingOffer, offerStatus,
        // Derived
        isOnline, isBusy, hasOffer, isOnActiveRide,
        // Actions
        goOnline, goOffline,
        acceptOffer, declineOffer,
        notifyArrived, startTrip, completeTrip,
    }
}
