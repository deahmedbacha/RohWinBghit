/**
 * Check-in Validators
 */
const { z } = require('zod');

const scanSchema = z.object({ token: z.string().max(200).optional() });

module.exports = { scanSchema };
