/**
 * Fare Calculation Service for Algeria (Simplified Carpooling Model)
 * 
 * Logic: (Base + (Km * 5)) / 4 seats + Optional Tip (0-10%)
 */
/**
Total Trajet = 80 DA + (Kilomètres × 5 DA)
Prix d'une place (Base Fare) = Total Trajet / 4 places
 */

const PublicApiService = require('./public-api.service');
const DynamicPricingStrategy = require('./patterns/pricing/dynamic.pricing');

const CONFIG = {
    BASE_DA: 80,
    PER_KM_DA: 5,
    SEATS: 4,  // Fixed divisor for base calculation
    MIN_FARE_DA: 200,
    DRIVER_TIP_MAX: 0.10,
    PLATFORM_FEE_RATE: 0.12,
};

// Fuel and Consumption
const FUEL_PRICE = { essence_sans_plomb: 45, gasoil: 32, gpl: 18 };
const VEHICLE_CONSUMPTION = { excellent: 6.5, bon: 8.0, moyen: 10.0, mauvais: 12.5 };

class FareService {
    /**
     * Legacy support for on-demand rides controller.
     * Maps to carpooling logic with 0 tip.
     */
    static async calculateEstimate({ distanceMeters, lat, lon }) {
        // Fetch real-time context
        let weatherCondition = 'clear';
        let isHoliday = false;

        if (lat && lon) {
            try {
                const weatherInfo = await PublicApiService.getWeather(lat, lon);
                weatherCondition = weatherInfo.condition;
            } catch (e) { /* ignore */ }
        }

        try {
            const currentYear = new Date().getFullYear();
            const holidays = await PublicApiService.getHolidays(currentYear);
            const todayStr = new Date().toISOString().split('T')[0];
            isHoliday = holidays.includes(todayStr);
        } catch (e) { /* ignore */ }

        const pricingStrategy = new DynamicPricingStrategy();

        // Use the strategy to compute the accurate surge multiplier based on weather and holidays
        const multiplierInfo = pricingStrategy.calculateSurgeMultiplier({
            timeOfDay: new Date().getHours(),
            isWeekend: [0, 6].includes(new Date().getDay()),
            isHoliday,
            weatherCondition,
            demandRatio: 1 // Baseline demand
        });

        const result = this.calculateCarpoolFare({
            distanceM: distanceMeters,
            driverTip: 0
        });

        const surgedFare = Math.round(result.farePerSeatDa * multiplierInfo);

        return {
            baseFareCentimes: CONFIG.BASE_DA * 100,
            surgeMultiplier: multiplierInfo,
            finalFareCentimes: surgedFare * 100,
            finalFareDA: surgedFare,
            breakdown: {
                baseFee: CONFIG.BASE_DA,
                distanceFee: Math.round((distanceMeters / 1000) * CONFIG.PER_KM_DA),
                timeFee: 0,
                subtotal: result.baseFareDa,
                surge: multiplierInfo,
                total: surgedFare,
                weatherCondition,
                isHoliday
            }
        };
    }

    /**
     * Legacy support for earnings calculation.
     */
    static calculateEarnings(finalFareCentimes) {
        const finalFareDa = finalFareCentimes / 100;
        const platformFeeDa = finalFareDa * CONFIG.PLATFORM_FEE_RATE;
        const netAmountDa = finalFareDa - platformFeeDa;

        return {
            grossAmount: finalFareCentimes,
            platformFee: Math.round(platformFeeDa * 100),
            netAmount: Math.round(netAmountDa * 100),
        };
    }

    /**
     * Updated Carpooling Logic per User Request
     */
    static calculateCarpoolFare({
        distanceM,
        driverTip = 0,               // 0 to 0.10
        driverSharePct = 0.88,       // RohWinBghit takes 12%
        vehicleCondition = "bon",
        fuelType = "essence_sans_plomb",
    }) {
        const dKm = distanceM / 1000;

        // 1. Base cost calculation divided by 4 seats
        const totalCost = CONFIG.BASE_DA + (dKm * CONFIG.PER_KM_DA);
        const baseFare = Math.max(totalCost / CONFIG.SEATS, CONFIG.MIN_FARE_DA);

        // 2. Tip driver (canned at 10%)
        const tip = Math.min(Math.max(driverTip, 0), CONFIG.DRIVER_TIP_MAX);
        const farePerSeat = Math.round(baseFare * (1 + tip));

        // 3. Revenue calculation based on fixed capacity (4)
        const totalRevenue = farePerSeat * CONFIG.SEATS;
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
            farePerSeatDa: farePerSeat,           // Show to passenger
            baseFareDa: Math.round(baseFare),     // Reference base price
            driverTipPct: `+${Math.round(tip * 100)}%`,
            totalRevenueDa: totalRevenue,
            platformFeeDa,
            driverGrossDa,
            fuelCostDa,
            driverNetDa,
            savingVsTaxiDa,  // positif = moins cher que taxi
        };
    }

    static formatDA(centimes) {
        return `${(centimes / 100).toFixed(0)} DA`;
    }
}

module.exports = FareService;
