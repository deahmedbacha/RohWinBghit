/**
 * Pick Allowed Fields Utility
 * Prevents mass-assignment by extracting only explicitly allowed keys.
 *
 * @param {Object} source - The source object (e.g. req.body)
 * @param {string[]} allowedFields - List of allowed key names
 * @returns {Object} New object containing only the allowed keys that exist on source
 */
function pickAllowedFields(source, allowedFields) {
    const picked = {};
    for (const field of allowedFields) {
        if (source[field] !== undefined) {
            picked[field] = source[field];
        }
    }
    return picked;
}

module.exports = pickAllowedFields;
