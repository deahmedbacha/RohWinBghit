require('dotenv').config();
process.env.DB_HOST = 'localhost';
const knex = require('knex')(require('./knexfile').development);

const CITIES = {
  'Alger Centre':       { w: 16, lat: 36.7525,  lng: 3.04197 },
  'Bab Ezzouar':        { w: 16, lat: 36.7183,  lng: 3.1822 },
  'Bab El Oued':        { w: 16, lat: 36.7900,  lng: 3.0536 },
  'Oran Centre':        { w: 31, lat: 35.6911,  lng: -0.64167 },
  'Constantine':        { w: 25, lat: 36.365,   lng: 6.61472 },
  'Annaba Centre':      { w: 23, lat: 36.9000,  lng: 7.7666 },
  'Blida Centre':       { w: 9,  lat: 36.4700,  lng: 2.8277 },
  'Tizi Ouzou':         { w: 15, lat: 36.7118,  lng: 4.0459 },
  'Béjaïa Centre':      { w: 6,  lat: 36.7558,  lng: 5.0843 },
  'Tlemcen Centre':     { w: 13, lat: 34.8783,  lng: -1.3150 },
  'Sétif Centre':       { w: 19, lat: 36.1898,  lng: 5.4108 },
  'Boumerdès Centre':   { w: 35, lat: 36.7599,  lng: 3.4735 },
  'Tipaza Centre':      { w: 42, lat: 36.5946,  lng: 2.4431 },
  'Chlef Centre':       { w: 2,  lat: 36.1647,  lng: 1.3318 },
  'Mascara Centre':     { w: 29, lat: 35.3986,  lng: 0.1402 },
  'Djelfa Centre':      { w: 17, lat: 34.6667,  lng: 3.2500 },
  'Batna Centre':       { w: 5,  lat: 35.5559,  lng: 6.1744 },
  'Médéa Centre':       { w: 26, lat: 36.2667,  lng: 2.7500 },
  'Mostaganem Centre':  { w: 27, lat: 35.9333,  lng: 0.0900 },
  'Skikda Centre':      { w: 21, lat: 36.8667,  lng: 6.9000 },
  'Jijel Centre':       { w: 18, lat: 36.8206,  lng: 5.7667 },
  'Bouira Centre':      { w: 10, lat: 36.3800,  lng: 3.9000 },
  'Guelma Centre':      { w: 24, lat: 36.4667,  lng: 7.4333 },
  'Saïda Centre':       { w: 20, lat: 34.8303,  lng: 0.1517 },
};

