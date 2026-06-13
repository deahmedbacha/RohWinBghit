/**
 * SNTF Real-Time Service
 * ──────────────────────
 * Fetches live train schedules from https://www.sntf.dz via plain HTTP (GET).
 *
 * URL pattern:
 *   https://www.sntf.dz/index.php/component/sntf/?gd={from_id}&ga={to_id}&dd={YYYYMMDD}&view=train
 *
 * The HTML response contains a table with class "sntf_trajet" whose rows follow:
 *   <td> trainNumber </td>
 *   <td> trainType   </td>
 *   <td> depStation   </td>
 *   <td> depTime      </td>  (HH:MM)
 *   <td> arrStation   </td>
 *   <td> arrTime      </td>  (HH:MM)
 *   <td> services     </td>
 *   <td> tarif link   </td>
 *   <td> reservation  </td>
 */

const axios = require('axios');

// ─── Complete SNTF Station ID Map ──────────────────────────────────────
// Extracted directly from the <select> dropdowns on www.sntf.dz
// Format: { id, name (as shown on SNTF), city (our wilaya / app city name) }
const SNTF_STATIONS = [
  { id: 37,  name: 'ALGER (AGHA)',              city: 'Alger' },
  { id: 69,  name: 'ALGER',                     city: 'Alger' },
  { id: 413, name: 'AIN TEMOUCHENT',            city: 'Aïn Témouchent' },
  { id: 71,  name: 'ANNABA',                    city: 'Annaba' },
  { id: 86,  name: 'BATNA',                     city: 'Batna' },
  { id: 88,  name: 'BECHAR',                    city: 'Béchar' },
  { id: 90,  name: 'BEJAIA',                    city: 'Béjaïa' },
  { id: 113, name: 'BISKRA',                    city: 'Biskra' },
  { id: 114, name: 'BLIDA',                     city: 'Blida' },
  { id: 115, name: 'BORDJ BOU ARRERIDJ',        city: 'Bordj Bou Arréridj' },
  { id: 126, name: 'BOUIRA',                    city: 'Bouira' },
  { id: 134, name: 'BOUMERDES',                 city: 'Boumerdès' },
  { id: 147, name: 'CHLEF',                     city: 'Chlef' },
  { id: 148, name: 'CONSTANTINE',               city: 'Constantine' },
  { id: 589, name: 'DJELFA',                    city: 'Djelfa' },
  { id: 185, name: 'EL HARRACH',                city: 'Alger' },
  { id: 241, name: 'JIJEL',                     city: 'Jijel' },
  { id: 595, name: 'KHENCHELA',                 city: 'Khenchela' },
  { id: 591, name: 'LAGHOUAT',                  city: 'Laghouat' },
  { id: 294, name: "M'SILA",                    city: "M'Sila" },
  { id: 504, name: 'MOSTAGANEM',                city: 'Mostaganem' },
  { id: 305, name: 'ORAN',                      city: 'Oran' },
  { id: 349, name: 'RELIZANE VN',               city: 'Relizane' },
  { id: 531, name: 'SAIDA',                     city: 'Saïda' },
  { id: 376, name: 'SETIF',                     city: 'Sétif' },
  { id: 362, name: 'SIDI BEL ABBES',            city: 'Sidi Bel Abbès' },
  { id: 393, name: 'SKIKDA',                    city: 'Skikda' },
  { id: 395, name: 'SOUK AHRAS',                city: 'Souk Ahras' },
  { id: 411, name: 'TEBESSA',                   city: 'Tébessa' },
  { id: 415, name: 'THENIA',                    city: 'Boumerdès' },
  { id: 416, name: 'TIARET',                    city: 'Tiaret' },
  { id: 423, name: 'TIZI OUZOU',                city: 'Tizi Ouzou' },
  { id: 424, name: 'TLEMCEN',                   city: 'Tlemcen' },
  { id: 425, name: 'TOUGGOURT',                 city: 'Touggourt' },
  { id: 580, name: 'TISSEMSILT',                city: 'Tissemsilt' },
  { id: 242, name: 'KHEMIS.MILLIANA',           city: 'Aïn Defla' },
  { id: 168, name: 'EL AFFROUN',                city: 'Blida' },
  { id: 286, name: 'MOHAMMADIA',                city: 'Mascara' },
  { id: 317, name: 'MASCARA',                   city: 'Mascara' },
  { id: 318, name: 'MEDEA',                     city: 'Médéa' },
  { id: 338, name: 'OUM BOUAGHI',               city: 'Oum El Bouaghi' },
  { id: 85,  name: 'BARIKA',                    city: 'Batna' },
  { id: 202, name: 'EL-EULMA',                  city: 'Sétif' },
  { id: 400, name: 'TADJENANET',                city: 'Mila' },
  { id: 600, name: "CHELGHOUM EL AÏD",          city: 'Mila' },
];

