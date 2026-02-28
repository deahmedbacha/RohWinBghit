/**
 * usePassengerRide.ts
 * Manages the full passenger ride lifecycle via WebSocket.
 *
 * Flow:
 *   idle → searching → matched → driver_arriving → in_progress → completed | cancelled
 *
 * Usage:
 *   const { requestRide, cancelRide, rideStatus, driver,
 *           driverLoc, completedRide, isSearching, isMatched,
 *           isInProgress, isCompleted, canCancel } = usePassengerRide()
 */

import { useEffect, useCallback } from 'react'
import { useRideStore } from '../store/rideStore'
import { socketSend, socketOn, socketOff } from './useSocket'

// ── Types ──────────────────────────────────────────────────────────────────

export interface RideRequest {
    pickupLat: number
    pickupLng: number
    pickupAddr: string
    dropoffLat: number
    dropoffLng: number
    dropoffAddr: string
    paymentMethod: 'cash' | 'cib' | 'edahabia'
}

// ── Hook ───────────────────────────────────────────────────────────────────

export function usePassengerRide() {
    const {
        rideId, rideStatus, estimatedFare, driver, driverLoc,
        completedRide, cancelReason,
        setRideId, setRideStatus, setEstimatedFare,
        setDriver, setDriverLoc, setCompletedRide,
        setCancelReason, resetPassengerRide,
    } = useRideStore()

    // ── Server → Passenger event handlers ─────────────────────────────────

    useEffect(() => {

        // Server accepted the ride request — searching for a driver
        const onSearching = (p: { rideId: string; estimatedFareDa: number }) => {
            setRideId(p.rideId)
            setRideStatus('searching')
            setEstimatedFare(p.estimatedFareDa)  // server now emits estimatedFareDa
        }

        // Driver confirmed — show driver info + ETA card
        const onMatched = (p: {
            rideId: string
            driver: any
            vehicle: any
            etaSec: number
            fareDa: number
        }) => {
            setRideStatus('matched')
            setEstimatedFare(p.fareDa)   // server now emits fareDa
            setDriver({
                id: p.driver.id,
                firstName: p.driver.firstName,
                lastName: p.driver.lastName,
                avatarUrl: p.driver.avatarUrl ?? null,
                rating: parseFloat(p.driver.rating) || 5.0,
                vehicle: p.vehicle ? {
                    make: p.vehicle.make,
                    model: p.vehicle.model,
                    color: p.vehicle.color,
                    plateNumber: p.vehicle.plateNumber,  // server now emits plateNumber
                } : { make: '', model: '', color: '', plateNumber: '' },
                eta: p.etaSec ?? 0,
            })
        }

        // Live driver GPS — streamed every ~2s from server
        const onDriverLocation = (p: {
            lat: number; lng: number; heading: number; etaSec: number
        }) => {
            setDriverLoc({ lat: p.lat, lng: p.lng, heading: p.heading, eta: p.etaSec })
            // Auto-promote status when driver is very close
            if (p.etaSec <= 30 && useRideStore.getState().rideStatus === 'matched') {
                setRideStatus('driver_arriving')
            }
        }

        // Driver physically arrived at pickup
        const onDriverArrived = (_p: { rideId: string }) => {
            setRideStatus('driver_arriving')
        }

        // Passenger confirmed on board — trip started
        const onStarted = (_p: { rideId: string }) => {
            setRideStatus('in_progress')
            setDriverLoc(null)   // hide ETA pin during active trip
        }

        // Trip finished — triggers payment + RatingModal
        const onCompleted = (p: {
            rideId: string
            fareDa: number       // server emits fareDa
            durationSec: number  // server emits durationSec
            distanceM: number   // server emits distanceM
        }) => {
            setRideStatus('completed')
            setCompletedRide({
                rideId: p.rideId,
                fareDa: p.fareDa,
                duration: p.durationSec,
                distanceM: p.distanceM,
            })
            setDriver(null)
            setDriverLoc(null)
        }

        // Cancelled by any party
        const onCancelled = (p: {
            cancelledBy: 'passenger' | 'driver' | 'system'
            reason: string
        }) => {
            setRideStatus('cancelled')
            setCancelReason(
                p.cancelledBy === 'driver'
                    ? 'Le chauffeur a annulé la course.'
                    : p.cancelledBy === 'system'
                        ? 'Aucun chauffeur disponible dans votre zone.'
                        : 'Course annulée.'
            )
            setDriver(null)
            setDriverLoc(null)
        }

        // No driver found after timeout
        const onNoDrivers = (_p: { rideId: string }) => {
            setRideStatus('no_drivers')
            setDriver(null)
        }

        const onError = (p: { code: string; message: string }) => {
            console.warn('[WS Passenger]', p.code, p.message)
        }

        socketOn('ride:searching', onSearching)
        socketOn('ride:matched', onMatched)
        socketOn('ride:driver_location', onDriverLocation)
        socketOn('ride:driver_arrived', onDriverArrived)
        socketOn('ride:started', onStarted)
        socketOn('ride:completed', onCompleted)
        socketOn('ride:cancelled', onCancelled)
        socketOn('ride:no_drivers', onNoDrivers)
        socketOn('error', onError)

        return () => {
            socketOff('ride:searching', onSearching)
            socketOff('ride:matched', onMatched)
            socketOff('ride:driver_location', onDriverLocation)
            socketOff('ride:driver_arrived', onDriverArrived)
            socketOff('ride:started', onStarted)
            socketOff('ride:completed', onCompleted)
            socketOff('ride:cancelled', onCancelled)
            socketOff('ride:no_drivers', onNoDrivers)
            socketOff('error', onError)
        }
    }, [])

    // ── Actions ────────────────────────────────────────────────────────────

    const requestRide = useCallback((req: RideRequest) => {
        resetPassengerRide()
        socketSend('ride:request', {
            pickupLat: req.pickupLat,
            pickupLng: req.pickupLng,
            pickupAddress: req.pickupAddr,    // server reads pickupAddress (also accepts pickupAddr fallback)
            dropoffLat: req.dropoffLat,
            dropoffLng: req.dropoffLng,
            dropoffAddress: req.dropoffAddr,   // server reads dropoffAddress
            paymentMethod: req.paymentMethod,
            // distanceMeters + durationSeconds intentionally omitted here —
            // matching.service.js now calls Mapbox itself when these are missing.
        })
    }, [resetPassengerRide])

    const cancelRide = useCallback((reason?: string) => {
        const id = useRideStore.getState().rideId
        if (!id) return
        socketSend('ride:cancel', { rideId: id, reason: reason ?? 'Passenger cancelled' })
        setRideStatus('cancelled')
        setCancelReason('Vous avez annulé la course.')
    }, [setRideStatus, setCancelReason])

    const resetRide = useCallback(() => resetPassengerRide(), [resetPassengerRide])

    // ── Derived booleans ───────────────────────────────────────────────────

    const isSearching = rideStatus === 'searching'
    const isMatched = rideStatus === 'matched' || rideStatus === 'driver_arriving'
    const isInProgress = rideStatus === 'in_progress'
    const isCompleted = rideStatus === 'completed'
    const isCancelled = rideStatus === 'cancelled' || rideStatus === 'no_drivers'
    const canCancel = isSearching || isMatched

    return {
        // State
        rideId, rideStatus, estimatedFare,
        driver, driverLoc, completedRide, cancelReason,
        // Derived
        isSearching, isMatched, isInProgress, isCompleted, isCancelled, canCancel,
        // Actions
        requestRide, cancelRide, resetRide,
    }
}
