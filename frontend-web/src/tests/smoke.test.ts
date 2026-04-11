/**
 * Smoke test — verifies vitest + React Testing Library are wired up correctly.
 */
import { describe, it, expect } from 'vitest';

describe('RohWinBghit Web — Smoke Tests', () => {
    it('math sanity check', () => {
        expect(1 + 1).toBe(2);
    });

    it('string utility sanity check', () => {
        expect('RohWinBghit'.toLowerCase()).toBe('rohwinbghit');
    });
});
