const { TokenBlacklist } = require('../src/utils/token-blacklist');

// Mock ioredis
jest.mock('ioredis', () => {
    return jest.fn().mockImplementation(() => {
        return {
            connect: jest.fn().mockResolvedValue(),
            on: jest.fn(),
            set: jest.fn().mockResolvedValue('OK'),
            exists: jest.fn().mockResolvedValue(1),
            keys: jest.fn().mockResolvedValue(['bl:token1', 'bl:token2']),
            quit: jest.fn().mockResolvedValue()
        };
    });
});

describe('TokenBlacklist Utility', () => {
    let blacklist;

    beforeEach(() => {
        // Force NODE_ENV to something else to trigger Redis init
        const oldEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = 'development';
        process.env.REDIS_URL = 'redis://localhost:6379';
        
        blacklist = new TokenBlacklist();
        
        process.env.NODE_ENV = oldEnv;
    });

    afterEach(async () => {
        await blacklist.disconnect();
    });

    test('should add and check for blacklisted tokens via Redis mock', async () => {
        const token = 'redis-token';
        await blacklist.add(token, 10);
        expect(blacklist.redis.set).toHaveBeenCalled();
        
        const exists = await blacklist.has(token);
        expect(exists).toBe(true);
        expect(blacklist.redis.exists).toHaveBeenCalled();
    });

    test('should fallback to memory if Redis set fails', async () => {
        blacklist.redis.set.mockRejectedValueOnce(new Error('Redis failed'));
        const token = 'fallback-token';
        
        await blacklist.add(token, 10);
        expect(blacklist.fallbackSet.has(token)).toBe(true);
    });

    test('should report size from Redis', async () => {
        const size = await blacklist.size();
        expect(size).toBe(2);
        expect(blacklist.redis.keys).toHaveBeenCalled();
    });

    test('should handle invalid or zero TTL gracefully', async () => {
        blacklist.redis.exists.mockResolvedValueOnce(0);
        const token = 'invalid-ttl';
        await blacklist.add(token, 0);
        expect(await blacklist.has(token)).toBe(false);
    });
});
