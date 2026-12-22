/**
 * Canonical form of a phone number for rate-limiting keys, so that
 * "+213 551 23 45 67", "0551234567" and "551234567" share one counter.
 */
function normalizePhone(phone) {
    let digits = String(phone ?? '').replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('213')) digits = digits.slice(3);
    return digits.replace(/^0+/, '');
}

module.exports = { normalizePhone };
