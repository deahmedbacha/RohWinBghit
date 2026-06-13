require('dotenv').config();
const knex = require('knex')(require('./knexfile').development);

const cities = {
  'Alger Centre': { lat: 36.7525, lng: 3.04197 },
  'Bab Ezzouar': { lat: 36.7183, lng: 3.1822 },
  'Bab El Oued': { lat: 36.7900, lng: 3.0536 },
  'Oran Centre': { lat: 35.6911, lng: -0.64167 },
  'Constantine Centre': { lat: 36.365, lng: 6.61472 },
  'Constantine': { lat: 36.365, lng: 6.61472 },
  'Annaba Centre': { lat: 36.9000, lng: 7.7666 },
  'Blida Centre': { lat: 36.4700, lng: 2.8277 },
  'Tizi Ouzou Centre': { lat: 36.7118, lng: 4.0459 },
  'Tizi Ouzou': { lat: 36.7118, lng: 4.0459 },
  'Béjaïa Centre': { lat: 36.7558, lng: 5.0843 },
  'Tlemcen Centre': { lat: 34.8783, lng: -1.3150 },
  'Sétif Centre': { lat: 36.1898, lng: 5.4108 },
  'Boumerdès Centre': { lat: 36.7599, lng: 3.4735 },
  'Tipaza Centre': { lat: 36.5946, lng: 2.4431 },
  'Chlef Centre': { lat: 36.1647, lng: 1.3318 },
  'Mascara Centre': { lat: 35.3986, lng: 0.1402 },
};

async function updateCoordinates() {
  const trips = await knex('trips').select('id', 'from_city', 'to_city');
  let count = 0;
  for (const trip of trips) {
    const fromCoord = cities[trip.from_city];
    const toCoord = cities[trip.to_city];
    if (fromCoord && toCoord) {
      await knex('trips').where('id', trip.id).update({
        from_latitude: fromCoord.lat,
        from_longitude: fromCoord.lng,
        to_latitude: toCoord.lat,
        to_longitude: toCoord.lng,
      });
      count++;
    }
  }
  console.log(`Updated ${count} trips with coordinates.`);
  process.exit(0);
}

updateCoordinates();
