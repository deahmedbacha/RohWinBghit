const redisClient = require('../config/redis');
const { revokeUserSessions } = require('../utils/session.util');
const logger = require('../config/logger');

/**
 * Real-Time Fraud Detection Engine (Production Grade)
 * Handles telemetry spoofing, request spam, and smart decay.
 */
class FraudDetectionService {
    constructor(db) {
        this.db = db;
        // Constants
        this.EARTH_RADIUS_KM = 6371;
    }

    /**
     * Haversine formula to calculate accurate spherical distance
     */
    _calculateDistance(lat1, lon1, lat2, lon2) {
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
                Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return this.EARTH_RADIUS_KM * c;
    }

    /**
     * Increment flags directly and trigger suspension logic
     * Runs Smart Decay: -1 flag per 24h since last incident.
     */
    async addFraudFlags(userId, incrementAmount) {
        const user = await this.db('users').where({ id: userId }).select('fraud_flags', 'last_fraud_at', 'is_suspended').first();
        if (!user) return;

        let currentFlags = parseInt(user.fraud_flags || 0);

        // Apply decay
        if (user.last_fraud_at) {
            const daysSinceFraud = Math.floor((Date.now() - new Date(user.last_fraud_at).getTime()) / (1000 * 60 * 60 * 24));
            if (daysSinceFraud > 0) {
                currentFlags = Math.max(0, currentFlags - daysSinceFraud);
            }
        }

        const newFlags = Math.min(20, currentFlags + incrementAmount); // hard cap
        const updatePayload = {
            fraud_flags: newFlags,
            last_fraud_at: new Date()
        };

        // Determine sanctions
        if (newFlags >= 15 && !user.is_suspended) {
            updatePayload.is_suspended = true;
            await redisClient.set(`fraud:suspended:${userId}`, '1');
            logger.warn(`[FRAUD] User ${userId} HARD BANNED. Flags: ${newFlags}`);
        } else if (newFlags >= 10 && newFlags < 15) {
            // Apply 10 minute soft-ban (cooldown) in Redis
            await redisClient.set(`fraud:cooldown:${userId}`, '1', 'EX', 600);
            logger.warn(`[FRAUD] User ${userId} SOFT BANNED (10 mins). Flags: ${newFlags}`);
        } else if (newFlags >= 6) {
            logger.warn(`[FRAUD] User ${userId} Priority Reduced. Flags: ${newFlags}`);
        }

        await this.db('users').where({ id: userId }).update(updatePayload);
        if (updatePayload.is_suspended) {
            // A banned account must not keep its live tokens and sockets
            await revokeUserSessions(this.db, userId);
        }
        
        // If driver, trigger score recalculation
        try {
            const DriverScoreService = require('./driver-score.service');
            const scorer = new DriverScoreService(this.db);
            await scorer.updateDriverScore(userId);
        } catch (e) {
            // Ignore if passenger
        }
        
        return { newFlags, isSuspended: updatePayload.is_suspended || false };
    }

    /**
     * Check if user is currently soft-banned
     */
    async checkCooldown(userId) {
        const isCooldown = await redisClient.get(`fraud:cooldown:${userId}`);
        return !!isCooldown; // true if soft-banned
    }

    /**
     * 1. Check Telemetry (Speed / Jump)
     * Hooked into driver:location_update
     */
    async checkDriverTelemetry(driverId, currentLat, currentLng) {
        const now = Date.now();
        const key = `fraud:driver:${driverId}:last_loc`;
        const lastLocRaw = await redisClient.get(key);

        if (lastLocRaw) {
            const [lastLat, lastLng, lastTime] = lastLocRaw.split(',').map(Number);
            const timeDiffSec = (now - lastTime) / 1000;
            if (timeDiffSec > 0) {
                const distanceKm = this._calculateDistance(lastLat, lastLng, currentLat, currentLng);
                const speedKmh = (distanceKm / (timeDiffSec / 3600));

                let penalty = 0;

                // Teleport detection first (prioritized)
                if (distanceKm > 10 && timeDiffSec < 60) {
                    penalty = 3; // Fraud
                } else if (distanceKm > 5 && timeDiffSec < 30) {
                    penalty = 2; // Suspicious
                } 
                // Speed detection
                else if (speedKmh > 180) {
                    penalty = 2; // Fraud
                } else if (speedKmh > 140) {
                    penalty = 1; // Suspicious
                }

                if (penalty > 0) {
                    logger.info(`[FRAUD DETECTED] Driver ${driverId} anomalous telemetry: ${speedKmh.toFixed(1)}km/h, distance: ${distanceKm.toFixed(2)}km in ${timeDiffSec}s`);
                    await this.addFraudFlags(driverId, penalty);
                }
            }
        }

        // Always store current location state
        await redisClient.set(key, `${currentLat},${currentLng},${now}`, 'EX', 3600);
    }

    /**
     * 2. Check Passenger Spam (ZADD Sliding Window)
     * Hooked into passenger:ride:request
     */
    async checkPassengerSpam(passengerId) {
        const now = Date.now();
        const windowSec = 120; // 2 minutes
        const key = `fraud:pax:${passengerId}:requests`;

        // Add current timestamp
        await redisClient.zadd(key, now, `${now}-${Math.random()}`);

        // Remove elements older than 2 minutes
        await redisClient.zremrangebyscore(key, '-inf', now - (windowSec * 1000));

        // Count elements in current window
        const reqCount = await redisClient.zcard(key);
        await redisClient.expire(key, windowSec); // Clean up after window

        if (reqCount >= 10) {
            // SPAM Fraud + 3 flags
            logger.info(`[FRAUD SPAM] Passenger ${passengerId} made ${reqCount} requests inside 2 mins. HARD FLAG.`);
            await this.addFraudFlags(passengerId, 3);
            return { blocked: true, reason: "Too many requests. Temporary cooldown active." };
        } else if (reqCount >= 5) {
            // Suspicious + 1 flag
            logger.info(`[FRAUD SPAM] Passenger ${passengerId} made ${reqCount} requests inside 2 mins. WARNING.`);
            await this.addFraudFlags(passengerId, 1);
        }

        return { blocked: false };
    }
}

module.exports = FraudDetectionService;
