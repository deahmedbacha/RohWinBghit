/**
 * Membership Tier Helper
 *
 * Computes the passenger membership level based on the number of
 * completed bookings. Shared by users.controller and anywhere the
 * stats card is rendered.
 *
 * Tiers:
 *   0-4   → nouveau
 *   5-19  → privilege
 *   20-49 → or
 *   50+   → platine
 */

const TIERS = [
    { level: 'nouveau', min: 0, next: 'privilege', nextAt: 5 },
    { level: 'privilege', min: 5, next: 'or', nextAt: 20 },
    { level: 'or', min: 20, next: 'platine', nextAt: 50 },
    { level: 'platine', min: 50, next: null, nextAt: null },
];

/**
 * @param {number} completedCount
 * @returns {{level: string, next: string|null, nextAt: number|null, currentThreshold: number, progress: number, tripsToNext: number|null}}
 */
function computeMembership(completedCount = 0) {
    const n = Math.max(0, parseInt(completedCount, 10) || 0);

    let tier = TIERS[0];
    for (const t of TIERS) {
        if (n >= t.min) tier = t;
    }

    const progress = tier.nextAt === null
        ? 1
        : Math.min(1, (n - tier.min) / (tier.nextAt - tier.min));

    const tripsToNext = tier.nextAt === null ? null : Math.max(0, tier.nextAt - n);

    return {
        level: tier.level,
        next: tier.next,
        nextAt: tier.nextAt,
        currentThreshold: tier.min,
        progress,
        tripsToNext,
    };
}

module.exports = { computeMembership, TIERS };
