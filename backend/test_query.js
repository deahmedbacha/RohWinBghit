const knex = require('knex')(require('./knexfile').development);

async function testQuery() {
    try {
        const pendingUsers = await knex('users as u')
            .where({ 'u.verification_status': 'pending' })
            .leftJoin('identity_verifications as iv', function () {
                this.on('iv.user_id', 'u.id')
                    .andOn('iv.id', '=', knex.raw(
                        '(SELECT id FROM identity_verifications WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1)'
                    ));
            })
            .select(
                'u.id', 'u.first_name', 'u.last_name', 'u.phone', 'u.email',
                'u.identity_card_front_url as cin_recto_url',
                'u.identity_card_back_url as cin_verso_url',
                'u.portrait_photo_url as selfie_url',
                'u.verification_status', 'u.created_at',
                'iv.face_match_score', 'iv.liveness_score',
                'iv.antispoof_score', 'iv.ai_score',
                'iv.id as verification_id'
            )
            .orderBy('u.updated_at', 'asc');
            
        console.log("Found pending users:", pendingUsers.length);
        console.log(pendingUsers);
    } catch (e) {
        console.error(e);
    } finally {
        knex.destroy();
    }
}
testQuery();
