require('dotenv').config();
process.env.DB_HOST = 'localhost';
const knex = require('knex')(require('./knexfile').development);

async function run() {
  // Get all drivers and vehicles
  const drivers = await knex('users').where({ is_active: true, role: 'driver' });
  const vehicles = await knex('vehicles');
  
  if (drivers.length < 2 || vehicles.length === 0) {
    console.log('Need at least 2 drivers. Found:', drivers.length);
    process.exit(1);
  }

  // Pick 2 different drivers from the existing ones (skip the first one who already has a trip)
  const d1 = drivers[1] || drivers[0];
  const d2 = drivers[2] || drivers[0];

  const v1 = vehicles.find(v => v.owner_id === d1.id) || vehicles[0];
  const v2 = vehicles.find(v => v.owner_id === d2.id) || vehicles[1] || vehicles[0];

  const trips = [
    {
      driver_id: d1.id,
      vehicle_id: v1.id,
      from_wilaya_id: 31,
      from_city: 'Oran Centre',
      from_latitude: 35.6911,
      from_longitude: -0.64167,
      to_wilaya_id: 16,
      to_city: 'Alger Centre',
      to_latitude: 36.7525,
      to_longitude: 3.04197,
      departure_date: '2026-05-23',
      departure_time: '2026-05-23T10:30:00.000Z',
      estimated_arrival: '2026-05-23T15:00:00.000Z',
      distance_km: 430,
      duration_minutes: 270,
      available_seats: 2,
      total_seats: 2,
      price_per_seat: 900,
      total_price: 1800,
      luggage_allowed: true,
      smoking_allowed: false,
      pets_allowed: false,
      instant_booking: true,
      description: 'Autoroute directe, sans arrêts. Climatisation auto.',
      status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
    },
    {
      driver_id: d2.id,
      vehicle_id: v2.id,
      from_wilaya_id: 31,
      from_city: 'Oran Centre',
      from_latitude: 35.6911,
      from_longitude: -0.64167,
      to_wilaya_id: 16,
      to_city: 'Alger Centre',
      to_latitude: 36.7525,
      to_longitude: 3.04197,
      departure_date: '2026-05-23',
      departure_time: '2026-05-23T14:00:00.000Z',
      estimated_arrival: '2026-05-23T18:30:00.000Z',
      distance_km: 430,
      duration_minutes: 270,
      available_seats: 4,
      total_seats: 4,
      price_per_seat: 850,
      total_price: 3400,
      luggage_allowed: true,
      smoking_allowed: false,
      pets_allowed: true,
      instant_booking: false,
      description: 'Départ après-midi, véhicule confortable. Pause café prévue.',
      status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
    }
  ];

  const inserted = await knex('trips').insert(trips).returning('*');
  console.log(`✅ Added ${inserted.length} new Oran → Alger trips for May 23!`);
  inserted.forEach(t => {
    console.log(`   → Trip ${t.id}: ${t.departure_time} | ${t.price_per_seat} DA | ${t.available_seats} seats`);
  });

  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