// 35% of original price (lowered by 65%)
const routes = [
  // Major Alger corridors
  { f: 'Alger Centre',     t: 'Oran Centre',       price: 875,  dist: 430, dur: 270 },
  { f: 'Oran Centre',      t: 'Alger Centre',      price: 875,  dist: 430, dur: 270 },
  { f: 'Alger Centre',     t: 'Constantine',       price: 1050, dist: 430, dur: 300 },
  { f: 'Constantine',      t: 'Alger Centre',      price: 1050, dist: 430, dur: 300 },
  { f: 'Alger Centre',     t: 'Annaba Centre',     price: 1225, dist: 600, dur: 420 },
  { f: 'Annaba Centre',    t: 'Alger Centre',      price: 1225, dist: 600, dur: 420 },
  { f: 'Alger Centre',     t: 'Blida Centre',      price: 175,  dist: 50,  dur: 45  },
  { f: 'Blida Centre',     t: 'Alger Centre',      price: 175,  dist: 50,  dur: 45  },
  { f: 'Alger Centre',     t: 'Tizi Ouzou',        price: 280,  dist: 105, dur: 90  },
  { f: 'Tizi Ouzou',       t: 'Alger Centre',      price: 280,  dist: 105, dur: 90  },
  { f: 'Alger Centre',     t: 'Béjaïa Centre',     price: 525,  dist: 260, dur: 180 },
  { f: 'Béjaïa Centre',    t: 'Alger Centre',      price: 525,  dist: 260, dur: 180 },
  { f: 'Alger Centre',     t: 'Sétif Centre',      price: 700,  dist: 300, dur: 210 },
  { f: 'Sétif Centre',     t: 'Alger Centre',      price: 700,  dist: 300, dur: 210 },
  { f: 'Alger Centre',     t: 'Boumerdès Centre',  price: 150,  dist: 45,  dur: 40  },
  { f: 'Boumerdès Centre', t: 'Alger Centre',      price: 150,  dist: 45,  dur: 40  },
  { f: 'Alger Centre',     t: 'Tipaza Centre',     price: 200,  dist: 70,  dur: 60  },
  { f: 'Tipaza Centre',    t: 'Alger Centre',      price: 200,  dist: 70,  dur: 60  },
  { f: 'Alger Centre',     t: 'Médéa Centre',      price: 250,  dist: 90,  dur: 80  },
  { f: 'Médéa Centre',     t: 'Alger Centre',      price: 250,  dist: 90,  dur: 80  },
  { f: 'Alger Centre',     t: 'Chlef Centre',      price: 400,  dist: 200, dur: 150 },
  { f: 'Chlef Centre',     t: 'Alger Centre',      price: 400,  dist: 200, dur: 150 },
  { f: 'Alger Centre',     t: 'Djelfa Centre',     price: 450,  dist: 260, dur: 190 },
  { f: 'Djelfa Centre',    t: 'Alger Centre',      price: 450,  dist: 260, dur: 190 },
  // Oran corridors
  { f: 'Oran Centre',      t: 'Tlemcen Centre',    price: 350,  dist: 140, dur: 120 },
  { f: 'Tlemcen Centre',   t: 'Oran Centre',       price: 350,  dist: 140, dur: 120 },
  { f: 'Oran Centre',      t: 'Mostaganem Centre', price: 200,  dist: 80,  dur: 65  },
  { f: 'Mostaganem Centre',t: 'Oran Centre',       price: 200,  dist: 80,  dur: 65  },
  { f: 'Oran Centre',      t: 'Mascara Centre',    price: 250,  dist: 100, dur: 85  },
  { f: 'Mascara Centre',   t: 'Oran Centre',       price: 250,  dist: 100, dur: 85  },
  { f: 'Oran Centre',      t: 'Saïda Centre',      price: 300,  dist: 150, dur: 130 },
  // Constantine corridors
  { f: 'Constantine',      t: 'Sétif Centre',      price: 280,  dist: 130, dur: 100 },
  { f: 'Sétif Centre',     t: 'Constantine',       price: 280,  dist: 130, dur: 100 },
  { f: 'Constantine',      t: 'Annaba Centre',     price: 350,  dist: 160, dur: 130 },
  { f: 'Annaba Centre',    t: 'Constantine',       price: 350,  dist: 160, dur: 130 },
  { f: 'Constantine',      t: 'Batna Centre',      price: 200,  dist: 110, dur: 90  },
  { f: 'Batna Centre',     t: 'Constantine',       price: 200,  dist: 110, dur: 90  },
  { f: 'Constantine',      t: 'Skikda Centre',     price: 250,  dist: 90,  dur: 75  },
  { f: 'Skikda Centre',    t: 'Constantine',       price: 250,  dist: 90,  dur: 75  },
  { f: 'Constantine',      t: 'Guelma Centre',     price: 200,  dist: 80,  dur: 70  },
  // Bab Ezzouar specials
  { f: 'Bab Ezzouar',      t: 'Constantine',       price: 1050, dist: 430, dur: 300 },
  { f: 'Bab Ezzouar',      t: 'Tizi Ouzou',        price: 300,  dist: 110, dur: 95  },
  { f: 'Bab Ezzouar',      t: 'Béjaïa Centre',     price: 550,  dist: 265, dur: 185 },
  { f: 'Bab Ezzouar',      t: 'Boumerdès Centre',  price: 100,  dist: 30,  dur: 25  },
  // Cross-country
  { f: 'Béjaïa Centre',    t: 'Sétif Centre',      price: 250,  dist: 100, dur: 85  },
  { f: 'Sétif Centre',     t: 'Béjaïa Centre',     price: 250,  dist: 100, dur: 85  },
  { f: 'Tizi Ouzou',       t: 'Béjaïa Centre',     price: 200,  dist: 90,  dur: 80  },
  { f: 'Béjaïa Centre',    t: 'Tizi Ouzou',        price: 200,  dist: 90,  dur: 80  },
  { f: 'Blida Centre',     t: 'Médéa Centre',      price: 150,  dist: 55,  dur: 50  },
  { f: 'Bouira Centre',    t: 'Alger Centre',      price: 250,  dist: 120, dur: 100 },
  { f: 'Alger Centre',     t: 'Bouira Centre',     price: 250,  dist: 120, dur: 100 },
  { f: 'Annaba Centre',    t: 'Skikda Centre',     price: 200,  dist: 80,  dur: 70  },
  { f: 'Jijel Centre',     t: 'Constantine',       price: 300,  dist: 130, dur: 110 },
  { f: 'Constantine',      t: 'Jijel Centre',      price: 300,  dist: 130, dur: 110 },
  { f: 'Jijel Centre',     t: 'Béjaïa Centre',     price: 250,  dist: 95,  dur: 85  },
];

