/**
 * Redis Client Configuration
 *
 * Uses ioredis for full-featured Redis support:
 *   - GEOSEARCH (geospatial queries)
 *   - Pipeline (batch commands)
 *   - Pub/Sub (optional — for multi-node WebSocket broadcast)
 *
 * Environment variables:
 *   REDIS_URL      — e.g. redis://localhost:6379 or redis://:password@host:6379
 *   REDIS_PASSWORD — optional if not embedded in URL
 */

'use strict';

const Redis = require('ioredis');
const logger = require('./logger');

let redisClient = null;

function createRedisClient() {
    const client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
        password: process.env.REDIS_PASSWORD || undefined,
        retryStrategy(times) {
            // Exponential backoff: 100ms → 200ms → 400ms ... max 3s
            const delay = Math.min(100 * Math.pow(2, times), 3000);
            logger.warn(`[Redis] Reconnecting in ${delay}ms (attempt #${times})`);
            return delay;
        },
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        lazyConnect: false,
        enableOfflineQueue: false,
    });

    client.on('connect', () => logger.info('[Redis] Connected'));
    client.on('ready', () => logger.info('[Redis] Ready'));
    client.on('error', (err) => logger.error('[Redis] Error', { error: err.message }));
    client.on('close', () => logger.warn('[Redis] Connection closed'));
    client.on('reconnecting', () => logger.warn('[Redis] Reconnecting...'));

    return client;
}

// Singleton — reuse the same client across the app
if (!redisClient) {
    if (process.env.NODE_ENV === 'test') {
        const RedisMock = require('ioredis-mock');
        redisClient = new RedisMock();
    } else {
        redisClient = createRedisClient();
    }
}

module.exports = redisClient;
