// Consolidated schema — replaces all previous migrations
// Generated from 44 migration files into one clean final-state migration.
// Uses VARCHAR + CHECK constraints everywhere (no native Postgres ENUM).

exports.up = async function (knex) {

  // ════════════════════════════════════════════════════════════════════════
  // 1. WILAYAS  (no deps)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('wilayas', (t) => {
    t.integer('code').primary();
    t.string('name').notNullable();
    t.string('name_ar').notNullable();
    t.string('name_fr').notNullable().defaultTo('');
    t.decimal('latitude', 10, 8);
    t.decimal('longitude', 11, 8);
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamps(true, true);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 2. USERS  (depends on: wilayas)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Auth
    t.string('email').unique().nullable();
    t.string('phone').unique().notNullable();
    t.string('password').nullable();

    // Profile
    t.string('first_name').notNullable().defaultTo('Utilisateur');
    t.string('last_name').notNullable().defaultTo('');
    t.date('date_of_birth');
    t.string('gender', 10);
    t.string('avatar_url');
    t.text('bio');
    t.string('language', 5).notNullable().defaultTo('fr');
    t.string('theme', 10).notNullable().defaultTo('light');
    t.boolean('notifications_enabled').notNullable().defaultTo(true);

    // Role & status
    t.string('role', 20).notNullable().defaultTo('passenger');
    t.string('status', 20).notNullable().defaultTo('active');
    t.boolean('is_verified').defaultTo(false);
    t.boolean('is_active').defaultTo(true);

    // Driver verification (legacy)
    t.string('verification_status', 30).nullable();
    t.string('identity_card_front_url');
    t.string('identity_card_back_url');
    t.string('license_front_url');
    t.string('license_back_url');
    t.text('verification_notes');
    t.timestamp('verified_at');

    // Identity verification (v2)
    t.string('identity_status', 20).notNullable().defaultTo('unverified');
    t.timestamp('identity_verified_at');
    t.text('identity_rejection_reason');

    // Passenger documents
    t.string('identity_doc_url');
    t.string('medical_cert_url');
    t.string('portrait_photo_url');

    // Location
    t.integer('wilaya_code')
      .references('code').inTable('wilayas').onDelete('SET NULL');
    t.string('city');

    // Driver flags
    t.boolean('has_car').defaultTo(false);
    t.boolean('has_license_two_years').defaultTo(false);

    // Driver scoring
    t.decimal('driver_score', 5, 2).defaultTo(100.00);
    t.integer('completed_rides').defaultTo(0);
    t.integer('accepted_rides').defaultTo(0);
    t.integer('cancelled_rides').defaultTo(0);
    t.integer('average_response_time_sec').defaultTo(5);
    t.integer('fraud_flags').defaultTo(0);
    t.timestamp('last_active_at').defaultTo(knex.fn.now());
    t.boolean('is_suspended').defaultTo(false);
    t.timestamp('last_fraud_at').nullable();

    // Ratings (cached)
    t.decimal('rating_avg', 3, 2).defaultTo(5.00);
    t.integer('rating_count').defaultTo(0);

    // OTP
    t.string('otp_hash').nullable();
    t.timestamp('otp_expires_at').nullable();

    // Password reset
    t.string('reset_token_hash').nullable();
    t.timestamp('reset_token_expires_at').nullable();

    // Referral
    t.string('referral_code', 12).unique();
    t.uuid('referred_by').references('id').inTable('users').onDelete('SET NULL');

    // Session / Push
    t.string('fcm_token');
    t.string('push_platform').nullable();
    t.timestamp('fcm_token_updated_at').nullable();
    t.timestamp('email_verified_at');
    t.timestamp('last_login_at');
    t.timestamp('last_logout_all_at');

    // Presence
    t.boolean('is_online').defaultTo(false);
    t.timestamp('last_seen_at');

    t.timestamps(true, true);
    t.timestamp('deleted_at');
  });

  // Users CHECK constraints
  await knex.raw(`
    ALTER TABLE users
      ADD CONSTRAINT users_gender_check
        CHECK (gender IN ('male', 'female')),
      ADD CONSTRAINT users_role_check
        CHECK (role IN ('passenger', 'driver', 'admin')),
      ADD CONSTRAINT users_identity_status_check
        CHECK (identity_status IN ('unverified', 'pending', 'verified', 'rejected'))
  `);

  // Users indexes
  await knex.raw('CREATE INDEX idx_users_phone ON users(phone)');
  await knex.raw('CREATE INDEX idx_users_role ON users(role)');
  await knex.raw('CREATE INDEX idx_users_wilaya ON users(wilaya_code)');
  await knex.raw('CREATE INDEX idx_users_email ON users(email) WHERE email IS NOT NULL');
  await knex.raw('CREATE INDEX idx_users_driver_score ON users(driver_score)');
  await knex.raw('CREATE INDEX idx_users_referral_code ON users(referral_code)');
  await knex.raw('CREATE INDEX idx_users_referred_by ON users(referred_by)');

  // ════════════════════════════════════════════════════════════════════════
  // 3. VEHICLES  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('vehicles', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('owner_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.string('make').notNullable();
    t.string('model').notNullable();
    t.integer('year');
    t.string('color');
    t.string('condition').defaultTo('good');
    t.string('license_plate_encrypted').notNullable();
    t.string('license_plate_iv');
    t.string('license_plate_auth_tag');
    t.string('license_plate_salt');
    t.string('vehicle_type').defaultTo('standard');
    t.string('image_url');
    t.string('photo_url');
    t.integer('seats').defaultTo(4);
    t.smallint('seats_available').defaultTo(4);
    t.integer('luggage_capacity').defaultTo(2);
    t.boolean('has_ac').defaultTo(false);
    t.boolean('has_wifi').defaultTo(false);
    t.boolean('allows_pets').defaultTo(false);
    t.boolean('allows_smoking').defaultTo(false);
    t.string('insurance_document_url');
    t.string('registration_document_url');
    t.boolean('is_verified').defaultTo(false);
    t.timestamp('verified_at');
    t.boolean('is_active').defaultTo(true);
    t.timestamps(true, true);
    t.timestamp('deleted_at');
  });

  await knex.raw('CREATE INDEX idx_vehicles_owner ON vehicles(owner_id)');

  // ════════════════════════════════════════════════════════════════════════
  // 4. ROUTES  (depends on: wilayas)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('routes', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.integer('from_wilaya_id').references('code').inTable('wilayas');
    t.string('from_city').notNullable();
    t.integer('to_wilaya_id').references('code').inTable('wilayas');
    t.string('to_city').notNullable();
    t.integer('estimated_duration_minutes');
    t.integer('duration_minutes');
    t.decimal('distance_km', 8, 2);
    t.decimal('toll_cost', 10, 2).defaultTo(0);
    t.decimal('fuel_cost_estimate', 10, 2);
    t.jsonb('route_geometry');
    t.jsonb('waypoints');
    t.boolean('is_popular').defaultTo(false);
    t.integer('trip_count').defaultTo(0);
    t.decimal('average_price', 10, 2);
    t.timestamps(true, true);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 5. TRIPS  (depends on: users, vehicles, wilayas)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('trips', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('driver_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.uuid('vehicle_id')
      .references('id').inTable('vehicles').onDelete('SET NULL');

    // Origin
    t.integer('from_wilaya_id').references('code').inTable('wilayas');
    t.string('from_city').notNullable();
    t.text('from_address');
    t.decimal('from_latitude', 10, 8);
    t.decimal('from_longitude', 11, 8);

    // Destination
    t.integer('to_wilaya_id').references('code').inTable('wilayas');
    t.string('to_city').notNullable();
    t.text('to_address');
    t.decimal('to_latitude', 10, 8);
    t.decimal('to_longitude', 11, 8);

    // Schedule
    t.date('departure_date');
    t.timestamp('departure_time').notNullable();
    t.timestamp('estimated_arrival');

    // Distance
    t.decimal('distance_km', 10, 2);
    t.integer('duration_minutes');

    // Seats
    t.integer('available_seats').notNullable();
    t.integer('total_seats');

    // Pricing
    t.decimal('price_per_seat', 10, 2).notNullable();
    t.decimal('total_price', 10, 2);
    t.string('pricing_strategy').defaultTo('standard');

    // Options
    t.boolean('luggage_allowed').defaultTo(true);
    t.string('max_luggage_size').defaultTo('medium');
    t.boolean('smoking_allowed').defaultTo(false);
    t.boolean('pets_allowed').defaultTo(false);
    t.boolean('instant_booking').defaultTo(false);
    t.text('description');

    // Status
    t.string('status', 20).notNullable().defaultTo('active');
    t.text('cancellation_reason');

    // Lifecycle timestamps
    t.timestamp('started_at');
    t.timestamp('completed_at');
    t.timestamp('cancelled_at');

    t.timestamps(true, true);
    t.timestamp('deleted_at');
  });

  await knex.raw('CREATE INDEX idx_trips_driver ON trips(driver_id)');
  await knex.raw('CREATE INDEX idx_trips_status ON trips(status)');
  await knex.raw('CREATE INDEX idx_trips_departure ON trips(departure_time)');
  await knex.raw('CREATE INDEX idx_trips_from_wilaya ON trips(from_wilaya_id)');
  await knex.raw('CREATE INDEX idx_trips_to_wilaya ON trips(to_wilaya_id)');

  // ════════════════════════════════════════════════════════════════════════
  // 6. TRIP_WAYPOINTS  (depends on: trips)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('trip_waypoints', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('trip_id').notNullable()
      .references('id').inTable('trips').onDelete('CASCADE');
    t.string('city_name', 100).notNullable();
    t.string('wilaya_code', 5);
    t.integer('stop_order').notNullable();
    t.time('estimated_arrival');
    t.integer('stop_duration_minutes').defaultTo(15);
    t.integer('available_seats_from_here').notNullable();
    t.integer('price_from_here').notNullable();
    t.timestamps(true, true);
  });

  await knex.raw('CREATE INDEX idx_trip_waypoints_trip_id ON trip_waypoints(trip_id)');
  await knex.raw('CREATE INDEX idx_trip_waypoints_city_name ON trip_waypoints(city_name)');

  // ════════════════════════════════════════════════════════════════════════
  // 7. BOOKINGS  (depends on: trips, users, trip_waypoints)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('bookings', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('trip_id').notNullable()
      .references('id').inTable('trips').onDelete('CASCADE');
    t.uuid('passenger_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.integer('num_seats').notNullable().defaultTo(1);
    t.decimal('total_price', 10, 2).notNullable();
    t.string('status', 20).notNullable().defaultTo('pending');
    t.string('payment_status', 20).notNullable().defaultTo('unpaid');
    t.string('payment_method');
    t.text('cancel_reason');
    t.uuid('boarding_waypoint_id').nullable()
      .references('id').inTable('trip_waypoints').onDelete('SET NULL');
    t.timestamps(true, true);

    t.unique(['passenger_id', 'trip_id']);
  });

  await knex.raw('CREATE INDEX idx_bookings_trip ON bookings(trip_id)');
  await knex.raw('CREATE INDEX idx_bookings_passenger ON bookings(passenger_id)');
  await knex.raw('CREATE INDEX idx_bookings_status ON bookings(status)');
  await knex.raw('CREATE INDEX idx_bookings_boarding_waypoint ON bookings(boarding_waypoint_id)');

  // ════════════════════════════════════════════════════════════════════════
  // 8. REVIEWS  (depends on: bookings, trips, users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('reviews', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('booking_id').references('id').inTable('bookings').onDelete('SET NULL');
    t.uuid('trip_id').references('id').inTable('trips').onDelete('SET NULL');
    t.uuid('reviewer_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.uuid('reviewee_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.string('review_type', 30).notNullable();
    t.integer('rating').notNullable();
    t.integer('punctuality_rating');
    t.integer('cleanliness_rating');
    t.integer('communication_rating');
    t.integer('driving_rating');
    t.text('comment');
    t.boolean('is_anonymous').defaultTo(false);
    t.boolean('is_flagged').defaultTo(false);
    t.text('flag_reason');
    t.boolean('is_active').defaultTo(true);
    t.timestamps(true, true);
    t.timestamp('deleted_at');
  });

  await knex.raw(`
    ALTER TABLE reviews
      ADD CONSTRAINT reviews_review_type_check
        CHECK (review_type IN ('passenger_to_driver', 'driver_to_passenger'))
  `);

  await knex.raw('CREATE INDEX idx_reviews_reviewee ON reviews(reviewee_id)');
  await knex.raw('CREATE INDEX idx_reviews_booking ON reviews(booking_id)');

  // ════════════════════════════════════════════════════════════════════════
  // 9. CHATS  (depends on: users, trips)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('chats', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user1_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.uuid('user2_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.uuid('trip_id')
      .references('id').inTable('trips').onDelete('CASCADE');
    t.uuid('last_message_id');
    t.timestamp('last_message_at');
    t.text('last_message_content');
    t.timestamps(true, true);

    t.index(['user1_id']);
    t.index(['user2_id']);
    t.index(['trip_id']);
  });

  await knex.raw(`
    CREATE UNIQUE INDEX chats_participants_trip_unique
    ON chats (
      LEAST(user1_id, user2_id),
      GREATEST(user1_id, user2_id),
      trip_id
    )
  `);

  // ════════════════════════════════════════════════════════════════════════
  // 10. MESSAGES  (depends on: chats, users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('messages', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('chat_id').notNullable()
      .references('id').inTable('chats').onDelete('CASCADE');
    t.uuid('sender_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.text('content').notNullable();
    t.string('type').defaultTo('text');
    t.timestamp('read_at');
    t.timestamp('delivered_at');
    t.text('media_url');
    t.integer('duration');
    t.float('latitude');
    t.float('longitude');
    t.uuid('reply_to_id').references('id').inTable('messages').onDelete('SET NULL');
    t.jsonb('metadata').nullable();
    t.timestamps(true, true);

    t.index(['chat_id', 'created_at']);
    t.index(['sender_id']);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 11. MESSAGE_REACTIONS  (depends on: messages, users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('message_reactions', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('message_id').notNullable()
      .references('id').inTable('messages').onDelete('CASCADE');
    t.uuid('user_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.string('emoji', 10).notNullable();
    t.timestamp('created_at').defaultTo(knex.fn.now());
    t.unique(['message_id', 'user_id']);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 12. NOTIFICATIONS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('notifications', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.string('type', 50).notNullable().defaultTo('system');
    t.string('title', 255).notNullable();
    t.text('message').notNullable();
    t.string('icon', 50).defaultTo('notifications');
    t.string('color', 30).defaultTo('green');
    t.jsonb('data').defaultTo('{}');
    t.string('action_url', 500);
    t.boolean('is_read').defaultTo(false);
    t.timestamp('read_at');
    // Push notification fields
    t.boolean('push_sent').notNullable().defaultTo(false);
    t.timestamp('push_sent_at').nullable();
    t.text('push_error').nullable();
    t.string('channel').notNullable().defaultTo('in_app');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw('CREATE INDEX idx_notifications_user_id ON notifications(user_id)');
  await knex.raw('CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = false');
  await knex.raw('CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC)');

  // ════════════════════════════════════════════════════════════════════════
  // 13. OTP_VERIFICATIONS  (no FK deps)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('otp_verifications', (t) => {
    t.increments('id').primary();
    t.string('phone').notNullable();
    t.string('otp_hash').notNullable();
    t.string('role').defaultTo('passenger');
    t.timestamp('expires_at').notNullable();
    t.timestamps(true, true);
    t.index(['phone', 'otp_hash']);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 14. RIDES  (depends on: users, vehicles)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('rides', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('passenger_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.uuid('driver_id').nullable()
      .references('id').inTable('users').onDelete('SET NULL');
    t.uuid('vehicle_id').nullable()
      .references('id').inTable('vehicles').onDelete('SET NULL');

    t.string('status', 20).notNullable().defaultTo('searching');

    // Pickup
    t.decimal('pickup_lat', 10, 7).notNullable();
    t.decimal('pickup_lng', 10, 7).notNullable();
    t.text('pickup_address').notNullable();
    // Dropoff
    t.decimal('dropoff_lat', 10, 7).notNullable();
    t.decimal('dropoff_lng', 10, 7).notNullable();
    t.text('dropoff_address').notNullable();

    // Route metrics
    t.integer('distance_meters').nullable();
    t.integer('duration_seconds').nullable();

    // Pricing (centimes)
    t.integer('base_fare').nullable();
    t.decimal('surge_multiplier', 4, 2).defaultTo(1.00);
    t.integer('final_fare').nullable();

    // Payment
    t.string('payment_method', 20).defaultTo('cash');
    t.string('payment_status', 20).defaultTo('pending');

    // Cancellation
    t.string('cancelled_by', 20).nullable();
    t.text('cancel_reason').nullable();

    // Lifecycle
    t.timestamp('driver_arrived_at').nullable();
    t.timestamp('started_at').nullable();
    t.timestamp('completed_at').nullable();
    t.timestamps(true, true);
  });

  await knex.raw(`
    ALTER TABLE rides
      ADD CONSTRAINT rides_status_check
        CHECK (status IN ('searching','matched','driver_arriving','in_progress','completed','cancelled')),
      ADD CONSTRAINT rides_payment_method_check
        CHECK (payment_method IN ('cash','cib','edahabia')),
      ADD CONSTRAINT rides_payment_status_check
        CHECK (payment_status IN ('pending','paid','refunded')),
      ADD CONSTRAINT rides_cancelled_by_check
        CHECK (cancelled_by IS NULL OR cancelled_by IN ('passenger','driver','system'))
  `);

  await knex.raw('CREATE INDEX idx_rides_status ON rides(status)');
  await knex.raw('CREATE INDEX idx_rides_passenger ON rides(passenger_id)');
  await knex.raw('CREATE INDEX idx_rides_driver ON rides(driver_id) WHERE driver_id IS NOT NULL');
  await knex.raw('CREATE INDEX idx_rides_created_at ON rides(created_at DESC)');

  // ════════════════════════════════════════════════════════════════════════
  // 15. SURGE_PRICING_RULES  (depends on: wilayas)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('surge_pricing_rules', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.integer('wilaya_code').nullable()
      .references('code').inTable('wilayas').onDelete('SET NULL');
    t.string('name', 200).notNullable();
    t.decimal('multiplier', 4, 2).notNullable();
    t.timestamp('starts_at').notNullable();
    t.timestamp('ends_at').notNullable();
    t.boolean('is_active').defaultTo(true);
    t.timestamps(true, true);
  });

  await knex.raw('CREATE INDEX idx_surge_active ON surge_pricing_rules(is_active, starts_at, ends_at)');
  await knex.raw('CREATE INDEX idx_surge_wilaya ON surge_pricing_rules(wilaya_code) WHERE wilaya_code IS NOT NULL');

  // ════════════════════════════════════════════════════════════════════════
  // 16. EARNINGS  (depends on: users, rides, bookings)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('earnings', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('driver_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.uuid('ride_id').nullable()
      .references('id').inTable('rides').onDelete('SET NULL');
    t.uuid('booking_id').nullable()
      .references('id').inTable('bookings').onDelete('SET NULL');
    t.integer('gross_amount').notNullable();
    t.integer('platform_fee').notNullable();
    t.integer('net_amount').notNullable();
    t.timestamp('earned_at').notNullable().defaultTo(knex.fn.now());
    t.timestamps(true, true);
  });

  await knex.raw('CREATE INDEX idx_earnings_driver_date ON earnings(driver_id, earned_at DESC)');
  await knex.raw('CREATE INDEX idx_earnings_ride ON earnings(ride_id) WHERE ride_id IS NOT NULL');
  await knex.raw('CREATE INDEX idx_earnings_booking ON earnings(booking_id) WHERE booking_id IS NOT NULL');

  // ════════════════════════════════════════════════════════════════════════
  // 17. RATINGS  (depends on: rides, users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('ratings', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('ride_id').notNullable()
      .references('id').inTable('rides').onDelete('CASCADE');
    t.uuid('reviewer_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.uuid('reviewee_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.smallint('score').notNullable();
    t.text('comment').nullable();
    t.timestamps(true, true);
    t.unique(['ride_id', 'reviewer_id'], { indexName: 'unique_ride_reviewer' });
  });

  await knex.raw('CREATE INDEX idx_ratings_reviewee ON ratings(reviewee_id)');
  await knex.raw('CREATE INDEX idx_ratings_ride ON ratings(ride_id)');

  // ════════════════════════════════════════════════════════════════════════
  // 18. TRIP_REQUESTS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('trip_requests', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('passenger_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.integer('from_wilaya_code').notNullable();
    t.integer('to_wilaya_code').notNullable();
    t.date('date').notNullable();
    t.integer('seats').notNullable().defaultTo(1);
    t.string('status', 20).notNullable().defaultTo('open');
    t.timestamp('expires_at').notNullable()
      .defaultTo(knex.raw("NOW() + INTERVAL '7 days'"));
    t.timestamps(true, true);
  });

  await knex.raw(`
    ALTER TABLE trip_requests
      ADD CONSTRAINT trip_requests_status_check
        CHECK (status IN ('open','fulfilled','expired','cancelled'))
  `);

  // ════════════════════════════════════════════════════════════════════════
  // 19. IDENTITY_VERIFICATIONS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('identity_verifications', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.string('status', 20).defaultTo('pending');

    // ID Card
    t.text('id_card_front_url');
    t.text('id_card_back_url');
    t.string('id_card_number', 50);

    // Parsed card data (MRZ)
    t.string('card_last_name', 100);
    t.string('card_first_name', 100);
    t.string('card_dob', 20);
    t.string('card_expiry', 20);
    t.string('card_number', 50);

    // Face
    t.text('selfie_url');
    t.float('liveness_score');
    t.float('face_match_score');

    // Video liveness (v2)
    t.text('video_url');
    t.string('role', 20).defaultTo('passenger');
    t.float('ai_score');
    t.float('antispoof_score');
    t.jsonb('ai_raw_result');
    t.timestamp('processed_at');

    // Admin review
    t.uuid('reviewed_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('reviewed_at');
    t.text('rejection_reason');
    t.integer('attempt_count').defaultTo(1);

    t.timestamps(true, true);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 20. GIFT_CARDS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('gift_cards', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('code', 50).notNullable().unique();
    t.decimal('amount', 10, 2).notNullable();
    t.boolean('is_used').defaultTo(false);
    t.uuid('used_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('used_at');
    t.timestamp('expires_at');
    t.timestamps(true, true);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 21. VEHICLE_PHOTOS  (depends on: vehicles)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('vehicle_photos', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('vehicle_id').notNullable()
      .references('id').inTable('vehicles').onDelete('CASCADE');
    t.string('url').notNullable();
    t.string('label').defaultTo('other');
    t.integer('display_order').defaultTo(0);
    t.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // ════════════════════════════════════════════════════════════════════════
  // 22. VEHICLE_DOCUMENTS  (depends on: vehicles, users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('vehicle_documents', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('vehicle_id').notNullable()
      .references('id').inTable('vehicles').onDelete('CASCADE');
    t.string('type').notNullable();
    t.string('file_url').notNullable();
    t.string('file_name');
    t.string('status', 20).notNullable().defaultTo('pending');
    t.text('rejection_reason');
    t.timestamp('uploaded_at').defaultTo(knex.fn.now());
    t.timestamp('reviewed_at');
    t.uuid('reviewed_by').references('id').inTable('users');
  });

  await knex.raw(`
    ALTER TABLE vehicle_documents
      ADD CONSTRAINT vehicle_documents_status_check
        CHECK (status IN ('pending','approved','rejected'))
  `);

  // ════════════════════════════════════════════════════════════════════════
  // 23. FACE_EMBEDDINGS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('face_embeddings', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.specificType('embedding', 'bytea').notNullable();
    t.string('source', 20).defaultTo('selfie');
    t.float('quality_score');
    t.timestamps(true, true);
    t.index('user_id');
  });

  // ════════════════════════════════════════════════════════════════════════
  // 24. PLATFORM_SETTINGS  (no deps)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('platform_settings', (t) => {
    t.increments('id');
    t.string('platformName').defaultTo('RohWinBghit');
    t.string('language').defaultTo('fr');
    t.integer('commission').defaultTo(10);
    t.integer('minPrice').defaultTo(200);
    t.integer('maxPrice').defaultTo(15000);
    t.boolean('mandatoryVerification').defaultTo(true);
    t.boolean('rateLimiting').defaultTo(true);
    t.boolean('admin2fa').defaultTo(false);
    t.boolean('welcomeEmail').defaultTo(true);
    t.boolean('bookingNotifications').defaultTo(true);
    t.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // ════════════════════════════════════════════════════════════════════════
  // 25. WALLETS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('wallets', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().unique()
      .references('id').inTable('users').onDelete('CASCADE');
    t.decimal('balance', 10, 2).notNullable().defaultTo(0);
    t.string('currency', 3).notNullable().defaultTo('DZD');
    t.timestamps(true, true);
  });

  // ════════════════════════════════════════════════════════════════════════
  // 26. WALLET_TRANSACTIONS  (depends on: wallets)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('wallet_transactions', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('wallet_id').notNullable()
      .references('id').inTable('wallets').onDelete('CASCADE');
    t.string('type', 30).notNullable();
    t.decimal('amount', 10, 2).notNullable();
    t.decimal('balance_after', 10, 2).notNullable();
    t.string('description', 255);
    t.uuid('reference_id');
    t.string('reference_type', 30);
    t.jsonb('metadata').notNullable().defaultTo('{}');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(`
    ALTER TABLE wallet_transactions
      ADD CONSTRAINT wallet_transactions_type_check
        CHECK (type IN ('recharge_card','recharge_gift','booking_debit','booking_refund','referral_bonus','admin_adjustment'))
  `);

  await knex.raw('CREATE INDEX idx_wallet_tx_wallet_created ON wallet_transactions(wallet_id, created_at DESC)');
  await knex.raw('CREATE INDEX idx_wallet_tx_type ON wallet_transactions(type)');
  await knex.raw('CREATE INDEX idx_wallet_tx_reference ON wallet_transactions(reference_type, reference_id)');

  // ════════════════════════════════════════════════════════════════════════
  // 27. PAYMENT_METHODS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('payment_methods', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.string('type', 20).notNullable();
    t.text('card_number_encrypted').notNullable();
    t.string('card_number_iv', 64).notNullable();
    t.string('card_number_auth_tag', 64).notNullable();
    t.string('card_number_salt', 256).notNullable();
    t.string('last_four', 4).notNullable();
    t.string('cardholder_name', 100).notNullable();
    t.smallint('expiry_month').notNullable();
    t.smallint('expiry_year').notNullable();
    t.boolean('is_default').notNullable().defaultTo(false);
    t.timestamps(true, true);
    t.timestamp('deleted_at');
  });

  await knex.raw(`
    ALTER TABLE payment_methods
      ADD CONSTRAINT payment_methods_type_check
        CHECK (type IN ('cib','edahabia'))
  `);

  await knex.raw('CREATE INDEX idx_payment_methods_user ON payment_methods(user_id) WHERE deleted_at IS NULL');

  // ════════════════════════════════════════════════════════════════════════
  // 28. SUPPORT_TICKETS  (depends on: users)
  // ════════════════════════════════════════════════════════════════════════
  await knex.schema.createTable('support_tickets', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable()
      .references('id').inTable('users').onDelete('CASCADE');
    t.string('subject', 200).notNullable();
    t.text('message').notNullable();
    t.string('status', 20).notNullable().defaultTo('open');
    t.text('admin_response');
    t.timestamps(true, true);
  });

  await knex.raw(`
    ALTER TABLE support_tickets
      ADD CONSTRAINT support_tickets_status_check
        CHECK (status IN ('open','in_progress','resolved','closed'))
  `);

  await knex.raw('CREATE INDEX idx_support_tickets_user ON support_tickets(user_id, created_at DESC)');
  await knex.raw('CREATE INDEX idx_support_tickets_status ON support_tickets(status)');
};

// ══════════════════════════════════════════════════════════════════════════
// DOWN — drop all tables in reverse dependency order
// ══════════════════════════════════════════════════════════════════════════
exports.down = async function (knex) {
  const tables = [
    'support_tickets',
    'payment_methods',
    'wallet_transactions',
    'wallets',
    'platform_settings',
    'face_embeddings',
    'vehicle_documents',
    'vehicle_photos',
    'gift_cards',
    'identity_verifications',
    'trip_requests',
    'ratings',
    'earnings',
    'surge_pricing_rules',
    'rides',
    'otp_verifications',
    'notifications',
    'message_reactions',
    'messages',
    'chats',
    'reviews',
    'bookings',
    'trip_waypoints',
    'trips',
    'routes',
    'vehicles',
    'users',
    'wilayas',
  ];

  for (const table of tables) {
    await knex.schema.dropTableIfExists(table);
  }
};
