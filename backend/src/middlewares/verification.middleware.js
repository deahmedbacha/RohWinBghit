const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');

const createRequireVerified = (db) => async (req, res, next) => {
  // Guard: authenticate middleware must run before this
  if (!req.user?.userId) {
    return ResponseUtil.error(res, 'Authentication required.', 401);
  }
  try {
    const user = await db('users')
      .where({ id: req.user.userId })
      .first('identity_status');

    if (!user || user.identity_status !== 'verified') {
      // Always enforced — a dev bypass here silently disabled the whole
      // driver-verification requirement (same class of bug as the removed
      // KYC mock bypasses). Use a verified test account in development.
      return ResponseUtil.error(res, 'Votre identité doit être vérifiée avant cette action.', 403, {
        code: 'IDENTITY_NOT_VERIFIED',
        identityStatus: user ? user.identity_status : 'unverified',
      });
    }
    next();
  } catch (error) {
    logger.error('requireVerified error', { error: error.message, stack: error.stack });
    return ResponseUtil.error(res, 'Verification check failed', 500);
  }
};

module.exports = createRequireVerified;
