const knex = require('knex');
const knexConfig = require('../knexfile');
const db = knex(knexConfig.development);

async function run() {
    const ident = process.argv[2];
    if (!ident) {
        // Find the latest active user if no ident is provided
        const [latest] = await db('users').orderBy('created_at', 'desc').limit(1);
        if (latest) {
             console.log(`[INFO] No email/phone provided. Verifying latest user: ${latest.first_name} (${latest.email || latest.phone})`);
             await verifyUser(latest.id);
        } else {
             console.log("Usage: node verify-me.js <email_or_phone>");
             process.exit(1);
        }
    } else {
        const [user] = await db('users').where('email', ident).orWhere('phone', ident);
        if (!user) {
            console.log(`User not found: ${ident}`);
            process.exit(1);
        }
        await verifyUser(user.id);
    }
}

async function verifyUser(userId) {
    await db('users')
        .where('id', userId)
        .update({
            is_verified: true,
            verification_status: 'approved',
            identity_status: 'verified',
            identity_verified_at: new Date(),
            verified_at: new Date()
        });
        
    await db('identity_verifications')
        .where('user_id', userId)
        .update({ status: 'verified' });
        
    console.log(`✅ User ${userId} is now fully verified!`);
    process.exit(0);
}

run();
