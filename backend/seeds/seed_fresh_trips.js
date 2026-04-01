/**
 * Seed: Fresh Trips for next 2 weeks
 * Created 2026-03-27 — adds active trips from March 30 to April 12
 */

exports.seed = async function (knex) {
  // Don't wipe existing trips — just add new ones

  // Driver IDs from the database
  const drivers = [
    '00000000-0000-0000-0000-000000000002', // Karim Benali
    '00000000-0000-0000-0000-000000000003', // Yasmine Meziane
    '00000000-0000-0000-0000-000000000004', // Mehdi Boudiaf
    '00000000-0000-0000-0000-000000000005', // Sarah Hamidi
    '00000000-0000-0000-0000-000000000006', // Rachid Khelifi
    '1564355b-fac0-4b0b-8996-cee2fa402855', // Mohamed Belhorma
  ];

  // Popular routes (from_wilaya, from_city, to_wilaya, to_city)
  const routes = [
    { fw: 16, fc: 'Alger Centre',   tw: 31, tc: 'Oran Centre',       price: 2500 },
    { fw: 31, fc: 'Oran Centre',    tw: 16, tc: 'Alger Centre',       price: 2500 },
    { fw: 16, fc: 'Bab Ezzouar',    tw: 25, tc: 'Constantine Centre', price: 3000 },
    { fw: 25, fc: 'Constantine',     tw: 16, tc: 'Alger Centre',       price: 3000 },
    { fw: 16, fc: 'Alger Centre',   tw: 23, tc: 'Annaba Centre',      price: 3500 },
    { fw: 23, fc: 'Annaba Centre',   tw: 16, tc: 'Alger Centre',       price: 3500 },
    { fw: 16, fc: 'Alger Centre',   tw: 9,  tc: 'Blida Centre',       price: 500  },
    { fw: 9,  fc: 'Blida Centre',   tw: 16, tc: 'Alger Centre',       price: 500  },
    { fw: 16, fc: 'Alger Centre',   tw: 15, tc: 'Tizi Ouzou Centre',  price: 800  },
    { fw: 15, fc: 'Tizi Ouzou',     tw: 16, tc: 'Alger Centre',       price: 800  },
    { fw: 16, fc: 'Alger Centre',   tw: 6,  tc: 'Béjaïa Centre',      price: 1500 },
    { fw: 6,  fc: 'Béjaïa Centre',  tw: 16, tc: 'Alger Centre',       price: 1500 },
    { fw: 31, fc: 'Oran Centre',    tw: 13, tc: 'Tlemcen Centre',     price: 1000 },
    { fw: 25, fc: 'Constantine',     tw: 19, tc: 'Sétif Centre',       price: 800  },
    { fw: 19, fc: 'Sétif Centre',   tw: 16, tc: 'Alger Centre',       price: 2000 },
    { fw: 16, fc: 'Alger Centre',   tw: 35, tc: 'Boumerdès Centre',   price: 400  },
    { fw: 9,  fc: 'Blida Centre',   tw: 42, tc: 'Tipaza Centre',      price: 600  },
    { fw: 16, fc: 'Bab El Oued',    tw: 2,  tc: 'Chlef Centre',       price: 1200 },
    { fw: 25, fc: 'Constantine',     tw: 23, tc: 'Annaba Centre',      price: 1200 },
    { fw: 31, fc: 'Oran Centre',    tw: 29, tc: 'Mascara Centre',     price: 700  },
  ];

  // Departure times (hours of day) for variety
  const hours = [6, 7, 8, 9, 10, 12, 14, 16, 17, 18, 20];

  const trips = [];
  let tripIndex = 0;

  // ── Week 1: March 30 – April 5, 2026 ──
  for (let day = 30; day <= 31; day++) {
    // March 30-31
    const count = 3 + Math.floor(Math.random() * 3); // 3–5 trips per day
    for (let i = 0; i < count; i++) {
      const route = routes[tripIndex % routes.length];
      const hour = hours[tripIndex % hours.length];
      trips.push({
        driver_id: drivers[tripIndex % drivers.length],
        vehicle_id: null,
        from_wilaya_id: route.fw,
        from_city: route.fc,
        to_wilaya_id: route.tw,
        to_city: route.tc,
        departure_time: new Date(`2026-03-${day}T${String(hour).padStart(2, '0')}:00:00+01:00`),
        available_seats: 2 + Math.floor(Math.random() * 3), // 2–4
        price_per_seat: route.price,
        luggage_allowed: Math.random() > 0.2,
        smoking_allowed: Math.random() > 0.7,
        pets_allowed: Math.random() > 0.6,
        instant_booking: Math.random() > 0.5,
        description: null,
        status: 'active',
      });
      tripIndex++;
    }
  }

  for (let day = 1; day <= 5; day++) {
    // April 1-5
    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const route = routes[tripIndex % routes.length];
      const hour = hours[tripIndex % hours.length];
      trips.push({
        driver_id: drivers[tripIndex % drivers.length],
        vehicle_id: null,
        from_wilaya_id: route.fw,
        from_city: route.fc,
        to_wilaya_id: route.tw,
        to_city: route.tc,
        departure_time: new Date(`2026-04-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00+01:00`),
        available_seats: 2 + Math.floor(Math.random() * 3),
        price_per_seat: route.price,
        luggage_allowed: Math.random() > 0.2,
        smoking_allowed: Math.random() > 0.7,
        pets_allowed: Math.random() > 0.6,
        instant_booking: Math.random() > 0.5,
        description: null,
        status: 'active',
      });
      tripIndex++;
    }
  }

  // ── Week 2: April 6 – April 12, 2026 ──
  for (let day = 6; day <= 12; day++) {
    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const route = routes[tripIndex % routes.length];
      const hour = hours[tripIndex % hours.length];
      trips.push({
        driver_id: drivers[tripIndex % drivers.length],
        vehicle_id: null,
        from_wilaya_id: route.fw,
        from_city: route.fc,
        to_wilaya_id: route.tw,
        to_city: route.tc,
        departure_time: new Date(`2026-04-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00+01:00`),
        available_seats: 2 + Math.floor(Math.random() * 3),
        price_per_seat: route.price,
        luggage_allowed: Math.random() > 0.2,
        smoking_allowed: Math.random() > 0.7,
        pets_allowed: Math.random() > 0.6,
        instant_booking: Math.random() > 0.5,
        description: null,
        status: 'active',
      });
      tripIndex++;
    }
  }

  // Insert all trips
  const tripsToInsert = trips.map(t => ({ ...t, total_seats: t.available_seats }));
  await knex('trips').insert(tripsToInsert);

  console.log(`✅ Seeded ${trips.length} fresh trips (March 30 – April 12, 2026)`);
};
