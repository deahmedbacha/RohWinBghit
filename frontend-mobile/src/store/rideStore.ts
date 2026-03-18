/**
 * rideStore.ts
 * Zustand store — single source of truth for the real-time ride flow.
 * Passenger slice and Driver slice are cleanly separated.
 * Both usePassengerRide and useDriverSession read/write here.
 */

import { create } from 'zustand'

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

export type DriverStatus = 'offline' | 'online' | 'busy'
export type OfferStatus = 'idle' | 'pending' | 'accepted' | 'declined' | 'expired'

export interface DriverInfo {
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
    rating: number
    vehicle: {
        make: string
        model: string
        color: string
        plateNumber: string
    }
    eta: number   // seconds
}

export interface PassengerInfo {
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
    rating: number
}

export interface LiveLocation {
    lat: number
    lng: number
    heading: number
    eta: number   // seconds remaining
}

export interface CompletedRide {
    rideId: string
    fareDa: number
    duration: number    // seconds
    distanceM: number
}

export interface IncomingOffer {
    rideId: string
    passenger: PassengerInfo
    pickup: { lat: number; lng: number; address: string }
    dropoff: { lat: number; lng: number; address: string }
    fareDa: number
    surgeMultiplier: number
    distanceToPickupM: number
    expiresAt: number   // unix ms — used for countdown timer
}

// ── Store shape ────────────────────────────────────────────────────────────

interface RideState {
    // Shared
    socketConnected: boolean

    // Passenger slice
    rideId: string | null
    rideStatus: RideStatus
    estimatedFare: number | null    // DA
    driver: DriverInfo | null
    driverLoc: LiveLocation | null
    completedRide: CompletedRide | null
    cancelReason: string | null

    // Driver slice
    driverStatus: DriverStatus
    activeRideId: string | null
    passenger: PassengerInfo | null
    pickupCoords: { lat: number; lng: number } | null
    incomingOffer: IncomingOffer | null
    offerStatus: OfferStatus
    activeRideStatus: RideStatus | null

    // Actions — shared
    setSocketConnected: (v: boolean) => void

    // Actions — passenger
    setRideId: (id: string | null) => void
    setRideStatus: (s: RideStatus) => void
    setEstimatedFare: (fare: number | null) => void
    setDriver: (d: DriverInfo | null) => void
    setDriverLoc: (loc: LiveLocation | null) => void
    setCompletedRide: (r: CompletedRide | null) => void
    setCancelReason: (reason: string | null) => void
    resetPassengerRide: () => void

    // Actions — driver
    setDriverStatus: (s: DriverStatus) => void
    setActiveRideId: (id: string | null) => void
    setPassenger: (p: PassengerInfo | null) => void
    setPickupCoords: (c: { lat: number; lng: number } | null) => void
    setIncomingOffer: (o: IncomingOffer | null) => void
    setOfferStatus: (s: OfferStatus) => void
    setActiveRideStatus: (s: RideStatus | null) => void
    resetDriverSession: () => void
}

// ── Initial slices ─────────────────────────────────────────────────────────

const passengerInitial: Pick<
    RideState,
    'rideId' | 'rideStatus' | 'estimatedFare' | 'driver' | 'driverLoc' | 'completedRide' | 'cancelReason'
> = {
    rideId: null,
    rideStatus: 'idle',
    estimatedFare: null,
    driver: null,
    driverLoc: null,
    completedRide: null,
    cancelReason: null,
}

const driverInitial: Pick<
    RideState,
    'driverStatus' | 'activeRideId' | 'passenger' | 'pickupCoords' | 'incomingOffer' | 'offerStatus' | 'activeRideStatus'
> = {
    driverStatus: 'offline',
    activeRideId: null,
    passenger: null,
    pickupCoords: null,
    incomingOffer: null,
    offerStatus: 'idle',
    activeRideStatus: null,
}

// ── Store ──────────────────────────────────────────────────────────────────

export const useRideStore = create<RideState>((set) => ({
    socketConnected: false,
    ...passengerInitial,
    ...driverInitial,

    setSocketConnected: (v) => set({ socketConnected: v }),

    // Passenger
    setRideId: (id) => set({ rideId: id }),
    setRideStatus: (s) => set({ rideStatus: s }),
    setEstimatedFare: (fare) => set({ estimatedFare: fare }),
    setDriver: (d) => set({ driver: d }),
    setDriverLoc: (loc) => set({ driverLoc: loc }),
    setCompletedRide: (r) => set({ completedRide: r }),
    setCancelReason: (reason) => set({ cancelReason: reason }),
    resetPassengerRide: () => set({ ...passengerInitial }),

    // Driver
    setDriverStatus: (s) => set({ driverStatus: s }),
    setActiveRideId: (id) => set({ activeRideId: id }),
    setPassenger: (p) => set({ passenger: p }),
    setPickupCoords: (c) => set({ pickupCoords: c }),
    setIncomingOffer: (o) => set({ incomingOffer: o }),
    setOfferStatus: (s) => set({ offerStatus: s }),
    setActiveRideStatus: (s) => set({ activeRideStatus: s }),
    resetDriverSession: () => set({ ...driverInitial }),
}))
