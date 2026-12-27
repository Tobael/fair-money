import { precision } from './money';

export type DailyRates = { date: string; rates: Record<string, number> };
export type CurrencyAmount = { currency: string; amount: bigint };

export function parseDailyRates(value: unknown): DailyRates {
    if (!Array.isArray(value) || value.length < 2 || value.length > 200) throw new Error('Invalid exchange rates');
    const rates: Record<string, number> = {};
    let date = '';
    for (const row of value) {
        if (!row || row.base !== 'EUR' || typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)
            || new Date(row.date).toISOString().slice(0, 10) !== row.date || (date && row.date !== date)
            || typeof row.quote !== 'string' || !/^[A-Z]{3}$/.test(row.quote) || Object.hasOwn(rates, row.quote)
            || !Number.isFinite(row.rate) || row.rate < 0.000001 || row.rate > 1_000_000_000) {
            throw new Error('Invalid exchange rates');
        }
        date = row.date;
        rates[row.quote] = row.rate;
    }
    if (rates.EUR !== 1) throw new Error('Invalid euro rate');
    return { date, rates };
}

// Use integer ratios so a large balance never loses cents in a floating-point conversion.
function scaledRate(value: number) {
    const [whole, fraction = ''] = value.toFixed(12).split('.');
    return BigInt(whole + fraction);
}

export function convertAmounts(amounts: CurrencyAmount[], target: string, rates: DailyRates): bigint | null {
    if (!rates.rates[target]) return null;
    const targetRate = scaledRate(rates.rates[target]);
    const targetScale = 10n ** BigInt(precision(target));
    let numerator = 0n;
    let denominator = 1n;
    for (const { currency, amount } of amounts) {
        if (!amount) continue;
        const rate = rates.rates[currency];
        if (!rate) return null;
        const divisor = scaledRate(rate) * 10n ** BigInt(precision(currency));
        numerator = numerator * divisor + amount * targetRate * targetScale * denominator;
        denominator *= divisor;
    }
    const sign = numerator < 0n ? -1n : 1n;
    return sign * ((numerator * sign + denominator / 2n) / denominator);
}
