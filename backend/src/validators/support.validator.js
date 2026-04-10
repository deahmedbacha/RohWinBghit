/**
 * Support Validators
 */
const { z } = require('zod');

const createTicketSchema = z.object({
    subject: z.string().min(5).max(200),
    message: z.string().min(10).max(2000),
});

module.exports = { createTicketSchema };
