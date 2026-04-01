const bcrypt = require('bcryptjs');

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> } 
 */
exports.seed = async function (knex) {
  // Deleting existing entries
  await knex('bookings').del();
  await knex('trips').del();
  await knex('vehicles').del();
  await knex('users').whereIn('email', [
    'admin@rohwinbghit.com',
    'driver@rohwinbghit.com',
    'passenger@rohwinbghit.com',
    'mobile@rohwinbghit.com'
  ]).del();

  const salt = await bcrypt.genSalt(10);
  const password = await bcrypt.hash('password123', salt);

  // 1. Insert Users
  const [admin, driver, passenger] = await knex('users').insert([
    {
      first_name: 'Admin',
      last_name: 'System',
      email: 'admin@rohwinbghit.com',
      phone: '0000000001',
      password: password,
      role: 'admin',
      is_verified: true,
      is_active: true
    },
    {
      first_name: 'Ahmed',
      last_name: 'Driver',
      email: 'driver@rohwinbghit.com',
      phone: '0000000002',
      password: password,
      role: 'driver',
      is_verified: true,
      is_active: true
    },
    {
      first_name: 'Sarah',
      last_name: 'Passenger',
      email: 'passenger@rohwinbghit.com',
      phone: '0000000003',
      password: password,
      role: 'passenger',
      is_verified: true,
      is_active: true
    },
    {
      first_name: 'Mobile',
      last_name: 'Tester',
      email: 'mobile@rohwinbghit.com',
      phone: '0000000004',
      password: password,
      role: 'passenger',
      is_verified: true,
      is_active: true
    }
  ]).returning('*');

  // 2. Insert Vehicle for Driver
  const [vehicle] = await knex('vehicles').insert([
    {
      owner_id: driver.id,
      make: 'Dacia',
      model: 'Logan',
      year: 2022,
      color: 'Gris',
      license_plate_encrypted: 'XYZ-123',
      is_verified: true
    }
  ]).returning('*');

  // 3. Insert 20 Trips across Algeria
  const today = new Date();
  const getFutureDate = (days, hours, minutes) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    d.setHours(hours, minutes, 0, 0);
    return d;
  };

  const tripsData = [
    // === ALGER origin ===
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger Centre', to_wilaya_id: 31, to_city: 'Oran', departure_time: getFutureDate(1, 7, 30), duration_minutes: 270, available_seats: 3, price_per_seat: 1200.00, description: 'Trajet matinal, départ à l\'heure.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 25, to_city: 'Constantine', departure_time: getFutureDate(1, 9, 0), duration_minutes: 300, available_seats: 2, price_per_seat: 1500.00, description: 'Voyage direct vers Constantine.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 6, to_city: 'Béjaïa Ville', departure_time: getFutureDate(1, 14, 15), duration_minutes: 180, available_seats: 4, price_per_seat: 800.00, description: 'Trajet rapide par l\'autoroute.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 15, to_city: 'Tizi Ouzou', departure_time: getFutureDate(2, 6, 45), duration_minutes: 90, available_seats: 4, price_per_seat: 350.00, description: 'Navette quotidienne.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 9, to_city: 'Blida', departure_time: getFutureDate(1, 8, 30), duration_minutes: 45, available_seats: 4, price_per_seat: 200.00, description: 'Petit trajet, départ matin.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 23, to_city: 'Annaba', departure_time: getFutureDate(4, 5, 0), duration_minutes: 420, available_seats: 3, price_per_seat: 2000.00, description: 'Long trajet vers l\'est.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 19, to_city: 'Sétif Centre', departure_time: getFutureDate(2, 6, 0), duration_minutes: 210, available_seats: 3, price_per_seat: 1100.00, description: 'Départ 6h du matin, arrivée en matinée.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 13, to_city: 'Tlemcen', departure_time: getFutureDate(3, 10, 30), duration_minutes: 360, available_seats: 2, price_per_seat: 1800.00, description: 'Trajet Alger–Tlemcen, véhicule climatisé.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 43, to_city: 'Mila', departure_time: getFutureDate(5, 7, 0), duration_minutes: 270, available_seats: 4, price_per_seat: 1300.00, description: 'Confortable, climatisé.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 16, from_city: 'Alger', to_wilaya_id: 35, to_city: 'Boumerdès', departure_time: getFutureDate(1, 16, 45), duration_minutes: 40, available_seats: 4, price_per_seat: 250.00, description: 'Petit trajet côtier.', status: 'active' },

    // === Return trips ===
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 31, from_city: 'Oran', to_wilaya_id: 16, to_city: 'Alger', departure_time: getFutureDate(2, 13, 0), duration_minutes: 270, available_seats: 4, price_per_seat: 1100.00, description: 'Retour sur Alger.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 25, from_city: 'Constantine', to_wilaya_id: 16, to_city: 'Alger', departure_time: getFutureDate(3, 15, 30), duration_minutes: 300, available_seats: 3, price_per_seat: 1400.00, description: 'Départ l\'après-midi.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 6, from_city: 'Béjaïa', to_wilaya_id: 16, to_city: 'Alger', departure_time: getFutureDate(4, 9, 15), duration_minutes: 180, available_seats: 2, price_per_seat: 750.00, description: 'Retour Béjaïa–Alger.', status: 'active' },

    // === Other regional routes ===
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 31, from_city: 'Oran', to_wilaya_id: 13, to_city: 'Tlemcen', departure_time: getFutureDate(2, 11, 0), duration_minutes: 120, available_seats: 3, price_per_seat: 500.00, description: 'Trajet rapide ouest.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 25, from_city: 'Constantine', to_wilaya_id: 23, to_city: 'Annaba', departure_time: getFutureDate(2, 14, 0), duration_minutes: 150, available_seats: 4, price_per_seat: 600.00, description: 'Trajet est–est.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 19, from_city: 'Sétif', to_wilaya_id: 25, to_city: 'Constantine', departure_time: getFutureDate(3, 8, 45), duration_minutes: 120, available_seats: 3, price_per_seat: 700.00, description: 'Traversée des hauts plateaux.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 9, from_city: 'Blida', to_wilaya_id: 16, to_city: 'Alger', departure_time: getFutureDate(1, 18, 0), duration_minutes: 45, available_seats: 4, price_per_seat: 180.00, description: 'Navette Blida–Alger.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 23, from_city: 'Annaba', to_wilaya_id: 25, to_city: 'Constantine', departure_time: getFutureDate(5, 10, 15), duration_minutes: 150, available_seats: 3, price_per_seat: 550.00, description: 'Trajet côtier est.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 13, from_city: 'Tlemcen', to_wilaya_id: 31, to_city: 'Oran', departure_time: getFutureDate(4, 16, 30), duration_minutes: 120, available_seats: 4, price_per_seat: 480.00, description: 'Liaison Tlemcen–Oran.', status: 'active' },
    { driver_id: driver.id, vehicle_id: vehicle.id, from_wilaya_id: 6, from_city: 'Béjaïa', to_wilaya_id: 15, to_city: 'Tizi Ouzou', departure_time: getFutureDate(3, 7, 0), duration_minutes: 90, available_seats: 3, price_per_seat: 400.00, description: 'Route de mer en Kabylie.', status: 'active' },
  ];

  const tripsToInsert = tripsData.map(t => ({ ...t, total_seats: t.available_seats, price_per_seat: t.price_per_seat }));
  const trips = await knex('trips').insert(tripsToInsert).returning('*');

  // 4. Insert Booking for Passenger on the first trip
  await knex('bookings').insert([
    {
      trip_id: trips[0].id,
      passenger_id: passenger.id,
      num_seats: 1,
      total_price: 1200.00,
      status: 'confirmed',
      payment_status: 'paid',
      payment_method: 'wallet'
    }
  ]);

  console.log('Seeding with 20 trips completed successfully!');

  // 5. Insert Gift Cards
  const now = new Date();
  const nextMonth = new Date(now);
  nextMonth.setMonth(now.getMonth() + 1);
  const lastMonth = new Date(now);
  lastMonth.setMonth(now.getMonth() - 1);

  await knex('gift_cards').insert([
    {
      code: 'GIFT-1000DA',
      amount: 1000.00,
      is_used: false,
      expires_at: nextMonth
    },
    {
      code: 'PROMO-2000DA',
      amount: 2000.00,
      is_used: false,
      expires_at: nextMonth
    },
    {
      code: 'MEGA-5000DA',
      amount: 5000.00,
      is_used: false,
      expires_at: nextMonth
    },
    {
      code: 'EXPIRED-500',
      amount: 500.00,
      is_used: false,
      expires_at: lastMonth // Already expired
    }
  ]);

  console.log('Seeding gift cards completed successfully!');
};
