const { normalizePhone } = require('../src/utils/phone.util');

// Knex runs this migration in a transaction. Check every conflict before writing.
exports.up = async knex => {
    await knex.raw('LOCK TABLE users, otp_verifications IN SHARE ROW EXCLUSIVE MODE');
    const users = await knex('users').select('id', 'phone').whereNotNull('phone');
    const groups = new Map();
    const invalid = [];
    for (const user of users) {
        const number = normalizePhone(user.phone);
        if (!number) {
            invalid.push(user.id);
            continue;
        }
        if (!groups.has(number)) groups.set(number, []);
        groups.get(number).push(user);
    }
    if (invalid.length) console.warn('Numéros invalides conservés, identifiants :', invalid.join(', '));
    const conflicts = [...groups.values()].filter(group => group.length > 1);
    if (conflicts.length) {
        const ids = conflicts.map(group => group.map(user => user.id).join(', '));
        throw new Error('Numéros en double, identifiants : ' + ids.join(' / '));
    }
    for (const [phone, [user]] of groups) {
        if (user.phone !== phone) await knex('users').where({ id: user.id }).update({ phone });
    }
    await knex('otp_verifications').del();
};

// Original formatting and expired codes cannot be recovered.
exports.down = async () => {};
