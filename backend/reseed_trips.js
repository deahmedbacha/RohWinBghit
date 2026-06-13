require('dotenv').config();
process.env.DB_HOST = '/tmp';
const knex = require('knex')(require('./knexfile').development);

async function run() {
  console.log('Deleting old trips...');
  await knex('trip_waypoints').del();
  await knex('bookings').del();
  await knex('reviews').del();
  await knex('trips').del();

  const users = await knex('users').where('is_active', true).returning('*');
  const drivers = users.filter(u => u.role === 'driver');
  const vehicles = await knex('vehicles').returning('*');

  if (drivers.length === 0 || vehicles.length === 0) {
      console.log('No drivers or vehicles found. Exiting.');
      process.exit(1);
  }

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
  ];

  const hours = [6, 7, 8, 9, 10, 12, 14, 16, 17, 18, 20];
  const descriptions = [
    'Trajet direct, départ à l\'heure. Climatisation.',
    'Véhicule confortable, musique ou calme au choix.',
    'Navette quotidienne, bagages acceptés.',
    'Départ matinal, arrivée garantie avant midi.',
    'Climatisé, non-fumeur, pas d\'animaux.',
  ];

  const today = new Date();
  const tripsData = [];
  let idx = 0;

  for (let dayOffset = 1; dayOffset <= 14; dayOffset++) {
    const tripsPerDay = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < tripsPerDay; i++) {
      const route = popularRoutes[idx % popularRoutes.length];
      const driverIdx = idx % drivers.length;
      const driverVehicles = vehicles.filter(v => v.owner_id === drivers[driverIdx].id);
      if (driverVehicles.length === 0) { idx++; continue; }
      
      const vehicle = driverVehicles[0];
      const hour = hours[idx % hours.length];
      const d = new Date(today);
      d.setDate(d.getDate() + dayOffset);
      d.setHours(hour, 0, 0, 0);
      const seats = 2 + Math.floor(Math.random() * 3);

      tripsData.push({
        driver_id: drivers[driverIdx].id,
        vehicle_id: vehicle.id,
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
  console.log(`Created ${trips.length} new trips!`);

  // adding waypoints
  const longTrips = trips.filter(t => (t.from_wilaya_id === 16 && t.to_wilaya_id === 31) || (t.from_wilaya_id === 16 && t.to_wilaya_id === 25)).slice(0, 6);
  const waypointsData = [];
  for (const trip of longTrips) {
    if (trip.to_wilaya_id === 31) {
      waypointsData.push({ trip_id: trip.id, city_name: 'Chlef', wilaya_code: '2', stop_order: 1, estimated_arrival: '10:30', stop_duration_minutes: 10, available_seats_from_here: trip.available_seats, price_from_here: 1500 });
    } else if (trip.to_wilaya_id === 25) {
      waypointsData.push({ trip_id: trip.id, city_name: 'Sétif', wilaya_code: '19', stop_order: 1, estimated_arrival: '12:00', stop_duration_minutes: 15, available_seats_from_here: trip.available_seats, price_from_here: 1200 });
    }
  }
  if (waypointsData.length > 0) {
    await knex('trip_waypoints').insert(waypointsData);
    console.log(`Added ${waypointsData.length} waypoints.`);
  }

  console.log('Seed complete!');
  process.exit(0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
