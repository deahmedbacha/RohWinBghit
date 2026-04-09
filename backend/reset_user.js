require('dotenv').config();
const knex = require('knex');
const config = require('./src/config/database');

const db = knex(config);

async function act() {
  try {
    const updated = await db('users').where('phone', 'like', '%561279078%').update({
        verification_status: 'unverified',
        identity_status: 'unverified',
        is_verified: false
    }).returning('*');
    if (updated.length > 0) {
        console.log('User un-verified successfully:', updated[0].phone);
        await db('identity_verifications').where('user_id', updated[0].id).del();
        console.log('Deleted their identity verifications from DB');
    } else {
        console.log('User not found!');
    }
  } catch (e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
act();
