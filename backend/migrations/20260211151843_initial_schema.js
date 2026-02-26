/**
 * Migration: Full Initial Schema — RohWinBghit
 *
 * Différences vs l'ancienne migration :
 *  ✅ users.email         → nullable (inscription par téléphone uniquement)
 *  ✅ users.phone         → unique + notNullable (identifiant principal)
 *  ✅ users.password      → nullable (flux OTP sans mot de passe)
 *  ✅ Colonnes OTP        → otp_hash + otp_expires_at
 *  ✅ Colonnes reset pwd  → reset_token_hash + reset_token_expires_at
 *  ✅ Colonnes vérif docs → identity_card, license, verification_status
 *  ✅ Colonnes chauffeur  → wilaya_code, city, has_car, has_license_two_years
 *  ✅ trips.status        → ajout 'in_progress' (utilisé par le scheduler)
 *  ✅ vehicles            → ajout photo_url
 *  ✅ reviews             → table manquante ajoutée
 *  ✅ chats + messages    → tables manquantes ajoutées
 *  ✅ routes              → table manquante ajoutée
 *  ✅ Indexes             → sur toutes les FK et colonnes de recherche fréquente
 *  ✅ Contrainte unique   → (passenger_id, trip_id) sur bookings
 */

exports.up = async function (knex) {

    // ── 1. Wilayas ─────────────────────────────────────────────────────────
    // En premier — users.wilaya_code la référence
    await knex.schema.createTable('wilayas', (table) => {
        table.integer('code').primary();            // 1–58
        table.string('name').notNullable();
        table.string('name_ar').notNullable();
        table.string('name_fr').notNullable();
        table.decimal('latitude', 10, 8);
        table.decimal('longitude', 11, 8);
        table.timestamps(true, true);
    });

    // ── 2. Users ───────────────────────────────────────────────────────────
    await knex.schema.createTable('users', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

        // ✅ email nullable — inscription OTP sans email obligatoire
        table.string('email').unique().nullable();

        // ✅ phone = identifiant principal — unique + obligatoire
        table.string('phone').unique().notNullable();

        // ✅ password nullable — flux OTP pur, pas de mot de passe
        table.string('password').nullable();

        table.string('first_name').notNullable().defaultTo('Utilisateur');
        table.string('last_name').notNullable().defaultTo('');
        table.date('date_of_birth');
        table.enum('gender', ['male', 'female', 'other']);
        table.string('avatar_url');

        table.enum('role', ['passenger', 'driver', 'admin']).defaultTo('passenger');
        table.boolean('is_verified').defaultTo(false);
        table.boolean('is_active').defaultTo(true);

        // ── Vérification de documents (chauffeur) ──────────────────────────
        table.enum('verification_status', ['pending', 'approved', 'rejected']).nullable();
        table.string('identity_card_front_url');
        table.string('identity_card_back_url');
        table.string('license_front_url');
        table.string('license_back_url');
        table.text('verification_notes');
        table.timestamp('verified_at');

        // ── Localisation ───────────────────────────────────────────────────
        table.integer('wilaya_code')
            .references('code')
            .inTable('wilayas')
            .onDelete('SET NULL');
        table.string('city');

        // ── Flags chauffeur ────────────────────────────────────────────────
        table.boolean('has_car').defaultTo(false);
        table.boolean('has_license_two_years').defaultTo(false);

        // ── OTP (connexion sans mot de passe) ──────────────────────────────
        // Seul le hash SHA-256 est stocké — jamais le code brut
        table.string('otp_hash').nullable();
        table.timestamp('otp_expires_at').nullable();

        // ── Réinitialisation de mot de passe (si besoin futur) ─────────────
        table.string('reset_token_hash').nullable();
        table.timestamp('reset_token_expires_at').nullable();

        // ── Session ────────────────────────────────────────────────────────
        table.string('fcm_token');
        table.timestamp('email_verified_at');
        table.timestamp('last_login_at');

        table.timestamps(true, true);
        table.timestamp('deleted_at');
    });

    // Index users
    await knex.raw('CREATE INDEX idx_users_phone    ON users(phone)');
    await knex.raw('CREATE INDEX idx_users_role     ON users(role)');
    await knex.raw('CREATE INDEX idx_users_wilaya   ON users(wilaya_code)');
    await knex.raw('CREATE INDEX idx_users_email    ON users(email) WHERE email IS NOT NULL');

    // ── 3. Vehicles ────────────────────────────────────────────────────────
    await knex.schema.createTable('vehicles', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('owner_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.string('make').notNullable();
        table.string('model').notNullable();
        table.integer('year');
        table.string('color');
        table.string('license_plate_encrypted').notNullable();
        table.string('photo_url');                  // ✅ ajouté
        table.string('condition');                  // ✅ ajouté (état du véhicule)
        table.boolean('is_verified').defaultTo(false);
        table.timestamps(true, true);
    });

    await knex.raw('CREATE INDEX idx_vehicles_owner ON vehicles(owner_id)');

    // ── 4. Routes ──────────────────────────────────────────────────────────
    await knex.schema.createTable('routes', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.integer('from_wilaya_id').references('code').inTable('wilayas');
        table.string('from_city').notNullable();
        table.integer('to_wilaya_id').references('code').inTable('wilayas');
        table.string('to_city').notNullable();
        table.integer('estimated_duration_minutes');
        table.decimal('distance_km', 8, 2);
        table.timestamps(true, true);
    });

    // ── 5. Trips ───────────────────────────────────────────────────────────
    await knex.schema.createTable('trips', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('driver_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.uuid('vehicle_id')
            .references('id').inTable('vehicles').onDelete('SET NULL');
        table.integer('from_wilaya_id').references('code').inTable('wilayas');
        table.string('from_city').notNullable();
        table.integer('to_wilaya_id').references('code').inTable('wilayas');
        table.string('to_city').notNullable();
        table.timestamp('departure_time').notNullable();
        table.integer('available_seats').notNullable();
        table.decimal('price_per_seat', 10, 2).notNullable();
        table.boolean('luggage_allowed').defaultTo(true);
        table.boolean('smoking_allowed').defaultTo(false);
        table.boolean('pets_allowed').defaultTo(false);
        table.boolean('instant_booking').defaultTo(false);
        table.text('description');

        // ✅ 'in_progress' ajouté — utilisé par le scheduler dans server.js
        table.enum('status', [
            'active',
            'in_progress',    // ← nouveau
            'completed',
            'cancelled'
        ]).defaultTo('active');

        table.text('cancel_reason');
        table.timestamps(true, true);
    });

    await knex.raw('CREATE INDEX idx_trips_driver      ON trips(driver_id)');
    await knex.raw('CREATE INDEX idx_trips_status      ON trips(status)');
    await knex.raw('CREATE INDEX idx_trips_departure   ON trips(departure_time)');
    await knex.raw('CREATE INDEX idx_trips_from_wilaya ON trips(from_wilaya_id)');
    await knex.raw('CREATE INDEX idx_trips_to_wilaya   ON trips(to_wilaya_id)');

    // ── 6. Bookings ────────────────────────────────────────────────────────
    await knex.schema.createTable('bookings', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('trip_id')
            .notNullable()
            .references('id').inTable('trips').onDelete('CASCADE');
        table.uuid('passenger_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.integer('num_seats').notNullable().defaultTo(1);
        table.decimal('total_price', 10, 2).notNullable();
        table.enum('status', ['pending', 'confirmed', 'cancelled', 'completed']).defaultTo('pending');
        table.enum('payment_status', ['unpaid', 'paid', 'refunded']).defaultTo('unpaid');
        table.string('payment_method');
        table.text('cancel_reason');
        table.timestamps(true, true);

        // ✅ Un passager ne peut pas réserver 2× le même trajet
        table.unique(['passenger_id', 'trip_id']);
    });

    await knex.raw('CREATE INDEX idx_bookings_trip      ON bookings(trip_id)');
    await knex.raw('CREATE INDEX idx_bookings_passenger ON bookings(passenger_id)');
    await knex.raw('CREATE INDEX idx_bookings_status    ON bookings(status)');

    // ── 7. Reviews ─────────────────────────────────────────────────────────
    await knex.schema.createTable('reviews', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('booking_id')
            .notNullable()
            .references('id').inTable('bookings').onDelete('CASCADE');
        table.uuid('reviewer_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.uuid('reviewee_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.integer('rating').notNullable();      // 1–5, validé en app
        table.text('comment');
        table.timestamps(true, true);

        // Un avis par réservation par direction
        table.unique(['booking_id', 'reviewer_id']);
    });

    await knex.raw('CREATE INDEX idx_reviews_reviewee ON reviews(reviewee_id)');
    await knex.raw('CREATE INDEX idx_reviews_booking  ON reviews(booking_id)');

    // ── 8. Chats ───────────────────────────────────────────────────────────
    await knex.schema.createTable('chats', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('booking_id')
            .notNullable()
            .references('id').inTable('bookings').onDelete('CASCADE');
        table.uuid('passenger_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.uuid('driver_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.timestamps(true, true);

        table.unique(['booking_id']); // Un chat par réservation
    });

    // ── 9. Messages ────────────────────────────────────────────────────────
    await knex.schema.createTable('messages', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('chat_id')
            .notNullable()
            .references('id').inTable('chats').onDelete('CASCADE');
        table.uuid('sender_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.text('content').notNullable();
        table.boolean('is_read').defaultTo(false);
        table.timestamps(true, true);
    });

    await knex.raw('CREATE INDEX idx_messages_chat   ON messages(chat_id)');
    await knex.raw('CREATE INDEX idx_messages_sender ON messages(sender_id)');
    await knex.raw('CREATE INDEX idx_chats_booking   ON chats(booking_id)');
};

// ── DOWN : suppression dans l'ordre inverse des FK ──────────────────────────
exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('messages');
    await knex.schema.dropTableIfExists('chats');
    await knex.schema.dropTableIfExists('reviews');
    await knex.schema.dropTableIfExists('bookings');
    await knex.schema.dropTableIfExists('trips');
    await knex.schema.dropTableIfExists('routes');
    await knex.schema.dropTableIfExists('vehicles');
    await knex.schema.dropTableIfExists('users');
    await knex.schema.dropTableIfExists('wilayas');
};
