if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run test seed in production');

/**
 * Seed sample notifications for existing users
 */
exports.seed = async function (knex) {
    // Get all passengers
    const passengers = await knex('users').where('role', 'passenger').select('id', 'first_name');
    const drivers = await knex('users').where('role', 'driver').select('id', 'first_name');

    if (passengers.length === 0) return;

    const now = new Date();
    const notifications = [];

    for (const passenger of passengers) {
        // Welcome notification
        notifications.push({
            user_id: passenger.id,
            type: 'welcome',
            title: 'Bienvenue sur RohWinBghit ! 🎉',
            message: `Salam ${passenger.first_name} ! Bienvenue sur RohWinBghit, votre plateforme de covoiturage inter-wilayas. Trouvez un trajet en quelques clics !`,
            icon: 'waving_hand',
            color: 'green',
            data: JSON.stringify({}),
            action_url: '/passenger/search',
            is_read: false,
            created_at: new Date(now - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        });

        // Trip reminder
        notifications.push({
            user_id: passenger.id,
            type: 'trip_reminder',
            title: 'Rappel de départ demain 🚗',
            message: 'Votre trajet Alger → Oran est prévu demain à 07:00. Préparez vos affaires !',
            icon: 'alarm',
            color: 'orange',
            data: JSON.stringify({ tripId: 'sample' }),
            action_url: '/passenger/bookings',
            is_read: false,
            created_at: new Date(now - 1 * 24 * 60 * 60 * 1000), // 1 day ago
        });

        // Booking confirmed
        notifications.push({
            user_id: passenger.id,
            type: 'booking_confirmed',
            title: 'Réservation confirmée ✓',
            message: 'Votre réservation de 2 places pour Constantine → Sétif a été confirmée par le conducteur.',
            icon: 'check_circle',
            color: 'green',
            data: JSON.stringify({ bookingId: 'sample' }),
            action_url: '/passenger/bookings',
            is_read: false,
            created_at: new Date(now - 3 * 60 * 60 * 1000), // 3 hours ago
        });

        // Payment notification
        notifications.push({
            user_id: passenger.id,
            type: 'payment_received',
            title: 'Paiement reçu',
            message: 'Votre paiement de 1,200 DA pour Béjaïa → Alger a été traité avec succès.',
            icon: 'account_balance_wallet',
            color: 'green',
            data: JSON.stringify({}),
            action_url: '/passenger/payments',
            is_read: true,
            created_at: new Date(now - 2 * 24 * 60 * 60 * 1000), // 2 days ago
        });

        // System notification
        notifications.push({
            user_id: passenger.id,
            type: 'system',
            title: 'Nouvelle fonctionnalité 🚀',
            message: 'Les notifications en temps réel sont maintenant disponibles ! Vous serez averti de chaque réservation et mise à jour.',
            icon: 'auto_awesome',
            color: 'blue',
            data: JSON.stringify({}),
            action_url: null,
            is_read: false,
            created_at: new Date(now - 30 * 60 * 1000), // 30 minutes ago
        });
    }

    // Also seed notifications for drivers
    for (const driver of drivers) {
        notifications.push({
            user_id: driver.id,
            type: 'welcome',
            title: 'Bienvenue conducteur ! 🚘',
            message: `Salam ${driver.first_name} ! Publiez vos trajets et gagnez de l'argent en partageant votre voiture.`,
            icon: 'waving_hand',
            color: 'green',
            data: JSON.stringify({}),
            action_url: '/driver/trips',
            is_read: false,
            created_at: new Date(now - 7 * 24 * 60 * 60 * 1000),
        });

        notifications.push({
            user_id: driver.id,
            type: 'booking_new',
            title: 'Nouvelle réservation 🎫',
            message: 'Un passager a réservé 2 places pour votre trajet Alger → Oran.',
            icon: 'confirmation_number',
            color: 'green',
            data: JSON.stringify({}),
            action_url: '/driver/trips',
            is_read: false,
            created_at: new Date(now - 2 * 60 * 60 * 1000),
        });
    }

    // Clear existing seeded notifications, then insert
    await knex('notifications').del();
    await knex('notifications').insert(notifications);

    console.log(`✅ Seeded ${notifications.length} notifications for ${passengers.length} passengers and ${drivers.length} drivers`);
};
