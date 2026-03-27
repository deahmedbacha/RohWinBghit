'use strict';

class DynamicPricingStrategy {
    calculateSurgeMultiplier({ timeOfDay, isWeekend, isHoliday, weatherCondition, demandRatio }) {
        // Simple dummy implementation so testing can run
        let multiplier = 1.0;
        
        if (isHoliday) multiplier += 0.2;
        if (isWeekend) multiplier += 0.1;
        
        if (weatherCondition === 'rain') multiplier += 0.2;
        if (weatherCondition === 'storm') multiplier += 0.5;
        
        if (demandRatio > 1) {
            multiplier += (demandRatio - 1) * 0.5;
        }
        
        return Math.min(Math.max(multiplier, 1.0), 3.0); // Cap between 1x and 3x
    }
}

module.exports = DynamicPricingStrategy;
