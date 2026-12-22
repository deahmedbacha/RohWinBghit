// Canonical national mobile number for storage, lookups and rate limits.
function normalizePhone(phone) {
    const compact = String(phone ?? '').replace(/[\s().-]/g, '');
    return /^(?:(?:\+|00)?213|0)?([567]\d{8})$/.exec(compact)?.[1] || '';
}

function requirePhone(phone) {
    const normalized = normalizePhone(phone);
    if (!normalized) throw new Error('Numéro de téléphone algérien invalide');
    return normalized;
}

// Partial national digits for substring phone searches; empty if not digits.
function stripPhonePrefix(query) {
    const compact = String(query ?? '').replace(/[\s().-]/g, '');
    const stripped = compact.replace(/^(?:(?:\+|00)?213|0)/, '');
    return /^\d+$/.test(stripped) ? stripped : '';
}

module.exports = { normalizePhone, requirePhone, stripPhonePrefix };
