exports.up = knex => knex.raw('ALTER TABLE users ALTER COLUMN phone DROP NOT NULL');

// PostgreSQL refuses the rollback if any email-only accounts remain.
exports.down = knex => knex.raw('ALTER TABLE users ALTER COLUMN phone SET NOT NULL');
