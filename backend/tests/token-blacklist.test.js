const { TokenBlacklist } = require('../src/utils/token-blacklist');

// Mock ioredis
jest.mock('ioredis', () => {
    return jest.fn().mockImplementation(() => {
        return {
            connect: jest.fn().mockResolvedValue(),
            on: jest.fn(),
            set: jest.fn().mockResolvedValue('OK'),
            exists: jest.fn().mockResolvedValue(1),
            scan: jest.fn()
                .mockResolvedValueOnce(['7', ['bl:token1']])
                .mockResolvedValueOnce(['0', ['bl:token2']]),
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
        // The raw JWT never reaches Redis
        expect(blacklist.redis.set.mock.calls[0][0]).toMatch(/^bl:[0-9a-f]{64}$/);
        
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
        expect(blacklist.redis.scan).toHaveBeenCalledTimes(2);
    });

    test('should handle invalid or zero TTL gracefully', async () => {
        blacklist.redis.exists.mockResolvedValueOnce(0);
        const token = 'invalid-ttl';
        await blacklist.add(token, 0);
        expect(await blacklist.has(token)).toBe(false);
    });

    describe('production', () => {
        const env = { ...process.env };
        afterEach(() => { process.env = { ...env }; });

        test('refuses to start without REDIS_URL', () => {
            process.env.NODE_ENV = 'production';
            delete process.env.REDIS_URL;
            expect(() => new TokenBlacklist()).toThrow('REDIS_URL');
        });

        test('fails closed during a Redis outage and recovers on ready', async () => {
            process.env.NODE_ENV = 'production';
            process.env.REDIS_URL = 'redis://localhost:6379';
            const bl = new TokenBlacklist();
            bl.redis.exists.mockResolvedValue(0);
            const handler = (name) => bl.redis.on.mock.calls.find(([event]) => event === name)[1];

            handler('error')(new Error('ECONNRESET'));
            expect(await bl.has('t')).toBe(true);
            expect(await bl.consume('t', 10)).toBe(false);

            handler('ready')();
            expect(await bl.has('t')).toBe(false);
        });
    });
});
