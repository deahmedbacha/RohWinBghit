if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run test seed in production');

const bcrypt = require('bcryptjs');

/**
 * Core test data seed — creates users, vehicles, trips, bookings, reviews
 * All IDs are dynamic (no hardcoded UUIDs).
 */
exports.seed = async function (knex) {
  // ── Clean slate (reverse FK order) ────────────────────────────────────
  await knex('reviews').del();
  await knex('bookings').del();
  await knex('trip_waypoints').del();
  await knex('trips').del();
  await knex('vehicles').del();
  await knex('wallets').del();
  await knex('users').del();

  const password = await bcrypt.hash('password123', 10);

  // ════════════════════════════════════════════════════════════════════════
  // 1. USERS — 1 admin + 5 drivers + 4 passengers = 10 users
  // ════════════════════════════════════════════════════════════════════════
  const usersData = [
    // Admin
    { first_name: 'Admin', last_name: 'System', email: 'admin@rohwinbghit.com', phone: '550000001', password, role: 'admin', is_verified: true, is_active: true, wilaya_code: 16, city: 'Alger Centre' },
    // Drivers
    { first_name: 'Karim', last_name: 'Benali', email: 'karim@rohwinbghit.com', phone: '550000002', password, role: 'driver', is_verified: true, is_active: true, wilaya_code: 16, city: 'Bab Ezzouar', rating_avg: 4.80, rating_count: 42, completed_rides: 120, driver_score: 95.50 },
    { first_name: 'Yasmine', last_name: 'Meziane', email: 'yasmine@rohwinbghit.com', phone: '550000003', password, role: 'driver', is_verified: true, is_active: true, wilaya_code: 31, city: 'Oran Centre', rating_avg: 4.65, rating_count: 28, completed_rides: 85, driver_score: 92.00 },
    { first_name: 'Mehdi', last_name: 'Boudiaf', email: 'mehdi@rohwinbghit.com', phone: '550000004', password, role: 'driver', is_verified: true, is_active: true, wilaya_code: 25, city: 'Constantine', rating_avg: 4.90, rating_count: 63, completed_rides: 200, driver_score: 98.00 },
    { first_name: 'Sarah', last_name: 'Hamidi', email: 'sarah.h@rohwinbghit.com', phone: '550000005', password, role: 'driver', is_verified: true, is_active: true, wilaya_code: 19, city: 'Sétif Centre', rating_avg: 4.50, rating_count: 15, completed_rides: 45, driver_score: 88.00 },
    { first_name: 'Rachid', last_name: 'Khelifi', email: 'rachid@rohwinbghit.com', phone: '550000006', password, role: 'driver', is_verified: true, is_active: true, wilaya_code: 6, city: 'Béjaïa', rating_avg: 4.70, rating_count: 35, completed_rides: 100, driver_score: 93.50 },
    // Passengers
    { first_name: 'Amina', last_name: 'Ferhat', email: 'amina@rohwinbghit.com', phone: '550000007', password, role: 'passenger', is_verified: true, is_active: true, wilaya_code: 16, city: 'Alger Centre' },
    { first_name: 'Youcef', last_name: 'Djaballah', email: 'youcef@rohwinbghit.com', phone: '550000008', password, role: 'passenger', is_verified: true, is_active: true, wilaya_code: 9, city: 'Blida' },
    { first_name: 'Lina', last_name: 'Bouzid', email: 'lina@rohwinbghit.com', phone: '550000009', password, role: 'passenger', is_verified: true, is_active: true, wilaya_code: 15, city: 'Tizi Ouzou' },
    { first_name: 'Mobile', last_name: 'Tester', email: 'mobile@rohwinbghit.com', phone: '550000010', password, role: 'passenger', is_verified: true, is_active: true, wilaya_code: 16, city: 'Alger Centre' },
  ];

  const users = await knex('users').insert(usersData).returning('*');
  const userMap = {};
  users.forEach(u => { userMap[u.email] = u; });

  const admin = userMap['admin@rohwinbghit.com'];
  const drivers = [
    userMap['karim@rohwinbghit.com'],
    userMap['yasmine@rohwinbghit.com'],
    userMap['mehdi@rohwinbghit.com'],
    userMap['sarah.h@rohwinbghit.com'],
    userMap['rachid@rohwinbghit.com'],
  ];
  const passengers = [
    userMap['amina@rohwinbghit.com'],
    userMap['youcef@rohwinbghit.com'],
    userMap['lina@rohwinbghit.com'],
    userMap['mobile@rohwinbghit.com'],
  ];

  // ════════════════════════════════════════════════════════════════════════
  // 2. WALLETS — one per user
  // ════════════════════════════════════════════════════════════════════════
  const walletsData = users.map(u => ({
    user_id: u.id,
    balance: u.role === 'passenger' ? 5000.00 : 0,
    currency: 'DZD',
  }));
  await knex('wallets').insert(walletsData);

  // ════════════════════════════════════════════════════════════════════════
  // 3. VEHICLES — one per driver (some have 2)
  // ════════════════════════════════════════════════════════════════════════
  const vehiclesData = [
    { owner_id: drivers[0].id, make: 'Dacia', model: 'Logan', year: 2023, color: 'Gris', license_plate_encrypted: 'ENC-00216-01234', vehicle_type: 'standard', seats: 4, has_ac: true, is_verified: true, is_active: true },
    { owner_id: drivers[0].id, make: 'Renault', model: 'Clio 5', year: 2024, color: 'Blanc', license_plate_encrypted: 'ENC-00216-05678', vehicle_type: 'comfort', seats: 4, has_ac: true, has_wifi: true, is_verified: true, is_active: true },
    { owner_id: drivers[1].id, make: 'Peugeot', model: '308', year: 2022, color: 'Noir', license_plate_encrypted: 'ENC-00231-01234', vehicle_type: 'comfort', seats: 4, has_ac: true, is_verified: true, is_active: true },
    { owner_id: drivers[2].id, make: 'Hyundai', model: 'Tucson', year: 2024, color: 'Bleu', license_plate_encrypted: 'ENC-00225-01234', vehicle_type: 'premium', seats: 5, has_ac: true, has_wifi: true, is_verified: true, is_active: true },
    { owner_id: drivers[3].id, make: 'Volkswagen', model: 'Golf 8', year: 2023, color: 'Rouge', license_plate_encrypted: 'ENC-00219-01234', vehicle_type: 'comfort', seats: 4, has_ac: true, is_verified: true, is_active: true },
    { owner_id: drivers[4].id, make: 'Toyota', model: 'Corolla', year: 2022, color: 'Blanc', license_plate_encrypted: 'ENC-00206-01234', vehicle_type: 'standard', seats: 5, has_ac: true, is_verified: true, is_active: true },
  ];

  const vehicles = await knex('vehicles').insert(vehiclesData).returning('*');

  // ════════════════════════════════════════════════════════════════════════
  // 4. TRIPS — 55 trips across popular routes for the next 2 weeks
  // ════════════════════════════════════════════════════════════════════════
  const popularRoutes = [
    { fw: 16, fc: 'Alger Centre',  tw: 31, tc: 'Oran Centre',       price: 2500, dist: 430, dur: 270 },
    { fw: 31, fc: 'Oran Centre',   tw: 16, tc: 'Alger Centre',       price: 2500, dist: 430, dur: 270 },
    { fw: 16, fc: 'Bab Ezzouar',   tw: 25, tc: 'Constantine Centre', price: 3000, dist: 430, dur: 300 },
    { fw: 25, fc: 'Constantine',    tw: 16, tc: 'Alger Centre',       price: 3000, dist: 430, dur: 300 },
    { fw: 16, fc: 'Alger Centre',  tw: 23, tc: 'Annaba Centre',      price: 3500, dist: 600, dur: 420 },
    { fw: 23, fc: 'Annaba Centre',  tw: 16, tc: 'Alger Centre',       price: 3500, dist: 600, dur: 420 },
    { fw: 16, fc: 'Alger Centre',  tw: 9,  tc: 'Blida Centre',       price: 500,  dist: 50,  dur: 45  },
    { fw: 9,  fc: 'Blida Centre',  tw: 16, tc: 'Alger Centre',       price: 500,  dist: 50,  dur: 45  },
    { fw: 16, fc: 'Alger Centre',  tw: 15, tc: 'Tizi Ouzou Centre',  price: 800,  dist: 105, dur: 90  },
    { fw: 15, fc: 'Tizi Ouzou',    tw: 16, tc: 'Alger Centre',       price: 800,  dist: 105, dur: 90  },
    { fw: 16, fc: 'Alger Centre',  tw: 6,  tc: 'Béjaïa Centre',      price: 1500, dist: 260, dur: 180 },
    { fw: 6,  fc: 'Béjaïa Centre', tw: 16, tc: 'Alger Centre',       price: 1500, dist: 260, dur: 180 },
    { fw: 31, fc: 'Oran Centre',   tw: 13, tc: 'Tlemcen Centre',     price: 1000, dist: 140, dur: 120 },
    { fw: 25, fc: 'Constantine',    tw: 19, tc: 'Sétif Centre',       price: 800,  dist: 130, dur: 100 },
    { fw: 19, fc: 'Sétif Centre',  tw: 16, tc: 'Alger Centre',       price: 2000, dist: 300, dur: 210 },
    { fw: 16, fc: 'Alger Centre',  tw: 35, tc: 'Boumerdès Centre',   price: 400,  dist: 45,  dur: 40  },
    { fw: 9,  fc: 'Blida Centre',  tw: 42, tc: 'Tipaza Centre',      price: 600,  dist: 70,  dur: 60  },
    { fw: 16, fc: 'Bab El Oued',   tw: 2,  tc: 'Chlef Centre',       price: 1200, dist: 200, dur: 150 },
    { fw: 25, fc: 'Constantine',    tw: 23, tc: 'Annaba Centre',      price: 1200, dist: 160, dur: 120 },
    { fw: 31, fc: 'Oran Centre',   tw: 29, tc: 'Mascara Centre',     price: 700,  dist: 100, dur: 80  },
  ];

  const hours = [6, 7, 8, 9, 10, 12, 14, 16, 17, 18, 20];
  const descriptions = [
    'Trajet direct, départ à l\'heure. Climatisation.',
    'Véhicule confortable, musique ou calme au choix.',
    'Navette quotidienne, bagages acceptés.',
    'Départ matinal, arrivée garantie avant midi.',
    'Climatisé, non-fumeur, pas d\'animaux.',
    'Voyage agréable sur autoroute, pauses prévues.',
    'Place arrière large, idéal familles.',
    null,
    'Conducteur expérimenté, 5 étoiles.',
    null,
  ];

  const today = new Date();
  const tripsData = [];
  let idx = 0;

  for (let dayOffset = 1; dayOffset <= 14; dayOffset++) {
    const tripsPerDay = 3 + Math.floor(Math.random() * 3); // 3-5 per day
    for (let i = 0; i < tripsPerDay; i++) {
      const route = popularRoutes[idx % popularRoutes.length];
      const driverIdx = idx % drivers.length;
      const vehicleIdx = driverIdx === 0 ? (idx % 2) : (driverIdx + 1); // driver 0 has 2 vehicles
      const hour = hours[idx % hours.length];
      const d = new Date(today);
      d.setDate(d.getDate() + dayOffset);
      d.setHours(hour, 0, 0, 0);
      const seats = 2 + Math.floor(Math.random() * 3);

      tripsData.push({
        driver_id: drivers[driverIdx].id,
        vehicle_id: vehicles[Math.min(vehicleIdx, vehicles.length - 1)].id,
        from_wilaya_id: route.fw,
        from_city: route.fc,
        to_wilaya_id: route.tw,
        to_city: route.tc,
        departure_date: d.toISOString().split('T')[0],
        departure_time: d.toISOString(),
        distance_km: route.dist,
        duration_minutes: route.dur,
        available_seats: seats,
        total_seats: seats,
        price_per_seat: route.price,
        total_price: route.price * seats,
        luggage_allowed: Math.random() > 0.15,
        smoking_allowed: Math.random() > 0.75,
        pets_allowed: Math.random() > 0.65,
        instant_booking: Math.random() > 0.4,
        description: descriptions[idx % descriptions.length],
        status: 'active',
      });
      idx++;
    }
  }

  const trips = await knex('trips').insert(tripsData).returning('*');
  console.log(`  -> ${trips.length} trips created`);

  // ════════════════════════════════════════════════════════════════════════
  // 5. TRIP_WAYPOINTS — add waypoints to some long-distance trips
  // ════════════════════════════════════════════════════════════════════════
  const longTrips = trips.filter(t =>
    (t.from_wilaya_id === 16 && t.to_wilaya_id === 31) ||
    (t.from_wilaya_id === 16 && t.to_wilaya_id === 25)
  ).slice(0, 6);

  const waypointsData = [];
  for (const trip of longTrips) {
    if (trip.to_wilaya_id === 31) {
      // Alger -> Oran : stop at Chlef
      waypointsData.push({
        trip_id: trip.id, city_name: 'Chlef', wilaya_code: '2',
        stop_order: 1, estimated_arrival: '10:30',
        stop_duration_minutes: 10, available_seats_from_here: trip.available_seats, price_from_here: 1500,
      });
    } else if (trip.to_wilaya_id === 25) {
      // Alger -> Constantine : stop at Sétif
      waypointsData.push({
        trip_id: trip.id, city_name: 'Sétif', wilaya_code: '19',
        stop_order: 1, estimated_arrival: '12:00',
        stop_duration_minutes: 15, available_seats_from_here: trip.available_seats, price_from_here: 1200,
      });
    }
  }
  if (waypointsData.length > 0) {
    await knex('trip_waypoints').insert(waypointsData);
    console.log(`  -> ${waypointsData.length} waypoints created`);
  }

  // ════════════════════════════════════════════════════════════════════════
  // 6. BOOKINGS — passengers book some trips
  // ════════════════════════════════════════════════════════════════════════
  const bookableTrips = trips.slice(0, 12);
  const bookingsData = [];

  bookableTrips.forEach((trip, i) => {
    const passenger = passengers[i % passengers.length];
    // Don't book a driver on their own trip
    if (trip.driver_id === passenger.id) return;
    bookingsData.push({
      trip_id: trip.id,
      passenger_id: passenger.id,
      num_seats: 1,
      total_price: trip.price_per_seat,
      status: i < 4 ? 'confirmed' : i < 8 ? 'pending' : 'completed',
      payment_status: i < 8 ? 'paid' : 'paid',
      payment_method: i % 3 === 0 ? 'cash' : 'wallet',
    });
  });

  const bookings = await knex('bookings').insert(bookingsData).returning('*');
  console.log(`  -> ${bookings.length} bookings created`);

  // Decrement available seats on booked trips
  for (const b of bookings) {
    await knex('trips').where('id', b.trip_id).decrement('available_seats', b.num_seats);
  }

  // ════════════════════════════════════════════════════════════════════════
  // 7. REVIEWS — completed bookings get reviews
  // ════════════════════════════════════════════════════════════════════════
  const completedBookings = bookings.filter(b => b.status === 'completed');
  const reviewsData = [];

  for (const booking of completedBookings) {
    const trip = trips.find(t => t.id === booking.trip_id);
    if (!trip) continue;
    reviewsData.push({
      booking_id: booking.id,
      trip_id: trip.id,
      reviewer_id: booking.passenger_id,
      reviewee_id: trip.driver_id,
      review_type: 'passenger_to_driver',
      rating: 4 + Math.floor(Math.random() * 2), // 4 or 5
      punctuality_rating: 4 + Math.floor(Math.random() * 2),
      cleanliness_rating: 4 + Math.floor(Math.random() * 2),
      communication_rating: 5,
      driving_rating: 4 + Math.floor(Math.random() * 2),
      comment: ['Excellent trajet !', 'Conducteur ponctuel et sympathique.', 'Très bon voyage, je recommande.', 'Confortable, RAS.'][Math.floor(Math.random() * 4)],
      is_anonymous: false,
      is_active: true,
    });
  }

  if (reviewsData.length > 0) {
    await knex('reviews').insert(reviewsData);
    console.log(`  -> ${reviewsData.length} reviews created`);
  }

  // ════════════════════════════════════════════════════════════════════════
  // 8. GIFT CARDS
  // ════════════════════════════════════════════════════════════════════════
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  const lastMonth = new Date();
  lastMonth.setMonth(lastMonth.getMonth() - 1);

  await knex('gift_cards').del();
  await knex('gift_cards').insert([
    { code: 'GIFT-1000',     amount: 1000,  is_used: false, expires_at: nextMonth },
    { code: 'GIFT-2000',     amount: 2000,  is_used: false, expires_at: nextMonth },
    { code: 'GIFT-5000',     amount: 5000,  is_used: false, expires_at: nextMonth },
    { code: 'ROHWIN-SUPER',  amount: 10000, is_used: false, expires_at: nextMonth },
    { code: 'WELCOME500',    amount: 500,   is_used: false, expires_at: nextMonth },
    { code: 'PROMO-SUMMER',  amount: 1500,  is_used: false, expires_at: nextMonth },
    { code: 'TRAVEL-DZ',     amount: 2500,  is_used: false, expires_at: nextMonth },
    { code: 'BONUS-3000',    amount: 3000,  is_used: false, expires_at: nextMonth },
    { code: 'VIP-PASS',      amount: 4000,  is_used: false, expires_at: nextMonth },
    { code: 'LUCKY-777',     amount: 777,   is_used: false, expires_at: nextMonth },
    { code: 'EXPIRED-OLD',   amount: 500,   is_used: false, expires_at: lastMonth },
    { code: 'USED-CARD',     amount: 1000,  is_used: true, used_by: passengers[0].id, used_at: new Date() },
  ]);
  console.log('  -> 12 gift cards created');

  console.log('\n✅ Seed complete!');
};
