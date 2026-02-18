/**
 * Trip State Machine
 *
 * Enforces allowed status transitions:
 *   active     → in_progress, cancelled
 *   scheduled  → active, cancelled
 *   in_progress → completed
 *   completed  → (terminal)
 *   cancelled  → (terminal)
 */

const ALLOWED_TRANSITIONS = {
    scheduled: ['active', 'cancelled'],
    active: ['in_progress', 'cancelled'],
    in_progress: ['completed'],
    completed: [],
    cancelled: [],
};

/**
 * Check if a transition is valid.
 * @param {string} from  Current status
 * @param {string} to    Desired status
 * @returns {boolean}
 */
function canTransition(from, to) {
    const allowed = ALLOWED_TRANSITIONS[from];
    if (!allowed) return false;
    return allowed.includes(to);
}

/**
 * Assert a transition is valid — throws if not.
 * @param {string} from
 * @param {string} to
 * @throws {Error}
 */
function assertTransition(from, to) {
    if (!canTransition(from, to)) {
        const allowed = ALLOWED_TRANSITIONS[from] || [];
        throw new Error(
            `Invalid trip transition: ${from} → ${to}. Allowed from "${from}": [${allowed.join(', ')}]`
        );
    }
}

/**
 * Return all terminal (end-state) statuses.
 * @returns {string[]}
 */
function terminalStatuses() {
    return Object.entries(ALLOWED_TRANSITIONS)
        .filter(([, targets]) => targets.length === 0)
        .map(([status]) => status);
}

module.exports = {
    ALLOWED_TRANSITIONS,
    canTransition,
    assertTransition,
    terminalStatuses,
};
