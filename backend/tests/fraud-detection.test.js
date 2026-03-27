const redisMock = require('../src/config/redis');
const FraudDetectionService = require('../src/services/fraud-detection.service');

// Wrap redis methods in spies
jest.spyOn(redisMock, 'get');
jest.spyOn(redisMock, 'set');
jest.spyOn(redisMock, 'zadd');
jest.spyOn(redisMock, 'zremrangebyscore');
jest.spyOn(redisMock, 'zcard');
jest.spyOn(redisMock, 'expire');

describe('Fraud Detection System', () => {
    let fraudService;
    let mockDb;

    beforeEach(() => {
        jest.clearAllMocks();
        mockDb = jest.fn((table) => {
            if (table === 'users') {
                return {
                    where: jest.fn().mockReturnThis(),
                    select: jest.fn().mockReturnThis(),
                    first: jest.fn().mockResolvedValue({ id: 'u1', fraud_flags: 0, is_suspended: false }),
                    update: jest.fn().mockResolvedValue(1),
                    increment: jest.fn().mockResolvedValue(1)
                };
            }
            return {
                where: jest.fn().mockReturnThis(),
                select: jest.fn().mockReturnThis(),
                first: jest.fn().mockResolvedValue({}),
                update: jest.fn().mockResolvedValue(1),
                increment: jest.fn().mockResolvedValue(1)
            };
        });
        fraudService = new FraudDetectionService(mockDb);
    });

    test('GPS Drift (small jumps) are safe', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        
        const startLat = 36.7538;
        const startLng = 3.0588;
        const currentLat = 36.7540;
        const currentLng = 3.0590;
        
        redisMock.get.mockResolvedValueOnce(`${startLat},${startLng},${Date.now() - 10000}`);
        
        await fraudService.checkDriverTelemetry('driver1', currentLat, currentLng);
        expect(spyAdd).not.toHaveBeenCalled();
    });

    test('Highway driver (120km/h) is safe', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        
        const distKm = 3;
        const timeSec = 90;
        
        jest.spyOn(fraudService, '_calculateDistance').mockReturnValue(distKm);
        redisMock.get.mockResolvedValueOnce(`36.75,3.05,${Date.now() - (timeSec * 1000)}`);
        
        await fraudService.checkDriverTelemetry('driver1', 36.75, 3.05);
        expect(spyAdd).not.toHaveBeenCalled();
    });

    test('Suspicious Speed (>140km/h) triggers Warning (+1)', async () => {
        const spyAdd = jest.spyOn(fraudService, 'addFraudFlags');
        const distKm = 5;
        const timeSec = 110; 
        
        jest.spyOn(fraudService, '_calculateDistance').mockReturnValue(distKm);
        redisMock.get.mockResolvedValueOnce(`0,0,${Date.now() - (timeSec * 1000)}`);
        
        await fraudService.checkDriverTelemetry('driver1', 1, 1);
        expect(spyAdd).toHaveBeenCalledWith('driver1', 1); 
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
