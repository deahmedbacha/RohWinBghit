/**
 * Migration: Add OTP columns to users table
 */
exports.up = function(knex) {
  return knex.schema.table('users', function(table) {
    table.string('otp_hash', 255).nullable();
    table.timestamp('otp_expires_at').nullable();
  });
};

exports.down = function(knex) {
  return knex.schema.table('users', function(table) {
    table.dropColumn('otp_hash');
    table.dropColumn('otp_expires_at');
  });
};
