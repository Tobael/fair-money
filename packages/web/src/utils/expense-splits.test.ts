import { describe, expect, it } from 'vitest';

import { amountToMinorUnits, equalParticipantSplits, rebalanceCustomSplits, weightedSplits } from './expense-splits';

describe('equalParticipantSplits', () => {
    it('distributes indivisible cents deterministically', () => {
        expect(equalParticipantSplits(['alice', 'bob', 'charlie'], 1000)).toEqual({
            alice: 334,
            bob: 333,
            charlie: 333,
        });
    });

    it('sets excluded participants to zero and redistributes the full amount', () => {
        expect(equalParticipantSplits(['alice', 'bob', 'charlie'], 1001, new Set(['bob']))).toEqual({
            alice: 501,
            bob: 0,
            charlie: 500,
        });
    });

    it('rejects excluding every participant', () => {
        expect(() => equalParticipantSplits(['alice'], 100, new Set(['alice']))).toThrow('one participant');
    });
});

describe('rebalanceCustomSplits', () => {
    const ids = ['alice', 'bob', 'charlie', 'dana'];

    it('distributes the remaining cents while preserving manual and excluded shares', () => {
        const excluded = new Set(['dana']);
        const splits = rebalanceCustomSplits(ids, '10.00', excluded, new Set(['alice']), { alice: '3.01' });
        expect(splits).toEqual({ alice: '3.01', bob: '3.50', charlie: '3.49', dana: '0.00' });
        expect(rebalanceCustomSplits(ids, '12.00', excluded, new Set(['alice', 'bob']), {
            ...splits, bob: '4',
        })).toEqual({ alice: '3.01', bob: '4', charlie: '4.99', dana: '0.00' });
    });

    it('preserves an overallocated manual share and keeps automatic shares nonnegative', () => {
        expect(rebalanceCustomSplits(['alice', 'bob'], '10', new Set(), new Set(['alice']), {
            alice: '11',
        })).toEqual({ alice: '11', bob: '0.00' });
    });

    it('leaves the amounts available for validation when every share is manual', () => {
        const shares = { alice: '3', bob: '4' };
        expect(rebalanceCustomSplits(['alice', 'bob'], '10', new Set(), new Set(['alice', 'bob']), shares))
            .toEqual(shares);
    });
});

describe('currency-aware allocation', () => {
    it('parses comma amounts and rejects unsupported precision or overflow', () => {
        expect(amountToMinorUnits('0,007', 3)).toBe(7);
        expect(amountToMinorUnits('123', 0)).toBe(123);
        for (const value of ['0.1', '1e2', '1,0.0', '1.2', '-1', '', '9007199254740992']) {
            expect(amountToMinorUnits(value, 0)).toBeNaN();
        }
        expect(rebalanceCustomSplits(['a', 'b'], '11', new Set(), new Set(), {}, 0)).toEqual({ a: '6', b: '5' });
    });

    it('requires 100 percent and awards leftover units by largest remainder', () => {
        expect(weightedSplits(['a', 'b'], 1001, [2500, 7500], true)).toEqual({ a: 250, b: 751 });
        expect(weightedSplits(['a', 'b'], 1001, [2500, 7400], true)).toBeNull();
        expect(weightedSplits(['a', 'b'], 10, [0, 0], false)).toBeNull();
        expect(weightedSplits(['a', 'b'], 10, [1, -2], false)).toBeNull();
    });

    it('conserves minor units for ties, exclusions and large numbers', () => {
        for (const total of [1, 2, 10, 1234567, Number.MAX_SAFE_INTEGER]) {
            const result = weightedSplits(['a', 'b', 'c'], total, [99999999, 99999999, 0], false)!;
            expect(result.c).toBe(0);
            expect(result.a).toBeGreaterThanOrEqual(result.b);
            expect(result.a + result.b).toBe(total);
        }
    });
});
