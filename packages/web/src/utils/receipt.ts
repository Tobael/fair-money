import { MAX_AMOUNT_MINOR_UNITS_V3 } from '@fair-money/core';
import { amountToMinorUnits } from './expense-splits';
import { currencies, precision } from './money';

export type Receipt = {
    description?: string;
    date?: string;
    amount?: string;
    currency?: string;
};

const totalLabel = /\b(?:gesamt(?:betrag|summe|preis)?|endbetrag|summe|total(?: amount)?|grand total|amount due|balance due|zu zahlen|zahlbetrag|brutto)\b/i;
const exclude = /\b(?:sub\s*total|zwischensumme|netto|mwst|vat|tax|steuer|change|rückgeld|gegeben|tendered|cash|tip|trinkgeld|discount|rabatt|ersparnis)\b/i;

function findDate(lines: string[]) {
    for (const line of lines) {
        const match = line.match(/\b(\d{1,4})([.\-/])(\d{1,2})\2(\d{2}|\d{4})\b/);
        if (!match) continue;
        const [, first, sep, middle, last] = match;
        const yearFirst = first.length === 4;
        if (!yearFirst && first.length > 2) continue;
        if (sep === '/' && !yearFirst && Number(first) <= 12 && Number(middle) <= 12 && first !== middle) continue;
        const monthFirst = !yearFirst && sep === '/' && Number(middle) > 12;
        const year = yearFirst ? first : last.length === 2 ? '20' + last : last;
        const month = monthFirst ? first : middle;
        const day = yearFirst ? last : monthFirst ? middle : first;
        const date = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
        const parsed = new Date(date);
        if (Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date) return date;
    }
}

function findCurrency(text: string) {
    const found = new Set<string>();
    for (const code of text.match(/\b[A-Z]{3}\b/g) ?? []) {
        if (currencies.includes(code)) found.add(code);
    }
    if (text.includes('€')) found.add('EUR');
    if (text.includes('£')) found.add('GBP');
    if (/\bUS\$/i.test(text)) found.add('USD');
    if (/\b(?:sfr|fr\.)\s*\d/i.test(text)) found.add('CHF');
    if (found.size === 1) return [...found][0];
}

function findTotal(lines: string[], currency: string) {
    const digits = precision(currency);
    const candidates = new Set<string>();
    for (const [index, line] of lines.entries()) {
        if (!totalLabel.test(line) || exclude.test(line)) continue;
        const tail = line.slice(line.search(totalLabel)).replace(totalLabel, '').replace(/^[\s:]+/, '');
        const value = tail || lines[index + 1] || '';
        if (exclude.test(value)) continue;
        const match = value.match(/^(?:[A-Z]{3}|US\$|[€$£])?\s*(\d{1,3}(?:[., ]\d{3})+|\d+)(?:[.,](\d{1,3}))?(?:\s*(?:[A-Z]{3}|[€$£]))?\s*$/i);
        if (!match || (!match[2] && /[.,]\d{3}$/.test(match[1]) && digits === 3)) continue;
        const number = match[1].replace(/[,. ]/g, '') + (match[2] ? '.' + match[2] : '');
        const amount = amountToMinorUnits(number, digits);
        if (amount > 0 && amount <= MAX_AMOUNT_MINOR_UNITS_V3) candidates.add(number);
    }
    if (candidates.size === 1) return [...candidates][0];
}

export function parseReceipt(text: string, fallbackCurrency: string): Receipt {
    const lines = text.slice(0, 32000).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const currency = findCurrency(text);
    const description = lines.slice(0, 4).find(line => line.length <= 100 && /\p{L}{3}/u.test(line)
        && !totalLabel.test(line) && !exclude.test(line) && !/\d{2,}|www\.|@|https?:|\b(?:receipt|invoice|beleg|rechnung|kassenbon|datum|date|tel)\b/i.test(line));
    return { description, date: findDate(lines), currency, amount: findTotal(lines, currency ?? fallbackCurrency) };
}
