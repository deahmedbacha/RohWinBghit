/**
 * SOGRAL Scraper
 * Scrapes live.sogral.com for bus departure schedules.
 *
 * The site is an ASP.NET WebForms app. Selecting a station in the sidebar
 * triggers a __doPostBack() which reloads the page with departure data.
 * We iterate through each station link, click it, wait for the postback,
 * then extract rows from the departure table.
 */

const puppeteer = require('puppeteer');

const SOGRAL_URL = 'https://live.sogral.com/';
const PAGE_TIMEOUT = 30000;

/**
 * Launch browser with Puppeteer defaults for Docker.
 */
function launchBrowser() {
    return puppeteer.launch({
        headless: 'new',
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-gpu',
            '--disable-dev-shm-usage',
            '--single-process',
        ],
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    });
}

/**
 * Scrape SOGRAL departures.
 * @param {import('winston').Logger} logger
 * @returns {Promise<Array>} Array of schedule objects
 */
async function scrapeSogral(logger) {
    let browser;
    const schedules = [];

    try {
        browser = await launchBrowser();
        const page = await browser.newPage();
        page.setDefaultTimeout(PAGE_TIMEOUT);

        logger.info('[SOGRAL] Navigating to live.sogral.com...');
        await page.goto(SOGRAL_URL, { waitUntil: 'networkidle2', timeout: PAGE_TIMEOUT });

        // Extract all station links from the sidebar
        const stationLinks = await page.evaluate(() => {
            const links = [];
            // Station links are anchor tags in the sidebar that point to sogral.com agency pages
            // But the live site has clickable station items that trigger postbacks
            const anchors = document.querySelectorAll('a[href*="sogral.com"], a[id*="Station"], a[href*="javascript"]');
            anchors.forEach(a => {
                const text = (a.textContent || '').trim();
                const href = a.getAttribute('href') || '';
                // Filter to station name links (not nav links)
                if (text && text.length > 2 && text.length < 50 && !href.includes('Default.aspx')) {
                    links.push({ text, href, id: a.id || null });
                }
            });
            return links;
        });

        // Also look for ASP.NET LinkButton / postback elements
        const postbackLinks = await page.evaluate(() => {
            const links = [];
            const elements = document.querySelectorAll('[onclick*="__doPostBack"], a[href*="__doPostBack"]');
            elements.forEach(el => {
                const text = (el.textContent || '').trim();
                const href = el.getAttribute('href') || el.getAttribute('onclick') || '';
                if (text && text.length > 2 && text.length < 50) {
                    links.push({ text, href, id: el.id || null });
                }
            });
            return links;
        });

        const allLinks = [...stationLinks, ...postbackLinks];
        // Deduplicate by text
        const seen = new Set();
        const uniqueStations = allLinks.filter(l => {
            if (seen.has(l.text)) return false;
            seen.add(l.text);
            return true;
        });

        logger.info(`[SOGRAL] Found ${uniqueStations.length} station entries to scrape`);

        for (const station of uniqueStations) {
            try {
                logger.debug(`[SOGRAL] Scraping station: ${station.text}`);

                // Navigate fresh for each station to avoid stale ViewState
                await page.goto(SOGRAL_URL, { waitUntil: 'networkidle2', timeout: PAGE_TIMEOUT });

                // Try to click the station link by text content
                const clicked = await page.evaluate((stationText) => {
                    const allAnchors = document.querySelectorAll('a');
                    for (const a of allAnchors) {
                        if ((a.textContent || '').trim() === stationText) {
                            a.click();
                            return true;
                        }
                    }
                    return false;
                }, station.text);

                if (!clicked) {
                    logger.debug(`[SOGRAL] Could not click station: ${station.text}`);
                    continue;
                }

                // Wait for postback to complete (ASP.NET page reload)
                await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: PAGE_TIMEOUT }).catch(() => {});
                
                // Small extra wait for dynamic rendering
                await new Promise(r => setTimeout(r, 2000));

                // Extract departure table rows
                const rows = await page.evaluate((fromStation) => {
                    const results = [];

                    // Look for table elements (GridView in ASP.NET)
                    const tables = document.querySelectorAll('table');
                    for (const table of tables) {
                        const trs = table.querySelectorAll('tr');
                        if (trs.length < 2) continue; // Skip tables with no data rows

                        // Check if this looks like a departure table
                        const headerCells = trs[0]?.querySelectorAll('th, td');
                        if (!headerCells || headerCells.length < 3) continue;

                        // Extract data rows
                        for (let i = 1; i < trs.length; i++) {
                            const cells = trs[i].querySelectorAll('td');
                            if (cells.length < 3) continue;

                            const cellTexts = Array.from(cells).map(c => (c.textContent || '').trim());

                            // Try to parse row — common SOGRAL table format:
                            // Destination | Départ | Arrivée | Prix | Places | Transporteur
                            results.push({
                                from_city: fromStation,
                                to_city: cellTexts[0] || '',
                                departure_time_raw: cellTexts[1] || '',
                                arrival_time_raw: cellTexts[2] || '',
                                price_raw: cellTexts[3] || '',
                                seats_raw: cellTexts[4] || '',
                                company_raw: cellTexts[5] || '',
                                cell_count: cells.length,
                                all_cells: cellTexts,
                            });
                        }
                    }

                    return results;
                }, station.text);

                // Parse and normalize rows
                for (const row of rows) {
                    const schedule = parseSogralRow(row, station.text);
                    if (schedule) {
                        schedules.push(schedule);
                    }
                }

                logger.debug(`[SOGRAL] Station ${station.text}: extracted ${rows.length} rows`);
            } catch (stationError) {
                logger.warn(`[SOGRAL] Error scraping station ${station.text}: ${stationError.message}`);
            }
        }

        logger.info(`[SOGRAL] Scraping complete. Total schedules: ${schedules.length}`);
    } catch (error) {
        logger.error(`[SOGRAL] Fatal scraping error: ${error.message}`);
    } finally {
        if (browser) await browser.close();
    }

    return schedules;
}

