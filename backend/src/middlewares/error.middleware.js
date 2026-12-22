/**
 * Centralized Error Handling Middleware
 */

const ResponseUtil = require('../utils/response.util');
const logger = require('../config/logger');
const Sentry = require('@sentry/node');

/**
 * 404 handler — placed after all route registrations
 */
const notFoundHandler = (req, res) => {
    logger.warn(`404 Not Found: ${req.method} ${req.url}`);
    ResponseUtil.notFound(res, `Route ${req.method} ${req.url} not found`);
};

/**
 * Global error handler — catches unhandled errors from async routes
 */
// eslint-disable-next-line no-unused-vars
const globalErrorHandler = (err, req, res, next) => {
    logger.error(`Unhandled Exception: ${err.message}`, { stack: err.stack, method: req.method, url: req.url });
    Sentry.captureException(err);

    // Handle Multer-specific errors (file upload)
    if (err.name === 'MulterError' || (err.message && err.message.includes('File type not allowed'))) {
        return ResponseUtil.badRequest(res, err.message || 'File upload error');
    }

    // Malformed or oversized body (body-parser): the client's fault, not ours
    if (err.expose && err.status >= 400 && err.status < 500) {
        return ResponseUtil.error(res, err.status === 413 ? 'Request body too large' : 'Invalid request', err.status);
    }

    ResponseUtil.error(
        res,
        process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
        500
    );
};

module.exports = { notFoundHandler, globalErrorHandler };
