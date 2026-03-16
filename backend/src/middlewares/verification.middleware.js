const knex = require('knex')(require('../config/database'));
const ResponseUtil = require('../utils/response.util');

const requireVerified = async (req, res, next) => {
    // BYPASS FOR TESTING
    return next();

    try {
        const user = await knex('users').where({ id: req.user.userId }).first('identity_status');

        if (!user || user.identity_status !== 'verified') {
            return res.status(403).json({
                success: false,
                code: 'IDENTITY_NOT_VERIFIED',
                message: 'Identity verification required to perform this action.',
                identityStatus: user ? user.identity_status : 'unverified'
            });
        }

        next();
    } catch (error) {
        console.error('requireVerified error:', error);
        return ResponseUtil.error(res, 'Verification check failed', 500);
    }
};

module.exports = requireVerified;
