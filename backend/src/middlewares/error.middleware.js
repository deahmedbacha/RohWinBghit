/**
 * Centralized Error Handling Middleware
 */

const ResponseUtil = require('../utils/response.util');

/**
 * 404 handler — placed after all route registrations
 */
const notFoundHandler = (req, res) => {
    ResponseUtil.notFound(res, `Route ${req.method} ${req.url} not found`);
};

/**
 * Global error handler — catches unhandled errors from async routes
 */
// eslint-disable-next-line no-unused-vars
const globalErrorHandler = (err, req, res, next) => {
    console.error('Unhandled error:', err);
    ResponseUtil.error(
        res,
        process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
        500
    );
};

module.exports = { notFoundHandler, globalErrorHandler };
