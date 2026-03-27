/**
 * Migration: Add OTP columns to users table
 */
exports.up = async function(knex) {
  const hasOtpHash = await knex.schema.hasColumn('users', 'otp_hash');
  const hasExpires = await knex.schema.hasColumn('users', 'otp_expires_at');
  
  return knex.schema.table('users', function(table) {
    if (!hasOtpHash) table.string('otp_hash', 255).nullable();
    if (!hasExpires) table.timestamp('otp_expires_at').nullable();
  });
};

exports.down = function(knex) {
  return knex.schema.table('users', function(table) {
    table.dropColumn('otp_hash');
    table.dropColumn('otp_expires_at');
  });
};
