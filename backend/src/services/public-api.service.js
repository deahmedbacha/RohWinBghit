const axios = require('axios');
const redis = require('../config/redis');
const logger = require('../config/logger');

class PublicApiService {
    /**
     * Helper to perform HTTP GET requests with retries
     */
    static async fetchWithRetry(url, params = {}, retries = 3) {
        for (let i = 0; i < retries; i++) {
            try {
                const response = await axios.get(url, { params, timeout: 5000 });
                return response.data;
            } catch (err) {
                if (i === retries - 1) throw err;
            }
        }
    }

    /**
     * Fetch weather data using Open-Meteo API
     * Caches result in Redis for 15 minutes
     * @param {number} lat 
     * @param {number} lon 
     */
    static async getWeather(lat, lon) {
        // Round to 2 decimals to improve cache hit rate (approx 1.1km grid)
        const cacheKey = `rwb:weather:${Number(lat).toFixed(2)}:${Number(lon).toFixed(2)}`;
        
        try {
            const cached = await redis.get(cacheKey);
            if (cached) return JSON.parse(cached);

            const data = await this.fetchWithRetry('https://api.open-meteo.com/v1/forecast', {
                latitude: lat,
                longitude: lon,
                current_weather: true, // gets temperature, windspeed, weathercode
            });

            // Parse WMO Weather interpretation codes
            // https://open-meteo.com/en/docs
            const wmo = data.current_weather?.weathercode || 0;
            let condition = 'clear';
            
            if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(wmo)) condition = 'rain'; // Rain
            else if ([71, 73, 75, 77, 85, 86].includes(wmo)) condition = 'snow'; // Snow
            else if ([95, 96, 99].includes(wmo)) condition = 'storm'; // Thunderstorm
            
            const temp = data.current_weather?.temperature || 20;
            if (temp > 40 && condition !== 'rain' && condition !== 'storm') {
                condition = 'extreme_heat';
            }

            const result = {
                temperature: temp,
                conditionCode: wmo,
                condition,
            };

            await redis.set(cacheKey, JSON.stringify(result), 'EX', 15 * 60); // 15 mins
            return result;
        } catch (err) {
            logger.error('[PublicAPI] Forecast error', { error: err.message });
            return { temperature: 25, condition: 'clear', fallback: true };
        }
    }

    /**
     * Geocoding via OSM Nominatim
     */
    static async getCoordinates(address) {
        const cacheKey = `rwb:geocode:${address.toLowerCase().trim()}`;
        
        try {
            const cached = await redis.get(cacheKey);
            if (cached) return JSON.parse(cached);

            // Strictly bounded to Algeria
            const data = await this.fetchWithRetry('https://nominatim.openstreetmap.org/search', {
                q: address,
                format: 'json',
                countrycodes: 'dz',
                limit: 1
            });

            if (!data || data.length === 0) {
                throw new Error('Address not found');
            }

            const result = {
                lat: parseFloat(data[0].lat),
                lng: parseFloat(data[0].lon),
                displayName: data[0].display_name
            };

            await redis.set(cacheKey, JSON.stringify(result), 'EX', 24 * 60 * 60); // 24 hours
            return result;
        } catch (err) {
            logger.error('[PublicAPI] Geocoding error', { error: err.message });
            throw err;
        }
    }

    /**
     * Mapbox Directions API for precise Distance & Duration
     */
    static async getRoute(startLat, startLng, endLat, endLng) {
        const cacheKey = `rwb:route:${startLat},${startLng}:${endLat},${endLng}`;
        
        try {
            const cached = await redis.get(cacheKey);
            if (cached) return JSON.parse(cached);

            const token = process.env.MAPBOX_TOKEN;
            if (!token) throw new Error('MAPBOX_TOKEN not configured');

            const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${startLng},${startLat};${endLng},${endLat}`;
            
            const data = await this.fetchWithRetry(url, {
                access_token: token,
                overview: 'false'
            });

            if (data.code !== 'Ok' || !data.routes?.length) {
                throw new Error('Route unavailable');
            }

            const result = {
                distanceMeters: Math.round(data.routes[0].distance),
                durationSeconds: Math.round(data.routes[0].duration),
            };

            await redis.set(cacheKey, JSON.stringify(result), 'EX', 60 * 60); // 1 hr cache
            return result;
        } catch (err) {
            logger.error('[PublicAPI] Route error', { error: err.message });
            throw err;
        }
    }

    /**
     * Retrieve Algerian Public Holidays
     * Caches in Redis to avoid hitting external APIs constantly
     */
    static async getHolidays(year) {
        const cacheKey = `rwb:holidays:${year}`;
        
        try {
            const cached = await redis.get(cacheKey);
            if (cached) return JSON.parse(cached);

            // In production, you would use a real holidays API.
            // Using Nager.Date as an example for DZ holidays
            const url = `https://date.nager.at/api/v3/PublicHolidays/${year}/DZ`;
            let holidaysData = [];

            try {
                holidaysData = await this.fetchWithRetry(url);
            } catch (apiErr) {
                logger.warn('[PublicAPI] Failed to fetch live holidays, using static fallback.', { error: apiErr.message });
                // Basic Algerian static holidays if API fails
                holidaysData = [
                    { date: `${year}-01-01`, name: 'New Year\\`s Day' },
                    { date: `${year}-05-01`, name: 'Labour Day' },
                    { date: `${year}-07-05`, name: 'Independence Day' },
                    { date: `${year}-11-01`, name: 'Revolution Day' },
                ];
            }

            // Extract just the dates of the holidays
            // Guard : normalise en tableau quelle que soit la forme de la réponse
            const list = Array.isArray(holidaysData)
                ? holidaysData
                : Array.isArray(holidaysData?.data)
                    ? holidaysData.data
                    : Object.values(holidaysData ?? {});

            const holidayDates = list.map(h => h.date).filter(Boolean);

            await redis.set(cacheKey, JSON.stringify(holidayDates), 'EX', 30 * 24 * 60 * 60); // 30 days cache
            return holidayDates;
        } catch (err) {
            logger.error('[PublicAPI] Holidays error', { error: err.message });
            return [];
        }
    }
}

module.exports = PublicApiService;
