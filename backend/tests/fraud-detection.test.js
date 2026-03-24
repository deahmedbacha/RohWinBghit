const FraudDetectionService = require('../src/services/fraud-detection.service');

// Mock Redis global
jest.mock('../src/config/redis', () => ({
    get: jest.fn(),
    set: jest.fn(),
    zadd: jest.fn(),
    zremrangebyscore: jest.fn(),
    zcard: jest.fn(),
    expire: jest.fn()
}));

const redisMock = require('../src/config/redis');

describe('Fraud Detection System', () => {
    let fraudService;
    let mockDb;

    beforeEach(() => {
        jest.clearAllMocks();
        mockDb = jest.fn(() => ({
            where: jest.fn().mockReturnThis(),
            select: jest.fn().mockReturnThis(),
            first: jest.fn().mockResolvedValue({ id: 'u1', fraud_flags: 0, is_suspended: false }),
            update: jest.fn().mockResolvedValue(1)
        }));
        fraudService = new FraudDetectionService(mockDb);
    });

    // We can spy on addFraudFlags to check how many penalties are thrown
    test('GPS Drift (small jumps) are safe', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        
        // Algiers center
        const startLat = 36.7538;
        const startLng = 3.0588;
        
        // Slightly moved (like 50 meters)
        const currentLat = 36.7540;
        const currentLng = 3.0590;
        
        // Redis returns timestamp 10 seconds ago
        redisMock.get.mockResolvedValueOnce(`${startLat},${startLng},${Date.now() - 10000}`);
        
        await fraudService.checkDriverTelemetry('driver1', currentLat, currentLng);
        expect(spyAdd).not.toHaveBeenCalled();
    });

    test('Highway driver (120km/h) is safe', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        
        // 3km moved in 90 seconds (120km/h)
        const distKm = 3;
        const timeSec = 90;
        
        // Mock distance calculated by spoofing coordinates roughly equal to 3km
        jest.spyOn(fraudService, '_calculateDistance').mockReturnValue(distKm);

        redisMock.get.mockResolvedValueOnce(`36.75,3.05,${Date.now() - (timeSec * 1000)}`);
        
        await fraudService.checkDriverTelemetry('driver1', 36.76, 3.06);
        expect(spyAdd).not.toHaveBeenCalled();
    });

    test('Suspicious Speed (>140km/h) triggers Warning (+1)', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        const distKm = 5;
        const timeSec = 110; // ~163 km/h
        
        jest.spyOn(fraudService, '_calculateDistance').mockReturnValue(distKm);
        redisMock.get.mockResolvedValueOnce(`0,0,${Date.now() - (timeSec * 1000)}`);
        
        await fraudService.checkDriverTelemetry('driver1', 1, 1);
        expect(spyAdd).toHaveBeenCalledWith('driver1', 1); // 1 = suspicious speed
    });

    test('Teleportation Fraud (>10km in 10s) triggers Severe Flag (+3)', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        const distKm = 12;
        const timeSec = 10;
        
        jest.spyOn(fraudService, '_calculateDistance').mockReturnValue(distKm);
        redisMock.get.mockResolvedValueOnce(`0,0,${Date.now() - (timeSec * 1000)}`);
        
        await fraudService.checkDriverTelemetry('driver1', 1, 1);
        expect(spyAdd).toHaveBeenCalledWith('driver1', 3);
    });

    test('Passenger Spam Requests (>10) triggers Hard Flag and Blocking', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        redisMock.zcard.mockResolvedValueOnce(12);

        const result = await fraudService.checkPassengerSpam('pax1');

        expect(redisMock.zadd).toHaveBeenCalled();
        expect(spyAdd).toHaveBeenCalledWith('pax1', 3);
        expect(result.blocked).toBe(true);
    });

    test('Passenger Rapid Active (>5) triggers Warning only', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        redisMock.zcard.mockResolvedValueOnce(6);

        const result = await fraudService.checkPassengerSpam('pax1');

        expect(spyAdd).toHaveBeenCalledWith('pax1', 1);
        expect(result.blocked).toBe(false);
    });
});