// ─── City → Station resolver ──────────────────────────────────────────
function normalise(s) {
  return (s || '')
    .toUpperCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // strip accents
    .replace(/['']/g, "'")
    .trim();
}

/**
 * Find the best matching SNTF station for a given city name.
 * For Alger, we prefer ALGER (AGHA) (id=37) which is the main inter-city station.
 */
function findStationByCity(cityName) {
  if (!cityName) return null;
  const q = normalise(cityName);

  // Direct city match (prefer main station for Alger)
  if (q === 'ALGER') return SNTF_STATIONS.find(s => s.id === 37);

  let match = SNTF_STATIONS.find(s => normalise(s.city) === q);
  if (match) return match;

  // Station name contains query
  match = SNTF_STATIONS.find(s => normalise(s.name).includes(q));
  if (match) return match;

  // Query contains station name (without parenthetical)
  match = SNTF_STATIONS.find(s => {
    const clean = normalise(s.name).replace(/\s*\(.*\)/, '');
    return q.includes(clean) || clean.includes(q);
  });
  if (match) return match;

  // First-word match
  const first = q.split(/[\s-]/)[0];
  if (first.length >= 3) {
    match = SNTF_STATIONS.find(s =>
      normalise(s.name).startsWith(first) || normalise(s.city).startsWith(first)
    );
  }
  return match || null;
}

// ─── HTML table parser (no cheerio needed) ─────────────────────────────
/**
 * Parse the SNTF HTML response and extract train schedule rows.
 *
 * Target table has class "sntf_trajet".
 * Each data <tr> has 9 <td> cells:
 *   0: train_number   (e.g. "1001")
 *   1: train_type     (e.g. "Grande ligne - Train confort")
 *   2: dep_station    (e.g. "ALGER (AGHA )")
 *   3: dep_time       (e.g. "05:50")
 *   4: arr_station    (e.g. "ORAN")
 *   5: arr_time       (e.g. "12:05")
 *   6: services
 *   7: tarification
 *   8: reservation
 */
function parseTrainHTML(html, fromCity, toCity, dateStr) {
  const results = [];

  // SNTF puts each train in its own <table class="sntf_trajet">
  // We need to find ALL of them (not just the first)
  const tableRe = /<table[^>]*class="[^"]*sntf_trajet[^"]*"[^>]*>([\s\S]*?)<\/table>/gi;
  const allTables = [...html.matchAll(tableRe)];

  // Fallback: any table containing "Heure"
  if (allTables.length === 0) {
    const fallbackRe = /<table[^>]*>([\s\S]*?Heure[\s\S]*?)<\/table>/gi;
    allTables.push(...html.matchAll(fallbackRe));
  }

  if (allTables.length === 0) {
    console.log('[SNTF] No results tables found in HTML');
    return results;
  }

  console.log(`[SNTF] Found ${allTables.length} train table(s) in HTML`);

  // Parse date from YYYYMMDD string
  const year  = parseInt(dateStr.substring(0, 4));
  const month = parseInt(dateStr.substring(4, 6)) - 1;
  const day   = parseInt(dateStr.substring(6, 8));
  const timeRe = /(\d{1,2})[:\.](\d{2})/;

  for (const tableMatch of allTables) {
    const tableHtml = tableMatch[1];

    // Extract all <tr> rows from this table
    const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    const rows = [];
    let rm;
    while ((rm = rowRe.exec(tableHtml)) !== null) {
      const cellRe = /<(?:td|th)[^>]*>([\s\S]*?)<\/(?:td|th)>/gi;
      const cells = [];
      let cm;
      while ((cm = cellRe.exec(rm[1])) !== null) {
        const text = cm[1]
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/\s+/g, ' ')
          .trim();
        cells.push(text);
      }
      if (cells.length >= 6) rows.push(cells);
    }

    for (const cells of rows) {
      // Skip header rows
      if (cells[0] === 'N°' || cells[0] === 'Gare' || /^Type/i.test(cells[0])) continue;

      // Find the time cells (positions 3 and 5 in the standard layout)
      const depTimeMatch = cells[3] ? cells[3].match(timeRe) : null;
      const arrTimeMatch = cells[5] ? cells[5].match(timeRe) : null;

      // Fallback: scan all cells for times
      if (!depTimeMatch || !arrTimeMatch) {
        const timeCells = [];
        const stationCells = [];
        for (let i = 0; i < cells.length; i++) {
          const m = cells[i].match(timeRe);
          if (m) {
            timeCells.push({ index: i, hour: parseInt(m[1]), min: parseInt(m[2]) });
            if (i > 0) stationCells.push(cells[i - 1]);
          }
        }
        if (timeCells.length >= 2) {
          const dep = timeCells[0];
          const arr = timeCells[1];
          const depDate = new Date(year, month, day, dep.hour, dep.min);
          const arrDate = new Date(year, month, day, arr.hour, arr.min);
          if (arrDate <= depDate) arrDate.setDate(arrDate.getDate() + 1);

          results.push(buildResult(
            cells[0], cells.length > 1 ? cells[1] : '',
            stationCells[0] || fromCity, depDate,
            stationCells[1] || toCity, arrDate,
            fromCity, toCity, dateStr
          ));
        }
        continue;
      }

      // Standard layout
      const depHour = parseInt(depTimeMatch[1]);
      const depMin  = parseInt(depTimeMatch[2]);
      const arrHour = parseInt(arrTimeMatch[1]);
      const arrMin  = parseInt(arrTimeMatch[2]);

      const depDate = new Date(year, month, day, depHour, depMin);
      const arrDate = new Date(year, month, day, arrHour, arrMin);
      if (arrDate <= depDate) arrDate.setDate(arrDate.getDate() + 1);

      results.push(buildResult(
        cells[0], cells[1], cells[2], depDate, cells[4], arrDate,
        fromCity, toCity, dateStr
      ));
    }
  }

  return results;
}

