const ngeohash = require('ngeohash');
const redisClient = require('../config/redis');
const logger = require('../config/logger');

/**
 * Real-Time Demand Heatmap Service
 * Clusters massive volumes of passenger requests via GeoHash and caches JSON for O(1) reads.
 */
class HeatmapService {
    
    /**
     * Injected from Sockets when Passenger requests ride.
     * Maps perfectly to 1 user = 1 point securely.
     */
    static async recordRequest(userId, lat, lng) {
        const now = Date.now();
        // Sliding window tracking
        await redisClient.zadd('heatmap:requests:ts', now, userId);
        // Location mapping (Prevents GPS Jitter duplicates)
        await redisClient.hset('heatmap:locs', userId, `${lat}:${lng}`);
    }

    /**
     * O(1) Driver read.
     */
    static async getHeatZones() {
        const result = await redisClient.get('heatmap:cached_result');
        if (!result) return [];
        try {
            return JSON.parse(result);
        } catch (e) {
            return [];
        }
    }

    /**
     * Executes asynchronously in the background. Does not block the main Event Loop for drivers.
     */
    static async computeHeatmap() {
        const now = Date.now();
        const cutoff = now - (15 * 60 * 1000); // 15 minutes

        try {
            // 1. Clean expired
            await redisClient.zremrangebyscore('heatmap:requests:ts', '-inf', cutoff);

            // 2. Fetch active requests
            const activeUserIds = await redisClient.zrange('heatmap:requests:ts', 0, -1);
            if (activeUserIds.length === 0) {
                await redisClient.set('heatmap:cached_result', '[]', 'EX', 35);
                return;
            }

            // 3. Fetch coordinates
            const locs = await redisClient.hmget('heatmap:locs', ...activeUserIds);

            // 4. Group via GeoHash (Level 5 ~ 4.9km x 4.9km precision in Equator, fine for routing)
            const clusters = {};

            for (let i = 0; i < locs.length; i++) {
                if (!locs[i]) continue;
                const [latStr, lngStr] = locs[i].split(':');
                const lat = parseFloat(latStr);
                const lng = parseFloat(lngStr);

                const hash = ngeohash.encode(lat, lng, 5);
                if (!clusters[hash]) {
                    clusters[hash] = { count: 0, lat: 0, lng: 0 };
                }
                
                // Keep rolling average center
                const currCount = clusters[hash].count;
                clusters[hash].lat = ((clusters[hash].lat * currCount) + lat) / (currCount + 1);
                clusters[hash].lng = ((clusters[hash].lng * currCount) + lng) / (currCount + 1);
                clusters[hash].count++;
            }

            // 5. Compute Heat Score & Map to Output
            const zones = Object.keys(clusters).map(hash => {
                const cluster = clusters[hash];
                // log(count + 1) * 40 ensures 5 requests -> ~30 points. 20 requests -> ~50 points.
                // Adjusted curve to be very generous starting at 2 requests.
                const heatScore = Math.min(100, Math.round(Math.log10(cluster.count + 1) * 80)); 
                return {
                    hash,
                    lat: cluster.lat,
                    lng: cluster.lng,
                    demand_count: cluster.count,
                    heat_score: heatScore
                };
            });

            // Optional Output Filtration (Reduce UI noise)
            const filteredZones = zones
                .filter(z => z.demand_count >= 1 && z.heat_score >= 10)
                .sort((a, b) => b.heat_score - a.heat_score)
                .slice(0, 20); // Top 20 Hot Zones Only

            // 6. Push to JSON Cache
            await redisClient.set('heatmap:cached_result', JSON.stringify(filteredZones), 'EX', 35);

        } catch (error) {
            logger.error('[HEATMAP WORKER] Compute Error', { error: error.message, stack: error.stack });
        }
    }

    /**
     * Background interval trigger
     */
    static startBackgroundWorker() {
        // Only one Node should realistically run this, but locking is used.
        setInterval(async () => {
            // Simple non-blocking Redis Lock so multiple docker instances don't collide
            const locked = await redisClient.set('heatmap:worker_lock', '1', 'NX', 'PX', 20000);
            if (locked) {
                await this.computeHeatmap();
            }
        }, 15000); // Compute every 15 seconds to ensure fluid updates
        logger.info('[Heatmap Worker] Started asynchronous computation cluster (15s ticks).');
    }
}

module.exports = HeatmapService;