/**
 * Parse a raw SOGRAL table row into a normalized schedule object.
 */
function parseSogralRow(row, fromStation) {
    try {
        const toCity = row.to_city || row.all_cells?.[0] || '';
        if (!toCity || toCity.length < 2) return null;

        // Parse departure time — could be "HH:MM" or "HH:MM:SS"
        const depTime = parseTimeString(row.departure_time_raw || row.all_cells?.[1]);
        const arrTime = parseTimeString(row.arrival_time_raw || row.all_cells?.[2]);

        // Parse price — remove "DA", "DZD", spaces, etc.
        const priceStr = (row.price_raw || row.all_cells?.[3] || '').replace(/[^\d.,]/g, '').replace(',', '.');
        const price = parseFloat(priceStr) || null;

        // Parse seats
        const seatsStr = (row.seats_raw || row.all_cells?.[4] || '').replace(/\D/g, '');
        const seats = parseInt(seatsStr) || null;

        // Company name
        const company = (row.company_raw || row.all_cells?.[5] || 'SOGRAL').trim() || 'SOGRAL';

        return {
            type: 'bus',
            from_city: fromStation,
            to_city: toCity,
            from_station: `Gare routière ${fromStation}`,
            to_station: `Gare routière ${toCity}`,
            departure_time: depTime,
            arrival_time: arrTime,
            duration_minutes: depTime && arrTime ? computeDuration(depTime, arrTime) : null,
            price,
            company_name: company,
            train_class: null,
            seats_available: seats,
            raw_data: row,
        };
    } catch {
        return null;
    }
}

/**
 * Parse a time string like "14:30" into a full ISO timestamp for today.
 */
function parseTimeString(str) {
    if (!str) return null;
    const match = str.match(/(\d{1,2})[:\.](\d{2})/);
    if (!match) return null;

    const now = new Date();
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parseInt(match[1]), parseInt(match[2]));
    return dt.toISOString();
}

/**
 * Compute duration in minutes between two ISO timestamps.
 */
function computeDuration(depISO, arrISO) {
    const dep = new Date(depISO);
    const arr = new Date(arrISO);
    let diff = (arr - dep) / 60000;
    if (diff < 0) diff += 1440; // next day
    return Math.round(diff);
}

module.exports = { scrapeSogral };
