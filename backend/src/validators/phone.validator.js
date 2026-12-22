const { z } = require('zod');
const { normalizePhone } = require('../utils/phone.util');

module.exports = z.string().max(32).transform(normalizePhone).pipe(
    z.string().length(9, 'Numéro de téléphone algérien invalide')
);
