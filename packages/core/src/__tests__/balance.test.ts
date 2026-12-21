import { describe, expect, it } from 'vitest';
import { computeSettlements, hasOpenBalance } from '../balance.js';

describe('settlement suggestions', () => {
    it('pairs matching amounts independently of insertion order', () => {
        const balances = new Map(Object.entries({ a: -20, b: -30, c: 30, d: 20 }));
        const expected = [{ from: 'a', to: 'd', amount: 20 }, { from: 'b', to: 'c', amount: 30 }];
        expect(computeSettlements(balances)).toEqual(expected);
        expect(computeSettlements(new Map([...balances].reverse()))).toEqual(expected);
    });

    it('clears every balance with positive payments and leaves the input intact', () => {
        for (const a of [-4, 0, 3]) for (const b of [-3, 0, 2]) for (const c of [-2, 0, 5]) {
            const balances = new Map(Object.entries({ a, b, c, d: -a-b-c }));
            const remaining = new Map(balances);
            for (const { from, to, amount } of computeSettlements(balances)) {
                expect(amount).toBeGreaterThan(0);
                remaining.set(from, remaining.get(from)! + amount);
                remaining.set(to, remaining.get(to)! - amount);
            }
            expect([...remaining.values()].every(value => value === 0)).toBe(true);
            expect([...balances.values()]).toEqual([a, b, c, -a-b-c]);
        }
    });

    it('checks each currency separately before disabling a participant', () => {
        const balances = { EUR: { a: 10, b: 0 }, USD: { a: -10, c: -5 } };
        expect(hasOpenBalance(balances, 'a')).toBe(true);
        expect(hasOpenBalance(balances, 'b')).toBe(false);
        expect(hasOpenBalance(balances, 'c')).toBe(true);
    });
});
