/**
 * Public Trip Tracking Routes — no authentication.
 * The unguessable token (24 random bytes) IS the credential.
 */
const { Router } = require('express');

module.exports = (controller) => {
    const router = Router();

    router.get('/:token', controller.getByToken);

    return router;
};
