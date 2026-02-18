/**
 * Wilayas Controller
 */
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
            console.error('Get wilayas error:', error);
            ResponseUtil.error(res, 'Failed to get wilayas: ' + error.message);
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

    popular = async (req, res) => {
        try {
            const wilayas = await this.db('wilayas')
                .orderBy('code', 'asc')
                .limit(10);

            ResponseUtil.success(res, wilayas, 'Popular wilayas');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get popular wilayas');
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
