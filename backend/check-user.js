const knex = require('knex')(require('./src/config/database'));

async function main() {
  const users = await knex('users').select('id', 'email', 'phone', 'is_active', 'last_logout_all_at').limit(5);
  console.log(users);
  process.exit(0);
}
main().catch(console.error);
