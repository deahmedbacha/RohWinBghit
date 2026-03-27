const HeatmapService = require('../src/services/heatmap.service');
const redisMock = require('../src/config/redis');
const ngeohash = require('ngeohash');

// Wrap redis methods in spies
jest.spyOn(redisMock, 'get');
jest.spyOn(redisMock, 'set');
jest.spyOn(redisMock, 'zadd');
jest.spyOn(redisMock, 'hset');
jest.spyOn(redisMock, 'zremrangebyscore');
jest.spyOn(redisMock, 'zrange');
jest.spyOn(redisMock, 'hmget');

describe('Demand Heatmap Engine', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('recordRequest successfully saves deduplicated point', async () => {
        await HeatmapService.recordRequest('userX', 36.75, 3.05);
        expect(redisMock.zadd).toHaveBeenCalledWith('heatmap:requests:ts', expect.any(Number), 'userX');
        expect(redisMock.hset).toHaveBeenCalledWith('heatmap:locs', 'userX', '36.75:3.05');
    });

    test('computeHeatmap successfully aggregates multiple points into one GeoHash cluster', async () => {
        // Return 5 mocked users
        redisMock.zrange.mockResolvedValueOnce(['u1', 'u2', 'u3', 'u4']);
        
        // Return locations very close to each other
        const loc1 = '36.7538:3.0588';
        const loc2 = '36.7540:3.0590';
        const loc3 = '36.7550:3.0600';
        const loc4 = '36.7560:3.0610';
        
        redisMock.hmget.mockResolvedValueOnce([loc1, loc2, loc3, loc4]);

        // Mock the SET command to intercept the JSON cache string
        let cachedResult = null;
        redisMock.set.mockImplementation((key, val) => {
            if (key === 'heatmap:cached_result') cachedResult = JSON.parse(val);
        });

        await HeatmapService.computeHeatmap();

        // Expired cleanup Should have run
        expect(redisMock.zremrangebyscore).toHaveBeenCalled();

        // Ensure 4 closely clustered points collapsed into exactly 1 hot zone bounding box
        expect(cachedResult).not.toBeNull();
        expect(cachedResult.length).toBe(1); 
        
        const zone = cachedResult[0];
        expect(zone.demand_count).toBe(4);
        expect(zone.heat_score).toBe(56); // Math.round(Math.log10(4 + 1) * 80) = 56
    });

    test('computeHeatmap handles empty states correctly', async () => {
        redisMock.zrange.mockResolvedValueOnce([]); 

        let cachedResultStr = null;
        redisMock.set.mockImplementation((key, val) => {
            if (key === 'heatmap:cached_result') cachedResultStr = val;
        });

        await HeatmapService.computeHeatmap();

        expect(cachedResultStr).toBe('[]');
        expect(redisMock.hmget).not.toHaveBeenCalled(); 
    });

    test('getHeatZones returns parsed array via O(1) fetch', async () => {
        const mockArray = [{ lat: 36, lng: 3, heat_score: 99 }];
        redisMock.get.mockResolvedValueOnce(JSON.stringify(mockArray));

        const result = await HeatmapService.getHeatZones();
        
        expect(result.length).toBe(1);
        expect(result[0].heat_score).toBe(99);
    });

    test('getHeatZones returns empty array if cache empty', async () => {
        redisMock.get.mockResolvedValueOnce(null);
        let result = await HeatmapService.getHeatZones();
        expect(result.length).toBe(0);

        // Also test invalid JSON bypass
        redisMock.get.mockResolvedValueOnce('INVALID-J$ON');
        result = await HeatmapService.getHeatZones();
        expect(result.length).toBe(0);
    });
});
