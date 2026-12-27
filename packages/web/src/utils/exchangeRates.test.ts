import { describe, expect, it } from 'vitest';
import { convertAmounts, parseDailyRates } from './exchangeRates';

const rows = [
    { base: 'EUR', quote: 'EUR', rate: 1, date: '2026-12-24' },
    { base: 'EUR', quote: 'USD', rate: 1.25, date: '2026-12-24' },
    { base: 'EUR', quote: 'JPY', rate: 150, date: '2026-12-24' },
];

describe('daily reference rates', () => {
    it('converts from and to currencies with different minor units', () => {
        const rates = parseDailyRates(rows);
        expect(convertAmounts([{ currency: 'USD', amount: 125n }], 'JPY', rates)).toBe(150n);
        expect(convertAmounts([{ currency: 'JPY', amount: 150n }], 'USD', rates)).toBe(125n);
        expect(convertAmounts([{ currency: 'EUR', amount: -2n }], 'USD', rates)).toBe(-3n);
    });

    it('rounds once after summing and preserves large amounts', () => {
        const rates = parseDailyRates(rows);
        expect(convertAmounts([{ currency: 'USD', amount: 1n }, { currency: 'USD', amount: 1n }], 'EUR', rates)).toBe(2n);
        expect(convertAmounts([{ currency: 'EUR', amount: 9007199254740993n }], 'EUR', rates)).toBe(9007199254740993n);
        expect(convertAmounts([{ currency: 'KWD', amount: 1n }], 'EUR', rates)).toBeNull();
    });

    it('rejects mixed dates, duplicate currencies, invalid rates and malformed base values', () => {
        for (const change of [{ date: '2026-12-23' }, { quote: 'EUR' }, { rate: -1 }, { base: 'CHF' }, { rate: NaN }]) {
            expect(() => parseDailyRates([rows[0], { ...rows[1], ...change }])).toThrow();
        }
    });
});
