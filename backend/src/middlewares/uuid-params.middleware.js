/**
 * Route ids that are not UUIDs answer 404 before reaching the database,
 * where they would raise a type error and surface as a 500.
 */

'use strict';

const ResponseUtil = require('../utils/response.util');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {import('express').Router} router
 * @param {...string} names route parameters that hold a UUID
 */
function requireUuidParams(router, ...names) {
    for (const name of names) {
        router.param(name, (_req, res, next, value) => (
            UUID_REGEX.test(value) ? next() : ResponseUtil.notFound(res)
        ));
    }
}

module.exports = requireUuidParams;
