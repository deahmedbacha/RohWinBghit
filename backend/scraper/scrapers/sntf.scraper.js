/**
 * SNTF Scraper
 * Scrapes https://www.sntf.dz/index.php/fr/recherche-de-train for real train schedules.
 *
 * Uses Puppeteer to:
 *   1. Navigate to the search page
 *   2. Select departure/arrival stations from dropdowns
 *   3. Set the date
 *   4. Click "Rechercher"
 *   5. Parse the results table
 *
 * Iterates through all major station pairs to build a full schedule.
 */

const puppeteer = require('puppeteer');

const SNTF_SEARCH_URL = 'https://www.sntf.dz/index.php/fr/recherche-de-train';
const PAGE_TIMEOUT = 30000;

/**
 * Major Algerian train stations to iterate through.
 * These are the station names as they appear in the SNTF dropdown.
 */
const MAJOR_STATIONS = [
    'ALGER (AGHA)',
    'ORAN',
    'CONSTANTINE',
    'ANNABA',
    'SETIF',
    'BEJAIA',
    'BLIDA',
    'TLEMCEN',
    'TIZI OUZOU',
    'CHLEF',
    'BOUIRA',
    'DJELFA',
    'BORDJ BOU ARRERIDJ',
    'SKIKDA',
    'BATNA',
    'M\'SILA',
    'JIJEL',
    'MOSTAGANEM',
    'SAIDA',
    'SIDI BEL ABBES',
    'RELIZANE',
    'MEDEA',
    'AIN TEMOUCHENT',
    'MASCARA',
    'KHEMIS MILIANA',
    'THENIA',
];

/**
 * Select a <select> option by partial text match.
 */
async function selectByText(page, selector, text) {
    await page.evaluate(
        (sel, txt) => {
            const select = document.querySelector(sel);
            if (!select) throw new Error(`Select not found: ${sel}`);
            const options = Array.from(select.options);
            const match = options.find((o) =>
                o.text.trim().toUpperCase().includes(txt.trim().toUpperCase())
            );
            if (!match) throw new Error(`Option not found for text: "${txt}"`);
            select.value = match.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
        },
        selector,
        text
    );
}

/**
 * Get all available station names from the departure dropdown.
 */
async function getAvailableStations(page) {
    const departSelect =
        'select[name*="depart"], select[id*="depart"], select[id*="gare_depart"]';
    await page.waitForSelector(departSelect, { timeout: 10000 });

    return page.evaluate((sel) => {
        const select = document.querySelector(sel);
        if (!select) return [];
        return Array.from(select.options)
            .map((o) => o.text.trim())
            .filter((t) => t && t !== '--' && t.length > 1);
    }, departSelect);
}

/**
 * Scrape SNTF for a single route (from → to) on a given date.
 */
