'use strict';

class DynamicPricingStrategy {
    calculateSurgeMultiplier({ timeOfDay, isWeekend, isHoliday, weatherCondition, demandRatio }) {
        let multiplier = 1.0;
        
        // 1. Time of Day (Rush Hours)
        // Morning Rush: 7 AM - 9 AM (+0.4)
        if (timeOfDay >= 7 && timeOfDay <= 9) multiplier += 0.4;
        // Evening Rush: 4 PM - 7 PM (+0.3)
        else if (timeOfDay >= 16 && timeOfDay <= 19) multiplier += 0.3;

        // 2. Calendar Factors
        if (isHoliday) multiplier += 0.15;
        else if (isWeekend) multiplier += 0.1;
        
        // 3. Weather Factors
        if (weatherCondition === 'storm') multiplier += 0.15;
        else if (weatherCondition === 'rain') multiplier += 0.10;
        else if (weatherCondition === 'extreme_heat') multiplier += 0.05;
        
        // 4. Demand Ratio (Dynamic)
        if (demandRatio > 1) {
            multiplier += (demandRatio - 1) * 0.5;
        }
        
        return Math.min(Math.max(multiplier, 1.0), 3.0); // Cap between 1x and 3x
    }
}

module.exports = DynamicPricingStrategy;
