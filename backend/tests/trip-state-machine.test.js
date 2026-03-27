const { canTransition, assertTransition, terminalStatuses } = require('../src/utils/trip-state-machine');

describe('Trip State Machine', () => {
    test('canTransition: valid transitions', () => {
        expect(canTransition('active', 'in_progress')).toBe(true);
        expect(canTransition('scheduled', 'active')).toBe(true);
        expect(canTransition('in_progress', 'completed')).toBe(true);
    });

    test('canTransition: invalid transitions', () => {
        expect(canTransition('completed', 'active')).toBe(false);
        expect(canTransition('cancelled', 'active')).toBe(false);
        expect(canTransition('unknown_status', 'active')).toBe(false);
    });

    test('assertTransition: should throw on invalid', () => {
        expect(() => assertTransition('completed', 'active')).toThrow(/Invalid trip transition/);
        expect(() => assertTransition('unknown', 'active')).toThrow(/Invalid trip transition/);
    });

    test('assertTransition: should not throw on valid', () => {
        expect(() => assertTransition('active', 'cancelled')).not.toThrow();
    });

    test('terminalStatuses: returns exhausted nodes', () => {
        const terminals = terminalStatuses();
        expect(terminals).toContain('completed');
        expect(terminals).toContain('cancelled');
        expect(terminals).not.toContain('active');
    });
});
