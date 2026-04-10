/**
 * Token Blacklist — Redis-backed with in-memory fallback
 *
 * Production: REDIS_URL env var → ioredis connection
 * Development: automatic in-memory fallback (no Redis required)
 *
 * Interface:
 *   add(token, expirySeconds)  → void  (blacklists a JWT)
 *   has(token)                  → bool  (if blacklisted)
 */

class TokenBlacklist {
    constructor() {
        this.redis = null;
        this._failClosed = false;
        this.fallbackSet = new Set();
        this.fallbackTimers = new Map();
        this._initRedis();
    }

    _initRedis() {
        // En environnement de test, Redis n'est pas disponible — skip proprement
        if (process.env.NODE_ENV === 'test') {
            this.redis = null;
            return;
        }

        const redisUrl = process.env.REDIS_URL;
        if (!redisUrl) {
            console.log('[TokenBlacklist] No REDIS_URL — using in-memory fallback (NOT safe for multi-instance)');
            return;
        }

        try {
            const Redis = require('ioredis');
            this.redis = new Redis(redisUrl, {
                maxRetriesPerRequest: 3,
                retryStrategy: (times) => {
                    if (times > 5) {
                        console.error('[TokenBlacklist] Redis retry limit reached — falling back to memory');
                        this.redis = null;
                        return null;              // stop retrying
                    }
                    return Math.min(times * 200, 2000);
                },
                lazyConnect: true,            // don't crash on import
            });

            this.redis.connect().catch((err) => {
                console.error('[TokenBlacklist] Redis connection failed:', err.message);
                if (process.env.NODE_ENV === 'production') {
                    console.error('[TokenBlacklist] Redis unavailable — FAIL CLOSED');
                    this._failClosed = true;
                } else {
                    console.warn('[TokenBlacklist] Redis unavailable — in-memory fallback (dev only)');
                    this.redis = null;
                }
            });

            this.redis.on('error', (err) => {
                console.error('[TokenBlacklist] Redis error:', err.message);
                if (process.env.NODE_ENV === 'production') {
                    console.error('[TokenBlacklist] Redis unavailable — FAIL CLOSED');
                    this._failClosed = true;
                } else {
                    console.warn('[TokenBlacklist] Redis unavailable — in-memory fallback (dev only)');
                    this.redis = null;
                }
            });

            this.redis.on('connect', () => {
                console.log('[TokenBlacklist] Redis connected ✓');
            });
        } catch (err) {
            console.error('[TokenBlacklist] ioredis init error:', err.message);
            this.redis = null;
        }
    }

    /**
     * Blacklist a token.
     * @param {string} token   JWT to blacklist
     * @param {number} expirySeconds  TTL in seconds (default: 15 min)
     */
    async add(token, expirySeconds = 900) {
        const ttl = Math.ceil(expirySeconds);
        if (ttl <= 0) return;

        if (this.redis) {
            try {
                await this.redis.set(`bl:${token}`, '1', 'EX', ttl);
                return;
            } catch {
                // fall through to memory
            }
        }

        // In-memory fallback
        this.fallbackSet.add(token);
        const timerId = setTimeout(() => {
            this.fallbackSet.delete(token);
            this.fallbackTimers.delete(token);
        }, ttl * 1000);
        timerId.unref?.();               // don't keep process alive
        this.fallbackTimers.set(token, timerId);
    }

    /**
     * Check if a token is blacklisted.
     * @param {string} token
     * @returns {boolean}
     */
    async has(token) {
        if (this._failClosed) return true; // treat all tokens as blacklisted — fail closed
        if (this.redis) {
            try {
                const exists = await this.redis.exists(`bl:${token}`);
                return exists === 1;
            } catch {
                if (process.env.NODE_ENV === 'production') return true; // fail closed on Redis error
            }
        }
        return this.fallbackSet ? this.fallbackSet.has(token) : false;
    }

    /** Number of blacklisted tokens (monitoring). */
    async size() {
        if (this.redis) {
            try {
                const keys = await this.redis.keys('bl:*');
                return keys.length;
            } catch {
                // fall through
            }
        }
        return this.fallbackSet.size;
    }

    /** Graceful shutdown. */
    async disconnect() {
        if (this.redis) {
            await this.redis.quit();
        }
        for (const t of this.fallbackTimers.values()) clearTimeout(t);
        this.fallbackTimers.clear();
        this.fallbackSet.clear();
    }
}

// Export class for testability and instance as default
module.exports = new TokenBlacklist();
module.exports.TokenBlacklist = TokenBlacklist;
