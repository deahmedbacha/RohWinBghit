/**
 * Wilayas Controller
 */
const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');

class WilayasController {
    constructor({ db }) {
        this.db = db;
    }

    list = async (req, res) => {
        try {
            const wilayas = await this.db('wilayas').orderBy('code', 'asc');
            ResponseUtil.success(res, wilayas, 'Wilayas retrieved');
        } catch (error) {
            logger.error('Get wilayas error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get wilayas');
        }
    };

    search = async (req, res) => {
        try {
            const { q } = req.query;

            if (!q || typeof q !== 'string' || q.length > 100) {
                return ResponseUtil.badRequest(res, 'Invalid search query');
            }

            const searchTerm = `%${q}%`;
            const wilayas = await this.db('wilayas')
                .where('name_fr', 'ilike', searchTerm)
                .orWhere('name_ar', 'ilike', searchTerm)
                .orderBy('code', 'asc');

            ResponseUtil.success(res, wilayas, 'Wilayas search results');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to search wilayas');
        }
    };

    getPopular = async (req, res) => {
      try {
        const POPULAR_CODES = [16, 31, 25, 9, 23, 15, 19, 34]; // Alger, Oran, Constantine, Blida, Annaba, Tizi Ouzou, Sétif, Bordj Bou Arréridj
        const wilayas = await this.db('wilayas').whereIn('code', POPULAR_CODES);
        return ResponseUtil.success(res, wilayas, 'Popular wilayas retrieved');
      } catch (error) {
        return ResponseUtil.error(res, 'Failed to retrieve popular wilayas', 500);
      }
    };

    getByCode = async (req, res) => {
        try {
            const wilaya = await this.db('wilayas').where({ code: req.params.code }).first();
            if (!wilaya) {
                return ResponseUtil.notFound(res, 'Wilaya not found');
            }
            ResponseUtil.success(res, wilaya, 'Wilaya retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get wilaya');
        }
    };
}

module.exports = WilayasController;