async function scrapeRoute(page, from, to, dateStr, logger) {
    try {
        // Navigate fresh for each search
        await page.goto(SNTF_SEARCH_URL, {
            waitUntil: 'networkidle2',
            timeout: PAGE_TIMEOUT,
        });

        // Fill departure station
        const departSelect =
            'select[name*="depart"], select[id*="depart"], select[id*="gare_depart"]';
        await page.waitForSelector(departSelect, { timeout: 10000 });
        await selectByText(page, departSelect, from);

        // Fill arrival station
        const arriveeSelect =
            'select[name*="arrivee"], select[id*="arrivee"], select[id*="gare_arrivee"]';
        await page.waitForSelector(arriveeSelect, { timeout: 10000 });
        await selectByText(page, arriveeSelect, to);

        // Set date
        const dateInput = 'input[name*="date"], input[id*="date"]';
        await page.waitForSelector(dateInput, { timeout: 10000 });
        await page.$eval(
            dateInput,
            (el, d) => {
                el.value = d;
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
            },
            dateStr
        );

        // Click search
        const searchBtn =
            'input[value*="Rechercher"], button[type="submit"], input[type="submit"]';
        await page.waitForSelector(searchBtn, { timeout: 5000 });
        await Promise.all([
            page.waitForNavigation({ waitUntil: 'networkidle2', timeout: PAGE_TIMEOUT }).catch(() => {}),
            page.click(searchBtn),
        ]);

        // Small extra wait for rendering
        await new Promise((r) => setTimeout(r, 2000));

        // Parse results table
        const trains = await page.evaluate(() => {
            const results = [];
            const tables = document.querySelectorAll('table');

            tables.forEach((table) => {
                const rows = Array.from(table.querySelectorAll('tr'));
                rows.forEach((row) => {
                    const cells = Array.from(row.querySelectorAll('td'));
                    if (cells.length < 6) return;

                    const cellTexts = cells.map((c) => (c.innerText || c.textContent || '').trim());

                    // Look for rows with a train number and time pattern HH:MM
                    const hasTime = cellTexts.some((t) => /\d{2}:\d{2}/.test(t));
                    const hasNumber = cellTexts.some(
                        (t) => /^\d{2,4}$/.test(t) || t === 'MA' || t === 'ME'
                    );

                    if (hasTime && hasNumber) {
                        results.push({
                            trainNumber: cellTexts[0] || '',
                            trainType: cellTexts[1] || '',
                            departureStation: cellTexts[2] || '',
                            departureTime: cellTexts[3] || '',
                            arrivalStation: cellTexts[4] || '',
                            arrivalTime: cellTexts[5] || '',
                            services: cellTexts[6] || '',
                            pricing: cellTexts[7] || '',
                        });
                    }
                });
            });

            return results;
        });

        return trains;
    } catch (err) {
        if (logger) logger.debug(`[SNTF] Route ${from} → ${to}: ${err.message}`);
        return [];
    }
}

/**
 * Parse a time string "HH:MM" into a Date object for the given date string "DD/MM/YYYY".
 */
function parseDateTime(dateStr, timeStr) {
    if (!timeStr || !dateStr) return null;
    const timeMatch = timeStr.match(/(\d{2}):(\d{2})/);
    if (!timeMatch) return null;

    const dateParts = dateStr.split('/');
    if (dateParts.length !== 3) return null;

    const [day, month, year] = dateParts;
    const dt = new Date(
        parseInt(year),
        parseInt(month) - 1,
        parseInt(day),
        parseInt(timeMatch[1]),
        parseInt(timeMatch[2])
    );
    return dt;
}

/**
 * Convert scraped train data into normalized schedule objects.
 */
function normalizeTrains(trains, from, to, dateStr) {
    return trains.map((t) => {
        const depTime = parseDateTime(dateStr, t.departureTime);
        const arrTime = parseDateTime(dateStr, t.arrivalTime);

        // If arrival is before departure, it's next day
        if (arrTime && depTime && arrTime <= depTime) {
            arrTime.setDate(arrTime.getDate() + 1);
        }

        const durationMin = depTime && arrTime
            ? Math.round((arrTime - depTime) / 60000)
            : null;

        // Determine class from train type
        let trainClass = null;
        if (t.trainType) {
            const typeUpper = t.trainType.toUpperCase();
            if (typeUpper.includes('1') && typeUpper.includes('2')) trainClass = '1ere/2eme';
            else if (typeUpper.includes('1')) trainClass = '1ere';
            else if (typeUpper.includes('2')) trainClass = '2eme';
        }

        return {
            type: 'train',
            from_city: from.replace(/\s*\(.*\)/, ''),  // "ALGER (AGHA)" → "ALGER"
            to_city: to.replace(/\s*\(.*\)/, ''),
            from_station: `Gare ${t.departureStation || from}`,
            to_station: `Gare ${t.arrivalStation || to}`,
            departure_time: depTime ? depTime.toISOString() : null,
            arrival_time: arrTime ? arrTime.toISOString() : null,
            duration_minutes: durationMin,
            price: null, // SNTF shows "Voir le prix" — price requires extra navigation
            company_name: 'SNTF',
            train_class: trainClass,
            train_number: t.trainNumber,
            seats_available: null, // Not available from search results
            raw_data: t,
        };
    }).filter((s) => s.departure_time); // Only include entries with valid departure
}

/**
 * Main scraper entry point.
 * @param {import('winston').Logger} logger
 * @returns {Promise<Array>} Array of schedule objects
 */
