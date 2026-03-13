const knex = require('knex');
const dbConfig = require('./src/config/database');
const db = knex(dbConfig);

async function check() {
  try {
    const users = await db('users').orderBy('created_at', 'desc').limit(3).select('id', 'email', 'phone');
    console.log('Latest Users:', JSON.stringify(users, null, 2));

    const verifications = await db('identity_verifications').orderBy('created_at', 'desc').limit(5);
    console.log('Latest Verifications:', JSON.stringify(verifications, null, 2));
  } catch (e) {
    console.error(e);
  } finally {
    process.exit();
  }
}

check();
