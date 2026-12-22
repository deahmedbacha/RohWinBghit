/**
 * Boot-time environment validation.
 *
 * Refuses to start the API with a configuration that would silently weaken
 * security, instead of failing (or being exploited) later at runtime.
 */

'use strict';

const MIN_SECRET_LENGTH = 32;

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {string[]} human-readable problems (empty when the env is safe)
 */
function collectEnvProblems(env = process.env) {
    const problems = [];
    if (env.NODE_ENV === 'test') return problems;

    if ((env.JWT_SECRET || '').length < MIN_SECRET_LENGTH) {
        problems.push(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
    }
    if ((env.JWT_REFRESH_SECRET || '').length < MIN_SECRET_LENGTH) {
        problems.push(`JWT_REFRESH_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
    }
    if (env.JWT_SECRET && env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
        problems.push('JWT_SECRET and JWT_REFRESH_SECRET must be different');
    }

    if (env.NODE_ENV === 'production') {
        if (env.OTP_BYPASS === 'true') {
            problems.push('OTP_BYPASS is not supported in production — remove it from the environment');
        }
        if (!env.REDIS_URL) {
            problems.push('REDIS_URL is required in production (token revocation, rate limiting)');
        }
        if (!(env.CORS_ORIGIN || '').split(',').some((o) => o.trim())) {
            problems.push('CORS_ORIGIN is required in production (comma-separated list of allowed web origins)');
        }
        if ((env.AI_INTERNAL_SECRET || '').length < MIN_SECRET_LENGTH) {
            problems.push(`AI_INTERNAL_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
        }
        if (env.MOCK_AI === 'true') {
            problems.push('MOCK_AI must not be enabled in production');
        }
    }
    return problems;
}

function assertSafeEnv(env = process.env) {
    const problems = collectEnvProblems(env);
    if (problems.length > 0) {
        throw new Error(`FATAL: unsafe configuration\n  - ${problems.join('\n  - ')}`);
    }
}

module.exports = { assertSafeEnv, collectEnvProblems, MIN_SECRET_LENGTH };