async function scrapeSntf(logger) {
    let browser;
    const allSchedules = [];

    try {
        browser = await puppeteer.launch({
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-gpu',
                '--disable-dev-shm-usage',
                '--single-process',
            ],
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        });

        const page = await browser.newPage();
        page.setDefaultTimeout(PAGE_TIMEOUT);

        // Set realistic user agent
        await page.setUserAgent({
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
                '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        });

        logger.info('[SNTF] Navigating to search page...');
        await page.goto(SNTF_SEARCH_URL, {
            waitUntil: 'networkidle2',
            timeout: PAGE_TIMEOUT,
        });

        // Get all available stations from the dropdown
        let stations;
        try {
            stations = await getAvailableStations(page);
            logger.info(`[SNTF] Found ${stations.length} stations in dropdown`);
        } catch (err) {
            logger.warn(`[SNTF] Could not read station list: ${err.message}`);
            stations = MAJOR_STATIONS;
        }

        // Generate dates for today + next 3 days
        const dates = [];
        for (let d = 0; d < 3; d++) {
            const dt = new Date();
            dt.setDate(dt.getDate() + d);
            const dd = String(dt.getDate()).padStart(2, '0');
            const mm = String(dt.getMonth() + 1).padStart(2, '0');
            const yyyy = dt.getFullYear();
            dates.push(`${dd}/${mm}/${yyyy}`);
        }

        // Key routes to scrape (major pairs — don't iterate ALL combinations)
        const routePairs = [];
        const mainHubs = ['ALGER', 'ORAN', 'CONSTANTINE', 'ANNABA'];

        for (const hub of mainHubs) {
            const hubStation = stations.find((s) => s.toUpperCase().includes(hub));
            if (!hubStation) continue;

            for (const dest of stations) {
                if (dest === hubStation) continue;
                // Only scrape from hubs to other stations (not every pair)
                routePairs.push({ from: hubStation, to: dest });
            }
        }

        // Also add reverse of main inter-city routes
        const interCity = [
            ['ORAN', 'ALGER'],
            ['CONSTANTINE', 'ALGER'],
            ['ANNABA', 'ALGER'],
            ['ANNABA', 'CONSTANTINE'],
            ['SETIF', 'ALGER'],
            ['BEJAIA', 'ALGER'],
            ['BLIDA', 'ALGER'],
            ['TLEMCEN', 'ORAN'],
        ];
        for (const [from, to] of interCity) {
            const fromStation = stations.find((s) => s.toUpperCase().includes(from));
            const toStation = stations.find((s) => s.toUpperCase().includes(to));
            if (fromStation && toStation) {
                routePairs.push({ from: fromStation, to: toStation });
            }
        }

        // Deduplicate
        const seen = new Set();
        const uniqueRoutes = routePairs.filter((r) => {
            const key = `${r.from}|${r.to}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });

        logger.info(`[SNTF] Scraping ${uniqueRoutes.length} routes × ${dates.length} dates...`);

        let routeCount = 0;
        for (const { from, to } of uniqueRoutes) {
            for (const dateStr of dates) {
                try {
                    const trains = await scrapeRoute(page, from, to, dateStr, logger);
                    if (trains.length > 0) {
                        const normalized = normalizeTrains(trains, from, to, dateStr);
                        allSchedules.push(...normalized);
                        logger.info(`[SNTF] ${from} → ${to} (${dateStr}): ${trains.length} trains found`);
                    }
                } catch (err) {
                    logger.debug(`[SNTF] ${from} → ${to} (${dateStr}): ${err.message}`);
                }

                routeCount++;
                if (routeCount % 10 === 0) {
                    logger.info(`[SNTF] Progress: ${routeCount}/${uniqueRoutes.length * dates.length} searches done, ${allSchedules.length} trains found`);
                }

                // Small delay to be respectful to the server
                await new Promise((r) => setTimeout(r, 500));
            }
        }

        logger.info(`[SNTF] Scraping complete. Total: ${allSchedules.length} train schedules`);
    } catch (error) {
        logger.error(`[SNTF] Fatal scraping error: ${error.message}`);
    } finally {
        if (browser) await browser.close();
    }

    return allSchedules;
}

module.exports = { scrapeSntf };