const hours = [5,6,6,7,7,8,8,9,10,11,12,13,14,15,16,17,17,18,19,20,21];
const descs = [
  'Trajet direct, climatisé. Départ ponctuel.',
  'Véhicule confortable, musique ou calme au choix.',
  'Navette quotidienne, bagages acceptés. Non-fumeur.',
  'Départ matinal, arrivée garantie. Climatisation.',
  'Climatisé, non-fumeur, pas d\'animaux.',
  'Place arrière spacieuse, chargeur USB disponible.',
  'Conducteur expérimenté, trajet régulier.',
  'Petit détour possible sur demande. Coffre spacieux.',
  'Départ flexible ±15min. Musique chill.',
  'Autoroute directe, sans arrêts intermédiaires.',
  'Pause café prévue à mi-chemin.',
  'Véhicule récent, sièges cuir, clim auto.',
];

async function run() {
  console.log('🗑️  Clearing old trip data...');
  await knex('trip_waypoints').del();
  await knex('bookings').del();
  await knex('reviews').del();
  await knex('trips').del();

  const users = await knex('users').where('is_active', true);
  const drivers = users.filter(u => u.role === 'driver');
  const vehicles = await knex('vehicles');

  if (drivers.length === 0 || vehicles.length === 0) {
    console.log('No drivers or vehicles. Exiting.');
    process.exit(1);
  }
  console.log(`Found ${drivers.length} drivers, ${vehicles.length} vehicles`);

  const today = new Date();
  const tripsData = [];
  let idx = 0;

  // Generate trips for 30 days ahead
  for (let dayOffset = 0; dayOffset <= 30; dayOffset++) {
    // More trips for closer days
    const tripsThisDay = dayOffset <= 3 ? 12 : dayOffset <= 7 ? 8 : dayOffset <= 14 ? 5 : 3;

    for (let i = 0; i < tripsThisDay; i++) {
      const route = routes[idx % routes.length];
      const driver = drivers[idx % drivers.length];
      const driverVehicles = vehicles.filter(v => v.owner_id === driver.id);
      if (driverVehicles.length === 0) { idx++; continue; }

      const vehicle = driverVehicles[Math.floor(Math.random() * driverVehicles.length)];
      const hour = hours[Math.floor(Math.random() * hours.length)];
      const minute = [0, 15, 30, 45][Math.floor(Math.random() * 4)];

      const d = new Date(today);
      d.setDate(d.getDate() + dayOffset);
      d.setHours(hour, minute, 0, 0);

      // Skip if departure is in the past
      if (d <= new Date()) { idx++; continue; }

      const seats = 1 + Math.floor(Math.random() * 4); // 1-4
      const fromCity = CITIES[route.f];
      const toCity = CITIES[route.t];

      // Price variation ±15%
      const priceVariation = 0.85 + Math.random() * 0.30;
      const finalPrice = Math.round(route.price * priceVariation / 50) * 50; // round to nearest 50

      const arrivalTime = new Date(d.getTime() + route.dur * 60000);

      tripsData.push({
        driver_id: driver.id,
        vehicle_id: vehicle.id,
        from_wilaya_id: fromCity.w,
        from_city: route.f,
        from_latitude: fromCity.lat,
        from_longitude: fromCity.lng,
        to_wilaya_id: toCity.w,
        to_city: route.t,
        to_latitude: toCity.lat,
        to_longitude: toCity.lng,
        departure_date: d.toISOString().split('T')[0],
        departure_time: d.toISOString(),
        estimated_arrival: arrivalTime.toISOString(),
        distance_km: route.dist,
        duration_minutes: route.dur,
        available_seats: seats,
        total_seats: seats,
        price_per_seat: finalPrice,
        total_price: finalPrice * seats,
        luggage_allowed: Math.random() > 0.1,
        smoking_allowed: Math.random() > 0.8,
        pets_allowed: Math.random() > 0.7,
        instant_booking: Math.random() > 0.35,
        description: descs[Math.floor(Math.random() * descs.length)],
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });
      idx++;
    }
  }

  // Insert in batches (Postgres can handle ~1000 params)
  const BATCH = 50;
  let totalInserted = 0;
  const allTrips = [];
  for (let b = 0; b < tripsData.length; b += BATCH) {
    const batch = tripsData.slice(b, b + BATCH);
    const inserted = await knex('trips').insert(batch).returning('*');
    allTrips.push(...inserted);
    totalInserted += inserted.length;
  }
  console.log(`✅ Created ${totalInserted} trips!`);

  // Add waypoints for long-haul routes
  const waypointsData = [];
  for (const trip of allTrips) {
    // Alger → Oran: stop at Chlef
    if (trip.from_wilaya_id === 16 && trip.to_wilaya_id === 31) {
      waypointsData.push({ trip_id: trip.id, city_name: 'Chlef', wilaya_code: '02', stop_order: 1, stop_duration_minutes: 10, available_seats_from_here: trip.available_seats, price_from_here: 500 });
    }
    // Alger → Constantine: stop at Sétif  
    if (trip.from_wilaya_id === 16 && trip.to_wilaya_id === 25) {
      waypointsData.push({ trip_id: trip.id, city_name: 'Sétif', wilaya_code: '19', stop_order: 1, stop_duration_minutes: 15, available_seats_from_here: trip.available_seats, price_from_here: 450 });
    }
    // Alger → Annaba: stops at Sétif + Constantine
    if (trip.from_wilaya_id === 16 && trip.to_wilaya_id === 23) {
      waypointsData.push({ trip_id: trip.id, city_name: 'Sétif', wilaya_code: '19', stop_order: 1, stop_duration_minutes: 15, available_seats_from_here: trip.available_seats, price_from_here: 700 });
      waypointsData.push({ trip_id: trip.id, city_name: 'Constantine', wilaya_code: '25', stop_order: 2, stop_duration_minutes: 10, available_seats_from_here: trip.available_seats, price_from_here: 350 });
    }
    // Oran → Alger: stop at Chlef
    if (trip.from_wilaya_id === 31 && trip.to_wilaya_id === 16) {
      waypointsData.push({ trip_id: trip.id, city_name: 'Chlef', wilaya_code: '02', stop_order: 1, stop_duration_minutes: 10, available_seats_from_here: trip.available_seats, price_from_here: 500 });
    }
  }

  if (waypointsData.length > 0) {
    for (let b = 0; b < waypointsData.length; b += BATCH) {
      await knex('trip_waypoints').insert(waypointsData.slice(b, b + BATCH));
    }
    console.log(`✅ Added ${waypointsData.length} waypoints!`);
  }

  console.log('🎉 Seed complete!');
  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
