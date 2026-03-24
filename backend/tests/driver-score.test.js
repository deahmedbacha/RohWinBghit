const DriverScoreService = require('../src/services/driver-score.service');

describe('Driver Scoring Engine', () => {
    let scoringService;

    beforeEach(() => {
        scoringService = new DriverScoreService({}); // Mock DB
    });

    test('driver with many cancellations should have low score', () => {
        const driver = {
            completed_rides: 10,
            accepted_rides: 50,
            cancelled_rides: 40,
            avg_rating: 5,
            fraud_flags: 0,
            average_response_time_sec: 5,
            last_active_at: new Date()
        };

        const score = scoringService.calculateScore(driver);

        // Completion Rate: 10/50 = 0.2 -> 0.2 * 35 = 7
        // Cancellation Rate: 40/50 = 0.8 -> (1 - 0.8)*25 = 5
        // Rating: 5 stars -> 1.0 * 20 = 20
        // Response: 5s -> 1.0 * 5 = 5
        // Activity: today -> 1.0 * 10 = 10
        // Fraud: 0 -> 5
        // Total = 7 + 5 + 20 + 5 + 10 + 5 = 52
        
        expect(score).toBeLessThan(55); // Based on weights
    });

    test('fraud dramatically reduces score', () => {
        const driver = {
            completed_rides: 100,
            accepted_rides: 100,
            cancelled_rides: 0,
            avg_rating: 5,
            fraud_flags: 3, // Each flag costs 1.5, max 5 points lost
            average_response_time_sec: 5,
            last_active_at: new Date()
        };

        const rawScore = scoringService.calculateScore({ ...driver, fraud_flags: 0 });
        const flaggedScore = scoringService.calculateScore(driver);

        expect(flaggedScore).toBeLessThan(rawScore);
        expect(flaggedScore).toBeCloseTo(95.5); // Lost 4.5 pts
    });

    test('perfect driver maxes at 100', () => {
        const score = scoringService.calculateScore({
            completed_rides: 500,
            accepted_rides: 500,
            cancelled_rides: 0,
            avg_rating: 5.0,
            fraud_flags: 0,
            average_response_time_sec: 5,
            last_active_at: new Date()
        });
        
        expect(score).toBeCloseTo(100);
    });

    test('zero accepted rides protects against NaN and divides correctly', () => {
        const score = scoringService.calculateScore({
            completed_rides: 0,
            accepted_rides: 0,
            cancelled_rides: 0,
            avg_rating: 5.0,
            fraud_flags: 0,
            average_response_time_sec: 5,
            last_active_at: new Date()
        });
        
        // Completion: 1 * 35 = 35
        // Cancellation: 0 / 0 handled as 0 penalty = 25
        expect(score).toBeCloseTo(100);
    });
});
