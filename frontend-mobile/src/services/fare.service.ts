/**
 * CLIENT-SIDE DISPLAY HELPER — for trip publishing UI suggestions only.
 * Authoritative fare calculation lives in: backend/src/services/fare.service.js
 * Keep these two files in sync when modifying fare logic.
 * TODO: expose /api/fare/estimate endpoint and remove this client-side copy.
 */
/**
 * Fare Calculation Service for Algeria (Simplified Carpooling Model)
 *
 * Logic: (Base + (Km * 5)) / 4 seats + Optional Tip (0-10%)
 */

export const FARE_CONFIG = {
    BASE_DA: 80,
    PER_KM_DA: 5,
    SEATS: 4,  // Fixed divisor for base calculation
    MIN_FARE_DA: 200,
    DRIVER_TIP_MAX: 0.10,
    PLATFORM_FEE_RATE: 0.15,
};

const FUEL_PRICE: Record<string, number> = { essence_sans_plomb: 45, gasoil: 32, gpl: 18 };
const VEHICLE_CONSUMPTION: Record<string, number> = { excellent: 6.5, bon: 8.0, moyen: 10.0, mauvais: 12.5 };

export interface CarpoolFareResult {
    farePerSeatDa: number;
    baseFareDa: number;
    driverTipPct: string;
    totalRevenueDa: number;
    platformFeeDa: number;
    driverGrossDa: number;
    fuelCostDa: number;
    driverNetDa: number;
    savingVsTaxiDa: number;
}

export class FareService {
    /**
     * Updated Carpooling Logic per User Request
     */
    static calculateCarpoolFare({
        distanceM,
        driverTip = 0,               // 0 to 0.10
        driverSharePct = 0.85,
        vehicleCondition = "bon",
        fuelType = "essence_sans_plomb",
    }: {
        distanceM: number;
        driverTip?: number;
        driverSharePct?: number;
        vehicleCondition?: string;
        fuelType?: string;
    }): CarpoolFareResult {
        const dKm = distanceM / 1000;

        // 1. Base cost calculation divided by 4 seats
        const totalCost = FARE_CONFIG.BASE_DA + (dKm * FARE_CONFIG.PER_KM_DA);
        const baseFare = Math.max(totalCost / FARE_CONFIG.SEATS, FARE_CONFIG.MIN_FARE_DA);

        // 2. Tip driver (canned at 10%)
        const tip = Math.min(Math.max(driverTip, 0), FARE_CONFIG.DRIVER_TIP_MAX);
        const farePerSeat = Math.round(baseFare * (1 + tip));

        // 3. Revenue calculation based on fixed capacity (4)
        const totalRevenue = farePerSeat * FARE_CONFIG.SEATS;
        const platformFeeDa = Math.round(totalRevenue * (1 - driverSharePct));
        const driverGrossDa = Math.round(totalRevenue * driverSharePct);

        // 4. Fuel cost calculation
        const consumption = VEHICLE_CONSUMPTION[vehicleCondition] || VEHICLE_CONSUMPTION.bon;
        const price = FUEL_PRICE[fuelType] || FUEL_PRICE.essence_sans_plomb;
        const fuelCostDa = Math.round((dKm / 100) * consumption * price);

        const driverNetDa = driverGrossDa - fuelCostDa;

        // 5. Comparaison taxi collectif réel (tarif fixe interurbain)
        const taxiRef = dKm > 100 ? 1000 : 150 + dKm * 8; // urbain vs interurbain
        const savingVsTaxiDa = Math.round(taxiRef - farePerSeat);

        return {
            farePerSeatDa: farePerSeat,
            baseFareDa: Math.round(baseFare),
            driverTipPct: `+${Math.round(tip * 100)}%`,
            totalRevenueDa: totalRevenue,
            platformFeeDa,
            driverGrossDa,
            fuelCostDa,
            driverNetDa,
            savingVsTaxiDa,  // positif = moins cher que taxi
        };
    }
}
