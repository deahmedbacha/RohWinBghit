/** When the database connection uses TLS, and when certificates are verified. */
const load = (env) => {
    const saved = process.env;
    process.env = { ...saved, DB_SSL: undefined, DB_SSL_REJECT_UNAUTHORIZED: undefined, ...env };
    for (const key of ['DB_SSL', 'DB_SSL_REJECT_UNAUTHORIZED']) if (!env[key]) delete process.env[key];
    let config;
    jest.isolateModules(() => { config = require('../../src/config/database'); });
    process.env = saved;
    return config.connection.ssl;
};

describe('Database TLS', () => {
    test('production uses TLS and verifies certificates by default', () => {
        expect(load({ NODE_ENV: 'production' })).toEqual({ rejectUnauthorized: true });
    });

    test('production without TLS needs an explicit DB_SSL=false', () => {
        expect(load({ NODE_ENV: 'production', DB_SSL: 'false' })).toBe(false);
    });

    test('development verifies certificates once TLS is on', () => {
        expect(load({ NODE_ENV: 'development' })).toBe(false);
        expect(load({ NODE_ENV: 'development', DB_SSL: 'true' })).toEqual({ rejectUnauthorized: true });
    });

    test('certificate checks are only skipped on request', () => {
        expect(load({ NODE_ENV: 'production', DB_SSL_REJECT_UNAUTHORIZED: 'false' })).toEqual({ rejectUnauthorized: false });
    });
});
