/**
 * Wilayas Routes
 */
const { Router } = require('express');

module.exports = (controller) => {
    const router = Router();

    router.get('/', controller.list);
    router.get('/search', controller.search);
    router.get('/popular', controller.getPopular);
    router.get('/:code', controller.getByCode);

    return router;
};
