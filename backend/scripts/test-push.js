require('dotenv').config();
const knex = require('knex')(require('../src/config/database'));
const NotificationService = require('../src/services/notification.service');

async function runTest() {
    console.log('--- Démarrage du test Push ---');
    try {
        // Find users that have an fcm_token set
        const users = await knex('users')
            .whereNotNull('fcm_token')
            .select('id', 'first_name', 'fcm_token', 'role');
            
        if (users.length === 0) {
            console.log("❌ Aucun utilisateur n'a de token FCM enregistré.");
            process.exit(0);
        }

        console.log(`✅ Trouvé ${users.length} utilisateur(s) avec un token FCM actif. Envoi en cours...`);

        for (const user of users) {
             const result = await NotificationService.dispatch(knex, {
                 userId: user.id,
                 type: 'welcome',
                 title: 'Test Notification 🚀',
                 message: `Salut ${user.first_name} ! Ceci est un test de notification Push.`,
                 data: { actionUrl: 'test://home' },
                 channel: 'all' // To send push AND save to DB
             });
             
             console.log(`✉️ Message envoyé à ${user.first_name} (${user.role}) - ID: ${user.id}`);
             console.log(result);
        }
        
    } catch (err) {
        console.error('Erreur lors du test :', err);
    } finally {
        await knex.destroy();
        console.log('--- Terminé ---');
    }
}

runTest();
