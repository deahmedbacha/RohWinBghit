/**
 * Rate limiters for sensitive endpoints.
 *
 * Counters live in Redis so that every API instance shares them; if Redis is
 * unreachable they fall back to per-process memory rather than disappearing.
 */

'use strict';

const rateLimit = require('express-rate-limit');
const redis = require('../config/redis');
const { normalizePhone } = require('../utils/phone.util');

const isTest = process.env.NODE_ENV === 'test';
const isDev = process.env.NODE_ENV === 'development';

class RedisRateLimitStore {
    constructor(prefix) {
        this.prefix = `rl:${prefix}:`;
        this.memory = new Map(); // key → { hits, resetAt }
    }

    init({ windowMs }) {
        this.windowMs = windowMs;
    }

    _memoryIncrement(key) {
        const now = Date.now();
        let entry = this.memory.get(key);
        if (!entry || entry.resetAt <= now) {
            if (this.memory.size > 10000) {
                for (const [k, v] of this.memory) if (v.resetAt <= now) this.memory.delete(k);
            }
            entry = { hits: 0, resetAt: now + this.windowMs };
            this.memory.set(key, entry);
        }
        entry.hits += 1;
        return { totalHits: entry.hits, resetTime: new Date(entry.resetAt) };
    }

    async increment(key) {
        const redisKey = this.prefix + key;
        try {
            // SET NX PX opens the window and INCR keeps its TTL: the counter
            // can never be left without an expiry.
            const replies = await redis.multi()
                .set(redisKey, '0', 'PX', this.windowMs, 'NX')
                .incr(redisKey)
                .pttl(redisKey)
                .exec();
            const failed = replies.find(([err]) => err);
            if (failed) throw failed[0];
            const ttl = replies[2][1] > 0 ? replies[2][1] : this.windowMs;
            return { totalHits: replies[1][1], resetTime: new Date(Date.now() + ttl) };
        } catch {
            return this._memoryIncrement(key);
        }
    }

    async decrement(key) {
        const entry = this.memory.get(key);
        if (entry && entry.hits > 0) entry.hits -= 1;
        try {
            await redis.decr(this.prefix + key);
        } catch { /* best-effort */ }
    }

    async resetKey(key) {
        this.memory.delete(key);
        try {
            await redis.del(this.prefix + key);
        } catch { /* best-effort */ }
    }
}

/**
 * @param {Object} options
 * @param {string} options.name      unique counter namespace
 * @param {number} options.windowMs
 * @param {number} options.max       limit outside tests
 * @param {number} [options.testMax] limit under NODE_ENV=test (default: effectively off)
 * @param {(req) => string} options.key
 * @param {string} options.message
 */
function createLimiter({ name, windowMs, max, testMax = 100000, key, message }) {
    return rateLimit({
        windowMs,
        max: isTest ? testMax : max,
        standardHeaders: true,
        legacyHeaders: false,
        store: new RedisRateLimitStore(name),
        keyGenerator: key,
        skip: () => isDev, // local development only
        message: { success: false, message },
    });
}

const MINUTES = 60 * 1000;
const byIp = (req) => req.ip;
const byIdentifier = (field) => (req) => {
    const raw = req.body?.[field];
    return typeof raw === 'string' && raw.trim() ? raw.trim().toLowerCase() : `ip:${req.ip}`;
};
const byPhone = (field) => (req) => normalizePhone(req.body?.[field]) || `ip:${req.ip}`;
const byUser = (req) => req.user?.userId || `ip:${req.ip}`;

/** Per-IP + per-phone limiter pair for OTP endpoints. Mount AFTER validation. */
function otpLimiter(name, field = 'phone') {
    const message = 'Trop de tentatives OTP. Veuillez réessayer plus tard.';
    return [
        createLimiter({ name: `otp:${name}:ip`, windowMs: 10 * MINUTES, max: 20, key: byIp, message }),
        createLimiter({ name: `otp:${name}:phone`, windowMs: 10 * MINUTES, max: 5, testMax: 3, key: byPhone(field), message }),
    ];
}

/**
 * Credential endpoints: 10 tries / 15 min for one account from one IP, plus a
 * wider per-IP cap against password spraying. The per-IP cap is deliberately
 * higher because mobile carriers put many subscribers behind a single address.
 */
function credentialLimiter(name, field = 'email') {
    const message = 'Trop de tentatives. Veuillez réessayer dans 15 minutes.';
    const account = byIdentifier(field);
    return [
        createLimiter({ name: `${name}:ip`, windowMs: 15 * MINUTES, max: 50, key: byIp, message }),
        createLimiter({ name: `${name}:id`, windowMs: 15 * MINUTES, max: 10, key: (req) => `${req.ip}|${account(req)}`, message }),
    ];
}

/** Public endpoints without an account to key on. Mind shared carrier addresses. */
function ipLimiter(name, { max }) {
    return createLimiter({
        name: `${name}:ip`, windowMs: 15 * MINUTES, max, key: byIp,
        message: 'Trop de tentatives. Veuillez réessayer dans 15 minutes.',
    });
}

/** Authenticated endpoints that are guessable (codes) or costly (paid APIs). */
function userActionLimiter(name, { max = 10, ipMax = 50 } = {}) {
    const message = 'Trop de requêtes. Veuillez réessayer dans quelques minutes.';
    return [
        createLimiter({ name: `${name}:ip`, windowMs: 15 * MINUTES, max: ipMax, key: byIp, message }),
        createLimiter({ name: `${name}:user`, windowMs: 15 * MINUTES, max, key: byUser, message }),
    ];
}

module.exports = {
    RedisRateLimitStore,
    createLimiter,
    otpLimiter,
    credentialLimiter,
    ipLimiter,
    userActionLimiter,
};
