/**
 * Fare Calculation Engine
 *
 * Computes fares for on-demand rides using distance + time + surge.
 * All returned values are in CENTIMES (1 DA = 100 centimes).
 *
 * Pricing constants:
 *   BASE_FARE     = 50 DA  (flat pickup charge)
 *   RATE_PER_KM   = 30 DA/km
 *   RATE_PER_MIN  = 5 DA/min
 *   MIN_FARE      = 200 DA (floor)
 *   MAX_SURGE     = 3.0×   (passenger protection cap)
 *   PLATFORM_FEE  = 15%    (platform cut)
 */

'use strict';

const BASE_FARE_CENTIMES = 5000;    // 50 DA
const RATE_PER_KM_CENTIMES = 3000;    // 30 DA/km
const RATE_PER_MIN_CENTIMES = 500;     // 5 DA/min
const MIN_FARE_CENTIMES = 20000;   // 200 DA
const MAX_SURGE_MULTIPLIER = 3.00;
const PLATFORM_FEE_RATE = 0.15;   // 15%

class FareService {
    /**
     * Calculate the estimated fare before a ride starts (shown at booking).
     *
     * @param {Object} params
     * @param {number} params.distanceMeters   - Route distance in metres (from Mapbox)
     * @param {number} params.durationSeconds  - Route duration in seconds (from Mapbox)
     * @param {number} [params.surgeMultiplier=1.0] - Surge multiplier (from Redis/DB)
     * @returns {{
     *   baseFareCentimes: number,
     *   surgeMultiplier: number,
     *   finalFareCentimes: number,
     *   finalFareDA: number,
     *   breakdown: Object
     * }}
     */
    static calculateEstimate({ distanceMeters, durationSeconds, surgeMultiplier = 1.00 }) {
        const distanceKm = distanceMeters / 1000;
        const durationMin = durationSeconds / 60;

        const distancePart = Math.round(distanceKm * RATE_PER_KM_CENTIMES);
        const timePart = Math.round(durationMin * RATE_PER_MIN_CENTIMES);
        const rawFare = BASE_FARE_CENTIMES + distancePart + timePart;

        // Cap surge at max
        const clampedSurge = Math.min(
            parseFloat(surgeMultiplier.toFixed(2)),
            MAX_SURGE_MULTIPLIER
        );

        let finalFare = Math.round(rawFare * clampedSurge);
        finalFare = Math.max(finalFare, MIN_FARE_CENTIMES);

        return {
            baseFareCentimes: rawFare,
            surgeMultiplier: clampedSurge,
            finalFareCentimes: finalFare,
            finalFareDA: finalFare / 100,
            breakdown: {
                baseFee: BASE_FARE_CENTIMES / 100,
                distanceFee: distancePart / 100,
                timeFee: timePart / 100,
                subtotal: rawFare / 100,
                surge: clampedSurge,
                total: finalFare / 100,
            },
        };
    }

    /**
     * Build an earnings record after a trip is completed.
     * Returns gross, platform_fee, and net amounts (all centimes).
     *
     * @param {number} finalFareCentimes
     * @returns {{ grossAmount: number, platformFee: number, netAmount: number }}
     */
    static calculateEarnings(finalFareCentimes) {
        const platformFee = Math.round(finalFareCentimes * PLATFORM_FEE_RATE);
        const netAmount = finalFareCentimes - platformFee;

        return {
            grossAmount: finalFareCentimes,
            platformFee,
            netAmount,
        };
    }

    /**
     * Format centimes → human-readable DA string.
     * e.g. 25000 → "250 DA"
     */
    static formatDA(centimes) {
        return `${(centimes / 100).toFixed(0)} DA`;
    }
}

module.exports = FareService;
