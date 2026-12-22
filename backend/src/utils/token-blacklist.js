/**
 * Token Blacklist — Redis-backed with in-memory fallback
 *
 * Production: REDIS_URL is mandatory; when Redis is unreachable the blacklist
 *             fails CLOSED (every token is treated as revoked) and recovers by
 *             itself as soon as the connection is ready again.
 * Development / test: automatic in-memory fallback (no Redis required)
 *
 * Only the SHA-256 of a token is stored: reading Redis never yields a usable JWT.
 *
 * Interface:
 *   add(token, expirySeconds)      → void  (blacklists a JWT)
 *   has(token)                     → bool  (is it blacklisted?)
 *   consume(token, expirySeconds)  → bool  (atomic single use: true the first time only)
 */

const crypto = require('crypto');
const logger = require('../config/logger');

const KEY_PREFIX = 'bl:';
const keyFor = (token) => KEY_PREFIX + crypto.createHash('sha256').update(String(token)).digest('hex');
const isProduction = () => process.env.NODE_ENV === 'production';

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
            if (isProduction()) {
                throw new Error('FATAL: REDIS_URL environment variable is required in production (token revocation)');
            }
            logger.info('[TokenBlacklist] No REDIS_URL — using in-memory fallback (NOT safe for multi-instance)');
            return;
        }

        const production = isProduction();
        const Redis = require('ioredis');
        const client = new Redis(redisUrl, {
            maxRetriesPerRequest: 3,
            retryStrategy: (times) => {
                // Production never gives up: a Redis blip must heal by itself.
                if (!production && times > 5) {
                    logger.error('[TokenBlacklist] Redis retry limit reached — falling back to memory');
                    this.redis = null;
                    return null;
                }
                return Math.min(times * 200, 2000);
            },
            lazyConnect: true,            // don't crash on import
        });
        this.redis = client;

        const onFailure = (label, err) => {
            logger.error(`[TokenBlacklist] ${label}`, { error: err.message });
            if (production) {
                this._failClosed = true;
            } else {
                logger.warn('[TokenBlacklist] Redis unavailable — in-memory fallback (dev only)');
                this.redis = null;
            }
        };

        client.on('error', (err) => onFailure('Redis error', err));
        client.on('ready', () => {
            // Connection (re)established: stop rejecting everyone.
            this._failClosed = false;
            this.redis = client;
            logger.info('[TokenBlacklist] Redis ready');
        });
        client.connect().catch((err) => onFailure('Redis connection failed', err));
    }

    /** False while Redis is down in production (every token is then refused). */
    isAvailable() {
        return !this._failClosed;
    }

    _addToMemory(token, ttl) {
        const previous = this.fallbackTimers.get(token);
        if (previous) clearTimeout(previous);
        this.fallbackSet.add(token);
        const timerId = setTimeout(() => {
            this.fallbackSet.delete(token);
            this.fallbackTimers.delete(token);
        }, Math.min(ttl * 1000, 2 ** 31 - 1));
        timerId.unref?.();               // don't keep process alive
        this.fallbackTimers.set(token, timerId);
    }

    /**
     * Blacklist a token.
     * @param {string} token   JWT to blacklist
     * @param {number} expirySeconds  TTL in seconds (default: 15 min)
     */
    async add(token, expirySeconds = 900) {
        const ttl = Math.ceil(expirySeconds);
        if (!token || ttl <= 0) return;

        if (this.redis) {
            try {
                await this.redis.set(keyFor(token), '1', 'EX', ttl);
                return;
            } catch (err) {
                // Keep the revocation effective on this instance at least
                logger.error('[TokenBlacklist] add failed, kept in memory', { error: err.message });
            }
        }
        this._addToMemory(token, ttl);
    }

    /**
     * Atomically mark a single-use token as spent.
     * @returns {Promise<boolean>} true if this call was the first use
     */
    async consume(token, expirySeconds = 900) {
        const ttl = Math.ceil(expirySeconds);
        if (!token || ttl <= 0 || this._failClosed) return false;
        if (this.fallbackSet.has(token)) return false;

        if (this.redis) {
            try {
                return (await this.redis.set(keyFor(token), '1', 'EX', ttl, 'NX')) === 'OK';
            } catch (err) {
                logger.error('[TokenBlacklist] consume failed', { error: err.message });
                if (isProduction()) return false; // fail closed
            }
        }
        this._addToMemory(token, ttl);
        return true;
    }

    /**
     * Check if a token is blacklisted.
     * @param {string} token
     * @returns {boolean}
     */
    async has(token) {
        if (this._failClosed) return true; // treat all tokens as blacklisted — fail closed
        if (this.fallbackSet.has(token)) return true;
        if (this.redis) {
            try {
                return (await this.redis.exists(keyFor(token))) === 1;
            } catch {
                if (isProduction()) return true; // fail closed on Redis error
            }
        }
        return false;
    }

    /** Number of blacklisted tokens (monitoring). SCAN never blocks Redis, unlike KEYS. */
    async size() {
        if (this.redis) {
            try {
                let cursor = '0';
                const keys = new Set();
                do {
                    const [next, batch] = await this.redis.scan(cursor, 'MATCH', `${KEY_PREFIX}*`, 'COUNT', 500);
                    cursor = next;
                    batch.forEach((k) => keys.add(k));
                } while (cursor !== '0');
                return keys.size;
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
