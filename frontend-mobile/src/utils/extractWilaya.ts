// utils/extractWilaya.ts

import { WILAYAS } from '../constants/wilayas';

// ─── Normalisation ────────────────────────────────────────────────────────────
const normalize = (str: string): string =>
    str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')              // supprime les accents
        .replace(/['\-]/g, ' ')                       // remplace ' et - par espace
        .replace(/,?\s*(algeria|algerie|algerie)$/gi, '') // ✅ supprime le pays en fin de chaîne
        .trim();

// ─── Aliases Mapbox → code wilaya ─────────────────────────────────────────────
const ALIASES: Record<string, string> = {
    'algiers'              : '16',
    'alger'                : '16',
    'oran'                 : '31',
    'constantine'          : '25',
    'annaba'               : '23',
    'blida'                : '09',
    'tlemcen'              : '13',
    'bejaia'               : '06',
    'setif'                : '19',
    'batna'                : '05',
    'ain temouchent'       : '46',
    'sidi bel abbes'       : '22',
    'bordj bou arreridj'   : '34',
    'el tarf'              : '36',
    'oum el bouaghi'       : '04',
    'souk ahras'           : '41',
    'ain defla'            : '44',
    'naama'                : '45',
    'ghardaia'             : '47',
    'medea'                : '26',
    'tebessa'              : '12',
    'bechar'               : '08',
    'msila'                : '28',
    'm sila'               : '28',
    'boumerdes'            : '35',
    'el bayadh'            : '32',
    'tissemsilt'           : '38',
    'el oued'              : '39',
    'khenchela'            : '40',
    'tipaza'               : '42',
    'ain salah'            : '52',
    'ain guezzam'          : '53',
    'timimoun'             : '54',
    'bordj badji mokhtar'  : '55',
    'ouled djellal'        : '56',
    'beni abbes'           : '57',
    'in salah'             : '58',
    'el m ghair'           : '49',
    'touggourt'            : '50',
    'tizi ouzou'           : '15',
};

// ─── Wilayas triées par longueur DESC (évite match partiel) ───────────────────
const SORTED_WILAYAS = [...WILAYAS].sort(
    (a, b) => b.name.length - a.name.length
);

// ─── Fonction principale ──────────────────────────────────────────────────────
export const extractWilayaFromAddress = (address: string): string | null => {
    if (!address) return null;

    const normalizedAddress = normalize(address);

    // 1. Vérifier les aliases — avec word boundary pour éviter "alger" ⊂ "algeria"
    for (const [alias, code] of Object.entries(ALIASES)) {
        const regex = new RegExp(`(^|[^a-z])${alias}([^a-z]|$)`);
        if (regex.test(normalizedAddress)) {
            return code;
        }
    }

    // 2. Chercher dans les noms officiels (triés par longueur DESC)
    for (const wilaya of SORTED_WILAYAS) {
        const normalizedName = normalize(wilaya.name);
        const regex = new RegExp(`(^|[^a-z])${normalizedName}([^a-z]|$)`);
        if (regex.test(normalizedAddress)) {
            return wilaya.code;
        }
    }

    // 3. Fallback — null sans crash
    console.warn(`[extractWilaya] Wilaya not found for: "${address}"`);
    return null;
};

// ─── Tests unitaires ──────────────────────────────────────────────────────────
if (__DEV__) {
    const testCases = [
        { input: 'Aïn Témouchent, Algeria',          expected: '46' },
        { input: 'Bab El Oued, Alger',               expected: '16' },
        { input: 'Sidi Bel Abbès, Algeria',          expected: '22' },
        { input: 'Bordj Bou Arréridj, Algeria',      expected: '34' },
        { input: 'Aïn Defla, Algeria',               expected: '44' },
        { input: 'El Tarf, Algeria',                 expected: '36' },
        { input: 'Oum El Bouaghi, Algeria',          expected: '04' },
        { input: 'Souk Ahras, Algeria',              expected: '41' },
        { input: 'Bab Ezzouar, Alger, Algeria',      expected: '16' },
        { input: 'Tlemcen, Algeria',                 expected: '13' },
        { input: 'Béjaïa, Algeria',                  expected: '06' },
        { input: 'Sétif, Algeria',                   expected: '19' },
    ];

    let passed = 0;
    let failed = 0;

    testCases.forEach(({ input, expected }) => {
        const result = extractWilayaFromAddress(input);
        const status = result === expected ? '✅' : '❌';
        if (result === expected) passed++;
        else failed++;
        console.log(`${status} "${input}" → ${result} (expected: ${expected})`);
    });

    console.log(`\n[extractWilaya Tests] ${passed}/${testCases.length} passed${failed > 0 ? ` — ⚠️ ${failed} FAILED` : ' ✅ ALL OK'}`);
}
