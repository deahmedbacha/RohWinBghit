/**
 * Surge Pricing Service
 *
 * Computes the active surge multiplier using a two-layer approach:
 *
 *   Layer 1 — Redis cache (60s TTL): fastest path, set by the surge worker
 *   Layer 2 — DB rules: admin-defined calendar rules (Eid, holidays, etc.)
 *   Layer 3 — Default: 1.0 (no surge)
 *
 * Used by both:
 *   - matching.service.js  (at ride request time)
 *   - surge-worker.js      (every 60s — writes to Redis cache)
 */

'use strict';

const redis = require('../config/redis');
const logger = require('../config/logger');

// Demand-based surge thresholds
const THRESHOLDS = [
    { demand: 3.0, multiplier: 3.00 },   // Very high demand — cap
    { demand: 2.0, multiplier: 2.00 },   // High demand
    { demand: 1.5, multiplier: 1.50 },   // Moderate demand
    { demand: 1.0, multiplier: 1.00 },   // Normal
];

const SURGE_CACHE_KEY = 'rwb:surge:global';
const DRIVER_GEO_KEY = 'rwb:driver:loc';
const DEMAND_COUNTER_KEY = 'rwb:zone:global:demand';
const MAX_SURGE = 3.00;

class SurgeService {
    /**
     * Get the current surge multiplier.
     * Checks Redis cache first, then DB rules, then defaults to 1.0.
     *
     * @param {Object} db  - Knex instance
     * @param {string} [wilayaCode] - Optional zone filter (future: per-city surge)
     * @returns {Promise<number>} the active surge multiplier
     */
    static async getMultiplier(db, wilayaCode = null) {
        // 1. Redis cache (set by the background worker every 60s)
        const cached = await redis.get(SURGE_CACHE_KEY);
        if (cached) return parseFloat(cached);

        // 2. DB calendar rules (Eid, holidays, etc.)
        const now = new Date();
        const rule = await db('surge_pricing_rules')
            .where({ is_active: true })
            .where('starts_at', '<=', now)
            .where('ends_at', '>=', now)
            .where(function () {
                this.whereNull('wilaya_code')
                    .orWhere('wilaya_code', wilayaCode);
            })
            .orderBy('multiplier', 'desc')  // highest rule wins
            .first();

        if (rule) {
            const multiplier = Math.min(parseFloat(rule.multiplier), MAX_SURGE);
            // Cache it briefly to avoid repeated DB hits
            await redis.set(SURGE_CACHE_KEY, multiplier.toFixed(2), 'EX', 60);
            return multiplier;
        }

        return 1.00;
    }

    /**
     * Called by the surge worker: compute demand-based multiplier and cache it.
     * demand_index = active_searches / max(online_drivers, 1)
     *
     * @param {Object} db - Knex instance
     * @returns {Promise<number>} computed multiplier
     */
    static async recomputeAndCache(db) {
        // Count active ride searches in DB
        const [{ count: activeSearches }] = await db('rides')
            .where({ status: 'searching' })
            .count('id as count');

        // Count online drivers in Redis GEO set
        const onlineDrivers = await redis.zcard(DRIVER_GEO_KEY);

        const demandIndex = parseInt(activeSearches) / Math.max(parseInt(onlineDrivers), 1);

        // Determine multiplier from thresholds
        let multiplier = 1.00;
        for (const threshold of THRESHOLDS) {
            if (demandIndex >= threshold.demand) {
                multiplier = threshold.multiplier;
                break;
            }
        }

        // Check if a DB calendar rule overrides (take the higher value)
        const calendarMultiplier = await SurgeService.getMultiplier(db);
        multiplier = Math.max(multiplier, calendarMultiplier);
        multiplier = Math.min(multiplier, MAX_SURGE);

        // Write to Redis (60s TTL — worker refreshes every 60s)
        await redis.set(SURGE_CACHE_KEY, multiplier.toFixed(2), 'EX', 60);

        logger.info(
            `[Surge] demand=${demandIndex.toFixed(2)} (${activeSearches} searches / ${onlineDrivers} drivers) → ${multiplier}×`
        );

        return multiplier;
    }
}

module.exports = SurgeService;
