/**
 * CSV helpers — quoted cells, neutralized spreadsheet formulas.
 */

/** Excel / Sheets execute cells starting with = + - @ (or tab / CR). */
function sanitizeCsvCell(value) {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
}

const toCsvRow = (cells) => cells.map(sanitizeCsvCell).join(',');

module.exports = { sanitizeCsvCell, toCsvRow };
