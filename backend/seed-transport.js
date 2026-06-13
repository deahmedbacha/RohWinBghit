/**
 * Seed realistic Algerian bus & train schedules.
 * Run: node seed-transport.js
 */
const knex = require('knex')(require('./knexfile').development);

// Helper: future dates for the next 7 days
function futureDate(daysFromNow, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function addMinutes(iso, mins) {
  return new Date(new Date(iso).getTime() + mins * 60000).toISOString();
}

async function seed() {
  const schedules = [];

  // ── BUS SCHEDULES (SOGRAL-style) ────────────────────────────────────
  const busRoutes = [
    { from: 'Alger', to: 'Oran', station_from: 'Gare Routière Caroubier', station_to: 'Gare Routière Oran', duration: 270, price: 1800, company: 'SOGRAL' },
    { from: 'Alger', to: 'Constantine', station_from: 'Gare Routière Caroubier', station_to: 'Gare Routière Constantine', duration: 300, price: 2000, company: 'SOGRAL' },
    { from: 'Alger', to: 'Sétif', station_from: 'Gare Routière Caroubier', station_to: 'Gare Routière Sétif', duration: 210, price: 1500, company: 'SOGRAL' },
    { from: 'Alger', to: 'Annaba', station_from: 'Gare Routière Caroubier', station_to: 'Gare Routière Annaba', duration: 360, price: 2500, company: 'SOGRAL' },
    { from: 'Alger', to: 'Béjaïa', station_from: 'Gare Routière Caroubier', station_to: 'Gare Routière Béjaïa', duration: 180, price: 1200, company: 'KAOUKI' },
    { from: 'Alger', to: 'Tizi Ouzou', station_from: 'Gare Routière Caroubier', station_to: 'Gare Routière Tizi Ouzou', duration: 120, price: 600, company: 'SOGRAL' },
    { from: 'Alger', to: 'Blida', station_from: 'Gare Routière Caroubier', station_to: 'Gare Routière Blida', duration: 45, price: 250, company: 'ETUSA' },
    { from: 'Oran', to: 'Alger', station_from: 'Gare Routière Oran', station_to: 'Gare Routière Caroubier', duration: 270, price: 1800, company: 'SOGRAL' },
    { from: 'Oran', to: 'Tlemcen', station_from: 'Gare Routière Oran', station_to: 'Gare Routière Tlemcen', duration: 120, price: 800, company: 'SOGRAL' },
    { from: 'Constantine', to: 'Alger', station_from: 'Gare Routière Constantine', station_to: 'Gare Routière Caroubier', duration: 300, price: 2000, company: 'SOGRAL' },
    { from: 'Constantine', to: 'Annaba', station_from: 'Gare Routière Constantine', station_to: 'Gare Routière Annaba', duration: 120, price: 800, company: 'SOGRAL' },
    { from: 'Sétif', to: 'Alger', station_from: 'Gare Routière Sétif', station_to: 'Gare Routière Caroubier', duration: 210, price: 1500, company: 'KAOUKI' },
    { from: 'Béjaïa', to: 'Alger', station_from: 'Gare Routière Béjaïa', station_to: 'Gare Routière Caroubier', duration: 180, price: 1200, company: 'KAOUKI' },
    { from: 'Annaba', to: 'Constantine', station_from: 'Gare Routière Annaba', station_to: 'Gare Routière Constantine', duration: 120, price: 800, company: 'SOGRAL' },
    { from: 'Tlemcen', to: 'Oran', station_from: 'Gare Routière Tlemcen', station_to: 'Gare Routière Oran', duration: 120, price: 800, company: 'SOGRAL' },
  ];

  const busDepartures = [6, 7, 8, 9, 10, 12, 14, 16, 18, 20]; // hours

  for (const route of busRoutes) {
    for (let day = 0; day < 7; day++) {
      // Pick 3-4 random departure hours per day per route
      const hours = busDepartures.sort(() => Math.random() - 0.5).slice(0, 3 + Math.floor(Math.random() * 2));
      for (const hour of hours) {
        const dep = futureDate(day, hour, Math.floor(Math.random() * 30));
        schedules.push({
          type: 'bus',
          from_city: route.from,
          to_city: route.to,
          from_station: route.station_from,
          to_station: route.station_to,
          departure_time: dep,
          arrival_time: addMinutes(dep, route.duration),
          duration_minutes: route.duration,
          price: route.price + Math.floor(Math.random() * 200) - 100, // slight variance
          company_name: route.company,
          train_class: null,
          seats_available: 20 + Math.floor(Math.random() * 30),
          is_available: true,
          scraped_at: new Date().toISOString(),
          raw_data: JSON.stringify({ source: 'seed' }),
        });
      }
    }
  }

  // ── TRAIN SCHEDULES (SNTF-style) ────────────────────────────────────
  const trainRoutes = [
    { from: 'Alger', to: 'Oran', station_from: 'Gare d\'Agha', station_to: 'Gare d\'Oran', duration: 240, price_1: 1500, price_2: 1000, number: 'TGV-001' },
    { from: 'Alger', to: 'Constantine', station_from: 'Gare d\'Agha', station_to: 'Gare de Constantine', duration: 300, price_1: 1800, price_2: 1200, number: 'IC-010' },
    { from: 'Alger', to: 'Annaba', station_from: 'Gare d\'Agha', station_to: 'Gare d\'Annaba', duration: 420, price_1: 2500, price_2: 1700, number: 'IC-020' },
    { from: 'Alger', to: 'Sétif', station_from: 'Gare d\'Agha', station_to: 'Gare de Sétif', duration: 180, price_1: 1200, price_2: 800, number: 'RG-030' },
    { from: 'Alger', to: 'Béjaïa', station_from: 'Gare d\'Agha', station_to: 'Gare de Béjaïa', duration: 240, price_1: 1400, price_2: 950, number: 'RG-040' },
    { from: 'Alger', to: 'Blida', station_from: 'Gare d\'Agha', station_to: 'Gare de Blida', duration: 35, price_1: 200, price_2: 120, number: 'BL-050' },
    { from: 'Oran', to: 'Alger', station_from: 'Gare d\'Oran', station_to: 'Gare d\'Agha', duration: 240, price_1: 1500, price_2: 1000, number: 'TGV-002' },
    { from: 'Oran', to: 'Tlemcen', station_from: 'Gare d\'Oran', station_to: 'Gare de Tlemcen', duration: 90, price_1: 600, price_2: 400, number: 'RG-060' },
    { from: 'Constantine', to: 'Alger', station_from: 'Gare de Constantine', station_to: 'Gare d\'Agha', duration: 300, price_1: 1800, price_2: 1200, number: 'IC-011' },
    { from: 'Constantine', to: 'Annaba', station_from: 'Gare de Constantine', station_to: 'Gare d\'Annaba', duration: 90, price_1: 600, price_2: 400, number: 'RG-070' },
  ];

  const trainDepartures = [5, 6, 8, 10, 13, 15, 17, 19]; // hours

  for (const route of trainRoutes) {
    for (let day = 0; day < 7; day++) {
      const hours = trainDepartures.sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));
      for (const hour of hours) {
        for (const cls of ['1ere', '2eme']) {
          const dep = futureDate(day, hour, 0);
          const price = cls === '1ere' ? route.price_1 : route.price_2;
          schedules.push({
            type: 'train',
            from_city: route.from,
            to_city: route.to,
            from_station: route.station_from,
            to_station: route.station_to,
            departure_time: dep,
            arrival_time: addMinutes(dep, route.duration),
            duration_minutes: route.duration,
            price: price,
            company_name: 'SNTF',
            train_class: cls,
            seats_available: 50 + Math.floor(Math.random() * 100),
            is_available: true,
            scraped_at: new Date().toISOString(),
            raw_data: JSON.stringify({ source: 'seed', train_number: route.number }),
          });
        }
      }
    }
  }

  try {
    // Clear old seed data
    await knex('transport_bookings').del();
    await knex('transport_schedules').del();

    // Batch insert
    const batchSize = 100;
    for (let i = 0; i < schedules.length; i += batchSize) {
      await knex('transport_schedules').insert(schedules.slice(i, i + batchSize));
    }

    console.log(`\n🎉 Seeded ${schedules.length} transport schedules!`);
    console.log(`   🚌 Bus:   ${schedules.filter(s => s.type === 'bus').length}`);
    console.log(`   🚂 Train: ${schedules.filter(s => s.type === 'train').length}`);
    console.log(`   📅 For the next 7 days\n`);
  } catch (err) {
    console.error('❌ Seed error:', err.message);
  } finally {
    await knex.destroy();
  }
}

seed();
