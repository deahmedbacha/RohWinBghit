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
    'passenger@rohwinbghit.com'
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

  // 3. Insert 8 Trips
  const today = new Date();
  const getFutureDate = (days) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return d;
  };

  const tripsData = [
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 16, // Alger
      from_city: 'Alger Center',
      to_wilaya_id: 31, // Oran
      to_city: 'Oran Ville',
      departure_time: getFutureDate(1),
      available_seats: 3,
      price_per_seat: 1200.00,
      description: 'Trajet matinal, départ à l’heure.',
      status: 'active'
    },
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 31, // Oran
      to_wilaya_id: 16, // Alger
      from_city: 'Oran',
      to_city: 'Alger',
      departure_time: getFutureDate(2),
      available_seats: 4,
      price_per_seat: 1100.00,
      description: 'Retour sur Alger.',
      status: 'active'
    },
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 16, // Alger
      to_wilaya_id: 25, // Constantine
      from_city: 'Alger',
      to_city: 'Constantine',
      departure_time: getFutureDate(1),
      available_seats: 2,
      price_per_seat: 1500.00,
      description: 'Voyage direct vers Constantine.',
      status: 'active'
    },
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 25, // Constantine
      to_wilaya_id: 16, // Alger
      from_city: 'Constantine',
      to_city: 'Alger',
      departure_time: getFutureDate(3),
      available_seats: 3,
      price_per_seat: 1400.00,
      description: 'Départ l’après midi.',
      status: 'active'
    },
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 16, // Alger
      to_wilaya_id: 6, // Bejaia
      from_city: 'Alger',
      to_city: 'Bejaia City',
      departure_time: getFutureDate(1),
      available_seats: 4,
      price_per_seat: 800.00,
      description: 'Trajet rapide par l’autoroute.',
      status: 'active'
    },
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 16, // Alger
      to_wilaya_id: 15, // Tizi Ouzou
      from_city: 'Alger',
      to_city: 'Tizi Ouzou',
      departure_time: getFutureDate(2),
      available_seats: 4,
      price_per_seat: 350.00,
      description: 'Navette quotidienne.',
      status: 'active'
    },
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 16, // Alger
      to_wilaya_id: 9, // Blida
      from_city: 'Alger',
      to_city: 'Blida',
      departure_time: getFutureDate(1),
      available_seats: 4,
      price_per_seat: 200.00,
      description: 'Petit trajet.',
      status: 'active'
    },
    {
      driver_id: driver.id,
      vehicle_id: vehicle.id,
      from_wilaya_id: 16, // Alger
      to_wilaya_id: 23, // Annaba
      from_city: 'Alger',
      to_city: 'Annaba',
      departure_time: getFutureDate(4),
      available_seats: 3,
      price_per_seat: 2000.00,
      description: 'Long trajet vers l’est.',
      status: 'active'
    }
  ];

  const trips = await knex('trips').insert(tripsData).returning('*');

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

  console.log('Seeding with 8 trips completed successfully!');
};
