/**
 * Driver Score Calculator
 * Produces a stable, robust maximum 100-point score prioritizing
 * retention, anti-fraud, and cancellation velocity.
 */

class DriverScoreService {
    /**
     * @param {Object} db - Knex database connection
     */
    constructor(db) {
        this.db = db;
    }

    /**
     * Re-calculates and persists a driver's score.
     * @param {string} driverId
     */
    async updateDriverScore(driverId) {
        const driver = await this.db('users').where({ id: driverId }).first();
        if (!driver) return null;

        const newScore = this.calculateScore(driver);

        await this.db('users')
            .where({ id: driverId })
            .update({ driver_score: newScore });

        return newScore;
    }

    /**
     * Pure function to calculate score dynamically
     * @param {Object} driver - Raw database record for the user
     * @returns {number} Score (0 to 100)
     */
    calculateScore(driver) {
        // --- 1. Ride Completion Rate (35%) ---
        // Must protect from NaN via ZERO division
        const completionRatio = driver.accepted_rides > 0 
            ? Math.min(driver.completed_rides / driver.accepted_rides, 1.0) 
            : 1.0; 
        const completionScore = completionRatio * 35;

        // --- 2. Cancellation Rate (25%) ---
        // Lower is better. If cancelled > accepted (edge case), cap at 1.0.
        const cancellationRatio = driver.accepted_rides > 0
            ? Math.min(driver.cancelled_rides / driver.accepted_rides, 1.0)
            : 0;
        // Inverse score: 0 cancels = full 25 points
        const cancellationScore = (1.0 - cancellationRatio) * 25;

        // --- 3. User Ratings (20%) ---
        // Normalized from 1-5 scale -> 0-1 multiplier
        // rating_avg is either native or we fall back to 5.0
        const ratingAvg = parseFloat(driver.rating_avg || driver.avg_rating || 5.0);
        const ratingNorm = Math.max(0, (ratingAvg - 1) / 4); // 5 gets 1.0, 1 gets 0
        const ratingScore = ratingNorm * 20;

        // --- 4. Response Time (5%) ---
        // Simple predictable mapping based on PRO advice
        const rt = driver.average_response_time_sec || 5;
        let rtMultiplier = 0.1;
        if (rt < 10) rtMultiplier = 1.0;
        else if (rt < 30) rtMultiplier = 0.7;
        else if (rt < 60) rtMultiplier = 0.4;
        
        const responseScore = rtMultiplier * 5;

        // --- 5. Activity Level (10%) ---
        // Decay based on days since last active
        const MS_PER_DAY = 1000 * 60 * 60 * 24;
        const lastActive = driver.last_active_at ? new Date(driver.last_active_at) : new Date();
        const daysInactive = Math.max(0, (Date.now() - lastActive) / MS_PER_DAY);
        
        // Active within 3 days = 1.0. Decays completely by 30 days.
        const activityMultiplier = daysInactive <= 3 ? 1.0 : Math.max(0, 1 - ((daysInactive - 3) / 27));
        const activityScore = activityMultiplier * 10;

        // --- 6. Fraud Signals (5%) ---
        // Make fraud hurt dramatically
        const fraudFlags = parseInt(driver.fraud_flags || 0);
        // Standard max: 5 points. Subtracts 1.5 per flag, maxes at 0.
        const fraudScore = Math.max(0, 5 - (fraudFlags * 1.5));

        // --- TOTAL SUM ---
        const total = completionScore + cancellationScore + ratingScore + responseScore + activityScore + fraudScore;
        
        // Ensure strictly bounded between 0 and 100
        return Math.max(0, Math.min(Math.round(total * 100) / 100, 100));
    }
}

module.exports = DriverScoreService;
