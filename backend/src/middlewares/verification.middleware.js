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
      // ⚠️ BYPASS FOR TESTING: Let them pass in development mode
      if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
          console.warn(`[DEV] BYPASSING identity verification for user: ${req.user.userId}`);
      } else {
          return ResponseUtil.error(res, 'Identity verification required.', 403, {
            code: 'IDENTITY_NOT_VERIFIED',
            identityStatus: user ? user.identity_status : 'unverified',
          });
      }
    }
    next();
  } catch (error) {
    console.error('requireVerified error:', error);
    return ResponseUtil.error(res, 'Verification check failed', 500);
  }
};

module.exports = createRequireVerified;
