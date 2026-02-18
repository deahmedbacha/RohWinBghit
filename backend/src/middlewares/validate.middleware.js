/**
 * Zod Validation Middleware
 * Validates req.body (or req.query/req.params) against a Zod schema
 */

const ResponseUtil = require('../utils/response.util');

/**
 * @param {import('zod').ZodSchema} schema
 * @param {'body'|'query'|'params'} source - Which part of the request to validate
 */
const validate = (schema, source = 'body') => (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
        const errors = result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
        }));
        return ResponseUtil.validationError(res, errors);
    }

    // Replace with parsed & coerced data
    req[source] = result.data;
    next();
};

module.exports = validate;
