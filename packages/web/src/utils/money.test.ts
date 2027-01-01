import { expect, it } from 'vitest';
import { formatMoney, moneyDisplay } from './money';

it.each([
    [-5n, 'EUR', 'de', -0.05],
    [0n, 'USD', 'en', 0],
    [521n, 'JPY', 'en', 521],
    [3999n, 'KWD', 'de', 3.999],
] as const)('animates %s minor units of %s without changing the displayed amount', (amount, currency, locale, expected) => {
    expect(moneyDisplay(amount, currency, locale)).toBe(expected);
    expect(new Intl.NumberFormat(locale, { style: 'currency', currency }).format(expected))
        .toBe(formatMoney(amount, currency, locale));
});

it('falls back to exact text if animation would round a cent away', () => {
    expect(moneyDisplay(9007199254740993n, 'USD', 'en')).toBe('$90,071,992,547,409.93');
});
