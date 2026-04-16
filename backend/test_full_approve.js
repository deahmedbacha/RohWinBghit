const knex = require('knex')(require('./knexfile').development);
const NotificationService = require('./src/services/notification.service');

async function testFullApprove() {
    console.log("Starting full approval test...");
    try {
        const userId = '026c281c-8a0c-482e-87db-91b62d4666b0';
        const adminId = '1e864904-4868-4a22-828e-8b806a9f45d4'; // Use a real admin ID from your DB if known

        // 1. Transactional Update
        const result = await knex.transaction(async trx => {
             const [updated] = await trx('users')
                .where({ id: userId })
                .update({
                    verification_status: 'approved',
                    identity_status: 'verified',
                    is_verified: true,
                    verified_at: new Date(),
                    identity_verified_at: new Date(),
                    updated_at: new Date()
                })
                .returning(['id', 'first_name', 'last_name', 'verification_status']);

            if (!updated) throw new Error('Utilisateur non trouvé ou déjà traité');

            const latestVerif = await trx('identity_verifications')
                .where({ user_id: userId })
                .orderBy('created_at', 'desc')
                .first();

            if (latestVerif) {
                await trx('identity_verifications')
                    .where({ id: latestVerif.id })
                    .update({
                        status: 'verified',
                        reviewed_by: adminId,
                        reviewed_at: new Date(),
                        updated_at: new Date(),
                    });
            }
            return updated;
        });

        console.log("Step 1: Transaction success");

        // 2. Notification Dispatch
        try {
            console.log("Step 2: Dispatching notification...");
            await NotificationService.dispatch(knex, {
                userId: userId,
                type: 'system',
                title: 'Profil Vérifié ✅',
                message: `Félicitations, vos documents ont été validés !`,
                actionUrl: '/passenger/profile',
            });
            console.log("Step 2: Notification success");
        } catch (notifErr) {
            console.error("Step 2: Notification FAILED (caught):", notifErr.message);
        }

        console.log("Full test completed successfully!");
    } catch (error) {
        console.error("CRITICAL ERROR during test:", error);
    } finally {
        knex.destroy();
    }
}

testFullApprove();
