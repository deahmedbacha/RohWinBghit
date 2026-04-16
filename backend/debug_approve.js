const knex = require('knex')(require('./knexfile').development);

async function testApprove() {
    try {
        const userId = '026c281c-8a0c-482e-87db-91b62d4666b0';
        
        // Log user info first
        const user = await knex('users').where({ id: userId }).first();
        if (!user) {
            console.log("User not found in DB");
            return;
        }
        console.log("User found:", user.email, "Verification Status:", user.verification_status);

        const trx = await knex.transaction();
        try {
            const [updated] = await trx('users')
                .where({ id: userId })
                .update({
                    verification_status: 'approved',
                    identity_status: 'verified',
                    is_verified: true,
                    verification_notes: null,
                    identity_rejection_reason: null,
                    verified_at: new Date(),
                    identity_verified_at: new Date(),
                    updated_at: new Date()
                })
                .returning(['id', 'first_name', 'last_name', 'verification_status']);

            console.log("Updated user:", updated);

            const latestVerif = await trx('identity_verifications')
                .where({ user_id: userId })
                .whereIn('status', ['pending', 'pending_review', 'processing'])
                .orderBy('created_at', 'desc')
                .first();

            if (latestVerif) {
                console.log("Found latest verif:", latestVerif.id);
                await trx('identity_verifications')
                    .where({ id: latestVerif.id })
                    .update({
                        status: 'verified',
                        reviewed_by: user.id, // Just using user.id as dummy admin for test
                        reviewed_at: new Date(),
                        updated_at: new Date(),
                    });
                console.log("Updated identity_verifications");
            }

            await trx.commit();
            console.log("Transaction committed successfully");
        } catch (e) {
            await trx.rollback();
            throw e;
        }
    } catch (error) {
        console.error("ERROR during approval:", error.message);
        if (error.stack) console.error(error.stack);
    } finally {
        knex.destroy();
    }
}

testApprove();
