/**
 * Page size and position from the query string, always within bounds:
 * a client can neither ask for a whole table nor send NaN or a negative
 * offset to the database.
 */

'use strict';

const MAX_LIMIT = 100;
const MAX_OFFSET = 1_000_000;

const toInt = (value, fallback, min, max) => {
    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? fallback : Math.min(max, Math.max(min, parsed));
};

/**
 * @param {Object} query                 req.query
 * @param {Object} [options]
 * @param {number} [options.limit=20]  page size when the client sends none
 * @param {number} [options.max=100]   largest page size allowed
 * @returns {{ page: number, limit: number, offset: number }}
 */
function getPagination(query = {}, { limit: defaultLimit = 20, max = MAX_LIMIT } = {}) {
    const limit = toInt(query.limit, defaultLimit, 1, max);
    const page = toInt(query.page, 1, 1, Math.floor(MAX_OFFSET / limit) + 1);
    return { page, limit, offset: (page - 1) * limit };
}

/** Same bounds for the lists that take an explicit `offset` instead of a page. */
function getLimitOffset(query = {}, { limit: defaultLimit = 20 } = {}) {
    return {
        limit: toInt(query.limit, defaultLimit, 1, MAX_LIMIT),
        offset: toInt(query.offset, 0, 0, MAX_OFFSET),
    };
}

module.exports = { getPagination, getLimitOffset, MAX_LIMIT };
