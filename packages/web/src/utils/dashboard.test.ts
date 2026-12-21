import { expect, it } from 'vitest';
import { formatMoney } from './money';
import { dashboardTotals, personalBalances } from './dashboard';

it('keeps every open currency for the current participant', () => {
    expect(personalBalances({ EUR: { a: 10 }, USD: { a: -5 }, GBP: { b: 4 }, CAD: { a: 0 } }, 'a'))
        .toEqual({ EUR: 10, USD: -5 });
});

it('keeps both sides of a net zero balance, includes archives and skips missing history', () => {
    const groups = [
        { archived: true, balances: { EUR: -500, USD: 5 } },
        { balances: { EUR: 500, USD: 4 } },
        { waitingForHistory: true, balances: { EUR: 300, USD: 200 } },
    ];
    expect(dashboardTotals(groups)).toEqual([
        ['EUR', { owed: 500n, owes: 500n }], ['USD', { owed: 9n, owes: 0n }],
    ]);
});

it('formats negative cents and preserves large totals', () => {
    expect(formatMoney(-5n, 'EUR', 'de')).toContain('-0,05');
    expect(formatMoney(9007199254740993n, 'USD', 'en')).toBe('$90,071,992,547,409.93');
});