function buildResult(trainNum, trainType, depStation, depDate, arrStation, arrDate, fromCity, toCity, dateStr) {
  const durationMin = Math.round((arrDate - depDate) / 60000);
  const hh = String(depDate.getHours()).padStart(2, '0');
  const mm = String(depDate.getMinutes()).padStart(2, '0');

  // Clean up station names
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

  return {
    id: `sntf-${trainNum || 'X'}-${hh}${mm}-${dateStr}`,
    type: 'train',
    train_number: (trainNum || '').trim(),
    train_type: clean(trainType),
    from_city: fromCity,
    to_city: toCity,
    from_station: clean(depStation) || `Gare ${fromCity}`,
    to_station: clean(arrStation) || `Gare ${toCity}`,
    departure_time: depDate.toISOString(),
    arrival_time: arrDate.toISOString(),
    duration_minutes: durationMin > 0 ? durationMin : null,
    company_name: 'SNTF',
    train_class: detectClass(trainType),
    price: null,
    seats_available: null,
    is_available: true,
    is_live: true,
  };
}

function detectClass(typeStr) {
  if (!typeStr) return null;
  const u = typeStr.toUpperCase();
  if (u.includes('CORADIA')) return '1ere';
  if (u.includes('CONFORT')) return '2eme';
  if (u.includes('GRANDE LIGNE')) return '2eme';
  if (u.includes('AUTORAIL')) return '2eme';
  return null;
}

// ─── Public API ────────────────────────────────────────────────────────

/**
 * Fetch live train schedules from SNTF for a route + date.
 *
 * @param {string} fromCity  – city name (e.g. "Alger", "Oran")
 * @param {string} toCity    – city name
 * @param {string} date      – YYYY-MM-DD
 * @returns {Promise<Array>}
 */
async function fetchLiveTrains(fromCity, toCity, date) {
  const fromSta = findStationByCity(fromCity);
  const toSta   = findStationByCity(toCity);

  if (!fromSta) { console.log(`[SNTF] No station match for "${fromCity}"`); return []; }
  if (!toSta)   { console.log(`[SNTF] No station match for "${toCity}"`);   return []; }
  if (fromSta.id === toSta.id) return [];

  const dateStr = date.replace(/-/g, '');  // YYYYMMDD
  const url = `https://www.sntf.dz/index.php/component/sntf/?gd=${fromSta.id}&ga=${toSta.id}&dd=${dateStr}&view=train`;

  console.log(`[SNTF] Fetching: ${fromSta.name} (${fromSta.id}) → ${toSta.name} (${toSta.id}) on ${date}`);

  try {
    const { data: html } = await axios.get(url, {
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      },
    });

    const trains = parseTrainHTML(html, fromCity, toCity, dateStr);

    // Deduplicate
    const seen = new Set();
    const unique = trains.filter(t => {
      const key = `${t.train_number}-${t.departure_time}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    console.log(`[SNTF] Found ${unique.length} trains for ${fromCity} → ${toCity}`);
    return unique;
  } catch (err) {
    console.error(`[SNTF] Fetch error: ${err.message}`);
    return [];
  }
}

/**
 * Return the list of cities served by SNTF.
 */
function getStationCities() {
  const cities = new Set();
  SNTF_STATIONS.forEach(s => cities.add(s.city));
  return Array.from(cities).sort();
}

function hasTrainStation(cityName) {
  return findStationByCity(cityName) !== null;
}

module.exports = {
  fetchLiveTrains,
  getStationCities,
  hasTrainStation,
  findStationByCity,
  SNTF_STATIONS,
};
