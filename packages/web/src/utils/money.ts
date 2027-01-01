const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, locale: string) {
    const key = locale + currency;
    let format = formatters.get(key);
    if (!format) {
        format = new Intl.NumberFormat(locale, { style: 'currency', currency });
        if (formatters.size > 200) formatters.clear();
        formatters.set(key, format);
    }
    return format;
}

export const currencies = typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('currency')
    : ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'CNY', 'INR', 'KWD'];

export function precision(currency: string) {
    return formatter(currency, 'en').resolvedOptions().maximumFractionDigits ?? 2;
}

export function decimal(amount: number, digits = 2) {
    const value = String(Math.abs(amount)).padStart(digits + 1, '0');
    return (amount < 0 ? '-' : '') + (digits ? value.slice(0, -digits) + '.' + value.slice(-digits) : value);
}

export function formatMoney(amount: bigint, currency: string, locale: string) {
    const digits = precision(currency);
    const scale = 10n ** BigInt(digits);
    const absolute = amount < 0n ? -amount : amount;
    const integer = absolute / scale;
    const signed = amount < 0n ? (integer === 0n ? -0 : -integer) : integer;
    const fraction = String(absolute % scale).padStart(digits, '0');
    return formatter(currency, locale).formatToParts(signed)
        .map(part => part.type === 'fraction' ? fraction : part.value).join('');
}

export function localDate(value = Date.now()) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

// NumberFlow takes a JS number. Only animate if Intl renders the exact minor units.
export function moneyDisplay(amount: bigint, currency: string, locale: string) {
    const exact = formatMoney(amount, currency, locale);
    // Long amounts need to wrap in narrow columns. Animated digits stay on one line.
    if (exact.length > 15) return exact;
    const value = Number(amount) / 10 ** precision(currency);
    return formatter(currency, locale).format(value) === exact ? value : exact;
}
