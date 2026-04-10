/**
 * Support Routes
 */
const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createTicketSchema } = require('../validators/support.validator');

module.exports = (controller) => {
    const router = Router();

    router.post('/ticket', authenticate, validate(createTicketSchema), controller.createTicket);
    router.get('/my-tickets', authenticate, controller.listMyTickets);

    return router;
};
